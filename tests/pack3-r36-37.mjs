// r36.37–r36.41 (package 3): nothing simulated. Big wins from real rounds, real Daily Tournament (server board + Bonus
// prizes set by the owner), last jackpot winners, "Popular slots" by real rounds, verify a round (signed receipt),
// admin daily report with banner taps and Bonus by reason. Chrome Pixel 7 emulation on the local dev servers.
import { chromium, devices } from 'playwright-core'; import './age-patch.mjs';
import { execFileSync } from 'node:child_process';
import { GAMES } from '../demo-app/js/data.js';
const ADM = 'http://localhost:8766', BASE = 'http://localhost:8765';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const post = async (path, body, tok, adm) => { const r = await fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(adm ? { origin: ADM } : {}), ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify(body) }); return r.json(); };
const atok = (await post('/api/admin', { a: 'login', username: 'e2eowner', password: 'Owner123x' }, null, true)).token;
const adm = (a, b) => post('/api/admin', { a, ...b }, atok, true);
const play = (a, b, t) => post('/api/play', { a, ...b }, t);
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' }); const errs = [];
const page = async (tok, account) => {
  const ctx = await br.newContext(devices['Pixel 7']);
  await ctx.addInitScript(([t, a]) => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ token: t, account: a, settings: { sound: false, lang: 'en', motionV: 2 }, tut: 1, guest: { demo: 5000, favorites: [] } })); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); }, [tok || null, account || null]);
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); return p;
};
const reg = async n => { const u = n + (Date.now() % 1e6); const r = await play('register', { username: u, email: u + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' }); return { u, tok: r.token }; };
const nonce = () => 'n' + Math.random().toString(36).slice(2, 12);

// ---- 1. Big wins: nothing invented
let p = await page(); await p.goto(BASE + '/#/'); await p.waitForSelector('[data-bigwins]'); await p.waitForTimeout(2500);
const home0 = await p.evaluate(() => ({ html: document.body.innerHTML, big: document.querySelector('[data-bigwins]').textContent }));
ok(!/Simulated/i.test(home0.html) && !/Lucky\*\*\*7|Rex\*\*\*1/.test(home0.html), 'Home: no "Simulated feed" and none of the invented names');
const bw0 = await play('bigWins', {});
ok(Array.isArray(bw0.rows) && (bw0.rows.length ? true : /No big wins yet/.test(home0.big)), 'Big wins: real list, or an honest "no big wins yet"', home0.big.slice(0, 80));

// ---- a real player plays: big wins, jackpot winners, popular, daily tournament
const A = await reg('bigwinner');
await adm('saveSettings', { section: 'jackpotRate', value: 10 });
const today = new Date().toISOString().slice(0, 10), dayNo = Math.floor(Date.parse(today + 'T00:00:00Z') / 864e5), dg = GAMES[((dayNo % GAMES.length) + GAMES.length) % GAMES.length];
const pub = await play('pub', {}), gconf = id => (pub.games || {})[id] || {};
let big = 0, jp = 0, dayWin = 0;
const spinOn = async (id, stake) => { const r = await play('spin', { game: id, bet: stake, useFree: false, nonce: nonce() }, A.tok); if (r.error) return null; if (r.round?.done === false) await play('choose', { game: id, pick: 0 }, A.tok).catch(() => {}); return r; };
const pl = ['blazing-sevens', 'burning-hot-vegas', 'shining-vegas-10', 'royal-crown-40'].filter(id => GAMES.some(g => g.id === id));
for (const id of pl) await spinOn(id, 1);
for (let i = 0; i < 12 && big < 1; i++) { const r = await spinOn('burning-hot-vegas', 50); if (!r) break; if (r.total >= 100) big++; if (r.jackpot) jp++; }
for (let i = 0; i < 120 && jp < 1; i++) { const r = await spinOn('burning-hot-vegas', 2); if (!r) break; if (r.jackpot) jp++; }
const dStake = Math.max(0.2, gconf(dg.id).minBet || dg.minBet || 0.2);
for (let i = 0; i < 80 && !dayWin; i++) { const r = await spinOn(dg.id, dStake); if (!r) { console.log('day spin stop'); break; } if ((r.total || 0) > 0) dayWin = r.total; }
await adm('saveSettings', { section: 'jackpotRate', value: 1 });
console.log(`  played: big ${big}, jackpots ${jp}, daily slot ${dg.id} win ${dayWin}`);
await new Promise(r => setTimeout(r, 61000));   // the big-wins list is cached for 60 s
const bw = await play('bigWins', {}), mine = bw.rows.filter(r => r.name === A.u.slice(0, 2) + '***' + A.u.slice(-1));
ok((big + jp === 0 || mine.length > 0) && bw.rows.length > 0 && mine.every(r => r.win >= 100 || r.x >= 20 || r.jackpot), 'Big wins: the player\'s real wins of €100+ / 20×+ appear, name masked', JSON.stringify(bw.rows.slice(0, 2)));
const jw = await play('jpWinners', {});
ok((jp > 0 ? jw.rows.some(r => r.name === A.u.slice(0, 2) + '***' + A.u.slice(-1)) : true) && jw.rows.every(r => /\*\*\*/.test(r.name) && r.amount > 0 && r.tier), 'Jackpot winners: real drops with tier and amount', `jp ${jp} ${JSON.stringify(jw.rows.slice(0, 1))}`);
p = await page(); await p.goto(BASE + '/#/'); await p.waitForSelector('[data-bigwins] li', { timeout: 15000 }).catch(() => {});
ok(await p.$$eval('[data-bigwins] li', l => l.length > 0 && l.every(x => /€/.test(x.textContent))).catch(() => false), 'Home shows the real big wins');
await p.waitForSelector('[data-popnote]:not([hidden])', { timeout: 15000 }).catch(() => {});
const popn = await p.$eval('[data-popnote]', e => e.hidden ? '' : e.textContent).catch(() => '');
const firstPop = await p.$$eval('[data-popgrid] .tile', t => t.map(x => x.dataset.tid).slice(0, 6)).catch(() => []);
ok(/real rounds played this week/.test(popn) && firstPop.includes('burning-hot-vegas'), 'Popular slots ordered by real rounds this week', `${popn} | ${firstPop}`);
await p.screenshot({ path: '/tmp/out/p3-home.png' });
await p.goto(BASE + '/#/jackpots'); await p.waitForSelector('[data-jpwt]', { timeout: 15000 }).catch(() => {});
ok(await p.$('[data-jpwt]').then(Boolean), 'Jackpots page: "Last jackpot winners" section');
await p.evaluate(() => document.querySelector('[data-jpw]')?.scrollIntoView()); await p.screenshot({ path: '/tmp/out/p3-jp.png' });

// ---- 2. Daily Tournament on the server
const dt = await play('dtour', {}, A.tok);
ok(dt.game === dg.id && dt.prizes.every(v => v === 0), 'Daily Tournament: same slot of the day as the app; no prizes until the owner sets them', JSON.stringify({ g: dt.game, pz: dt.prizes }));
ok(dayWin > 0 ? (dt.top.length >= 1 && dt.top.every(r => !/_(Ace|Moon|Gold|Jade|Neon|Storm|Ember|Royal|Lucky|Velvet)\d/.test(r.name)) && dt.me?.rank >= 1) : dt.top.length === 0, 'the board has only real players (the player is on it after a win)', JSON.stringify(dt.top.slice(0, 2)));
const pg = await page(A.tok, (await play('me', {}, A.tok)).account); await pg.goto(BASE + '/#/daily'); await pg.waitForSelector('[data-dme]', { timeout: 15000 }).catch(() => {});
const dtxt = await pg.$eval('[data-daily]', e => e.textContent).catch(() => '');
ok(/Only real players/.test(dtxt) && !/fictional/i.test(dtxt) && (dayWin > 0 ? /Your place: #\d/.test(dtxt) : true) && /No prizes are set/.test(dtxt), 'Daily page: real board, my place, honest prize line', dtxt.slice(0, 160));
await pg.screenshot({ path: '/tmp/out/p3-daily.png' });
await adm('saveSettings', { section: 'dtour', value: { prizes: [5, 3, 1] } });
ok((await play('dtour', {})).prizes.join() === '5,3,1', 'admin sets the prizes (Bonus)');
const nc = await play('dtourClaim', {}, A.tok);
ok(!!nc.error, 'no prize to collect without yesterday\'s podium', JSON.stringify(nc));
await adm('resetSection', { section: 'dtour' });
// yesterday's podium + collect once (separate local store, the server module itself)
(await import('node:fs')).rmSync('/tmp/p3-unit.json', { force: true });
const unit = execFileSync('node', ['--input-type=module', '-e', `
  const T = await import('${process.cwd()}/demo-app/api/_tour.js'); const D = 864e5, y = Date.now() - D;
  const yd = new Date(y).toISOString().slice(0, 10), gid = T.dailyGameId(yd);
  await T.recordSlot('ana', 'Ana', 1, 30, y, gid); await T.recordSlot('bob', 'Bob', 1, 12, y, gid); await T.recordSlot('cid', 'Cid', 1, 50, y, 'other-slot');
  const s = await T.dailyState('ana', [5, 3, 1]); const c = await T.dailyClaim('ana', [5, 3, 1]); let again = 'none'; try { await T.dailyClaim('ana', [5, 3, 1]); } catch (e) { again = e.message; }
  const b = await T.dailyClaim('bob', [5, 3, 1]); console.log(JSON.stringify({ prev: s.prev, c, again, b }));`], { env: { ...process.env, VGD_LOCAL_FILE: '/tmp/p3-unit.json' } }).toString().trim().split('\n').pop();
const U = JSON.parse(unit);
ok(U.prev.rank === 1 && U.prev.prize === 5 && U.c.amount === 5 && /no prize/i.test(U.again) && U.b.amount === 3, 'yesterday: 1st collects €5 once, 2nd €3; a win on another slot does not count', unit);

// ---- 3. Verify a round + receipt
const h = await play('history', { kind: 'spins' }, A.tok), ev = h.rows[0];
const v = await play('verifyRound', { id: ev.id }, A.tok);
ok(v.ok && v.id === ev.id && /^[0-9A-F]{4}(-[0-9A-F]{4}){3}$/.test(v.receipt) && v.checks.length >= 3, 'verify: the server finds the round, checks pass, receipt code', JSON.stringify(v).slice(0, 200));
let sumMis = 0; for (const e of h.rows.slice(0, 40)) { const x = await play('verifyRound', { id: e.id }, A.tok); if (!x.ok) sumMis++; }
ok(sumMis === 0, 'verify: every one of the last 40 rounds passes its checks', String(sumMis));
const B = await reg('other');
ok(!!(await play('verifyRound', { id: ev.id }, B.tok)).error, 'another player cannot verify this round');
const c1 = await adm('checkReceipt', { id: ev.id, code: v.receipt }), c2 = await adm('checkReceipt', { id: ev.id, code: 'AAAA-BBBB-CCCC-DDDD' });
ok(c1.found && c1.match && c2.found && !c2.match, 'admin: the right code matches, a wrong one does not');
const pv = await page(A.tok, (await play('me', {}, A.tok)).account); await pv.goto(BASE + '/#/account/history'); await pv.waitForSelector('[data-verify]', { timeout: 15000 }).catch(() => {});
await pv.click('[data-verify]'); await pv.waitForSelector('[data-vrc]', { timeout: 15000 }).catch(() => {});
ok(await pv.$eval('[data-vrc]', e => /^[0-9A-F]{4}-/.test(e.textContent)).catch(() => false) && await pv.$$eval('[data-vrl] li.ok', l => l.length >= 2).catch(() => false), 'history: Verify opens the checks and the receipt code');
await pv.screenshot({ path: '/tmp/out/p3-verify.png' });

// ---- 4. Admin daily report: banner taps, Bonus by reason
const pb = (await play('pub', {})).banners; await play('bclick', { id: pb[0].id }); await play('bclick', { id: pb[0].id });
await adm('saveSettings', { section: 'calendar', value: { on: true, days: [0.5, 1, 1, 1, 1, 1, 1] } }); await play('calClaim', {}, A.tok); await adm('resetSection', { section: 'calendar' });
const dr = await adm('dailyReport', { day: today });
ok(dr.banners?.find(b => b.id === pb[0].id)?.taps >= 1, 'daily report: banner taps (one per visitor per 30 s)', JSON.stringify(dr.banners));
ok(dr.bonus?.some(b => b.why === 'Gift calendar' && b.amount >= 0.5 && b.players >= 1), 'daily report: Bonus given by reason', JSON.stringify(dr.bonus));
const ac = await br.newContext(devices['Pixel 7']); await ac.addInitScript(t => { localStorage.setItem('vga-token', t); sessionStorage.setItem('vga-token', t); }, atok);
const q = await ac.newPage(); await q.goto(ADM + '/#/daily'); await q.waitForSelector('[data-dr-eng]', { timeout: 20000 }).catch(() => {});
ok(await q.$('[data-dr-eng]').then(Boolean) && await q.$('[data-rc-go]').then(Boolean), 'admin page: Banners and Bonus card + receipt check');
await q.fill('[data-rc-id]', String(ev.id)); await q.fill('[data-rc-code]', v.receipt); await q.click('[data-rc-go]'); await q.waitForTimeout(1500);
ok(/MATCH/.test(await q.$eval('[data-rc-out]', e => e.textContent)) && !/NO MATCH/.test(await q.$eval('[data-rc-out]', e => e.textContent)), 'admin page: the receipt check says MATCH');
await q.evaluate(() => document.querySelector('[data-dr-eng]')?.scrollIntoView()); await q.screenshot({ path: '/tmp/out/p3-admin.png' });
ok(!errs.length, 'no page errors', errs.join(' | '));
await br.close();
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
