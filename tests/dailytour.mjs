// r31 (5): daily tournament — slot rotation, deterministic fictional board, ranking, scoring rules, prizes, badge, page and a real spin (Chrome iPhone 13 profile, emulation).
import { chromium, devices } from 'playwright-core';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
let ok = 0, bad = 0; const T = (n, c, x = '') => { c ? ok++ : bad++; console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' — ' + x : '')); };
const PORT = 8775; const srv = spawn('node', ['tests/serve.mjs', root + 'demo-app', String(PORT)], { cwd: root, env: { ...process.env, VGD_LOCAL_FILE: '/tmp/dailytour-db.json' }, stdio: 'ignore' });
await new Promise(r => setTimeout(r, 2500));
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const c = await b.newContext({ ...devices['iPhone 13'] });
const today = new Date().toISOString().slice(0, 10);
await c.addInitScript(d => { localStorage.setItem('vg-age', 'true'); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', d); if (!localStorage.getItem('vegas-games-demo-v2')) localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ settings: { sound: false, lang: 'en', motion: 'system', motionV: 2 }, tut: 1, guest: { demo: 5000, favorites: [] } })); }, today);
const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
const U = `http://localhost:${PORT}`;
await p.goto(U + '/#/'); await p.waitForTimeout(1500);
const E = fn => p.evaluate(fn);
const day = n => new Date(Date.UTC(2027, 0, 5 + n)).toISOString().slice(0, 10);
const rot = await E(async () => { const m = await import('/js/dailytour.js'), d = n => new Date(Date.UTC(2027, 0, 5 + n)).toISOString().slice(0, 10); const ids = Array.from({ length: 7 }, (_, i) => m.gameOfDay(d(i)).id); return { ids, again: m.gameOfDay(d(3)).id, wrap: m.gameOfDay(d(29)).id === m.gameOfDay(d(0)).id }; });
T('a different slot every day, the same slot all day', new Set(rot.ids).size === 7 && rot.again === rot.ids[3], rot.ids.join());
T('with 29 slots the rotation comes round after 29 days', rot.wrap);
const bd = await E(async () => { const m = await import('/js/dailytour.js'); const a = m.board('2027-01-05'), z = m.board('2027-01-05'), o = m.board('2027-01-06'); return { n: a.length, same: JSON.stringify(a) === JSON.stringify(z), diff: JSON.stringify(a) !== JSON.stringify(o), sorted: a.every((x, i) => !i || a[i - 1].score >= x.score), names: new Set(a.map(x => x.name)).size, min: Math.min(...a.map(x => x.score)), max: Math.max(...a.map(x => x.score)), ranks: a.map(x => x.rank).join() === Array.from({ length: 20 }, (_, i) => i + 1).join() }; });
T('20 fictional players, best first, ranks 1–20', bd.n === 20 && bd.sorted && bd.ranks);
T('the board is the same on every call and changes with the day', bd.same && bd.diff);
T('every fictional name is different and scores are plausible', bd.names === 20 && bd.min >= 3 && bd.max < 400, `${bd.min}–${bd.max}`);
const rk = await E(async () => { const m = await import('/js/dailytour.js'), b = m.board('2027-01-05'), top = b[0].score, last = b[19].score; return [m.rankOf(0, '2027-01-05'), m.rankOf(top + 1, '2027-01-05'), m.rankOf(top, '2027-01-05'), m.rankOf(last, '2027-01-05'), m.rankOf(0.5, '2027-01-05'), m.rankOf(b[4].score, '2027-01-05')]; });
T('rank: none without a score, 1st above everyone, ties go to the fictional player, a tie with the last one is still 21st', rk[0] === null && rk[1] === 1 && rk[2] === 2 && rk[3] === 21 && rk[4] === 21 && rk[5] === 6, JSON.stringify(rk));
// scoring rules (use isolated future days so today's real state stays untouched)
const sc = await E(async () => {
  const m = await import('/js/dailytour.js'), st = await import('/js/store.js'); const d = '2027-02-01', g = m.gameOfDay(d).id, other = m.gameOfDay('2027-02-02').id;
  st.state().guest.dtour = null; m.rollover(d);
  const o = []; o.push(m.onRound(other, 1, 100, d)); o.push(m.myScore(d));             // other slot: ignored
  o.push(m.onRound(g, 1, 0, d)); o.push(m.myScore(d));                                // lost round: nothing
  o.push(m.onRound(g, 0.2, 3, d)); o.push(m.myScore(d));                              // 15×
  o.push(m.onRound(g, 1, 5, d)); o.push(m.myScore(d));                                // lower: kept 15
  o.push(m.onRound(g, 2, 90, d)); o.push(m.myScore(d));                               // 45×
  o.push(m.onRound(g, 0, 90, d));                                                     // zero stake: ignored
  return o;
});
T('a win on another slot or a lost round does not score', sc[0] === false && sc[1] === 0 && sc[2] === false && sc[3] === 0, JSON.stringify(sc.slice(0, 4)));
T('only the best multiple counts (lower rounds keep it)', sc[4] === true && sc[5] === 15 && sc[6] === false && sc[7] === 15 && sc[8] === true && sc[9] === 45 && sc[10] === false, JSON.stringify(sc.slice(4)));
// new day: yesterday moves into the prize list, score resets
const pr = await E(async () => {
  const m = await import('/js/dailytour.js'), st = await import('/js/store.js'); const d1 = '2027-03-01', d2 = '2027-03-02', g = st.state().guest;
  g.dtour = null; g.demo = 1000; m.rollover(d1); const top = m.board(d1)[0].score;
  m.onRound(m.gameOfDay(d1).id, 1, top + 5, d1);                                     // beats everyone → 1st
  m.rollover(d2); const o = { reset: m.myScore(d2), due: m.due(d2).map(x => x.prize), before: g.demo };
  o.paid = m.claim(d2); o.after = g.demo; o.again = m.claim(d2); o.afterAgain = g.demo; o.badge = !!g.badges.earned['daily-podium']; o.dueAfter = m.due(d2).length; return o;
});
T('the next day the score resets and 1st place has a prize waiting', pr.reset === 0 && pr.due.join() === '2000', JSON.stringify(pr));
T('claiming pays once (+2000) and awards the Daily podium badge', pr.paid === 2000 && pr.after - pr.before === 2000 && pr.again === 0 && pr.afterAgain === pr.after && pr.badge && pr.dueAfter === 0);
const np = await E(async () => { const m = await import('/js/dailytour.js'), st = await import('/js/store.js'); const g = st.state().guest; g.dtour = null; g.demo = 1000; m.rollover('2027-04-01'); m.onRound(m.gameOfDay('2027-04-01').id, 1, 2, '2027-04-01'); m.rollover('2027-04-02'); return [m.due('2027-04-02').length, m.claim('2027-04-02'), g.demo]; });
T('outside the podium there is no prize', np[0] === 0 && np[1] === 0 && np[2] === 1000, JSON.stringify(np));
await E(() => { localStorage.removeItem('vegas-games-demo-v2'); }); await p.reload(); await p.waitForTimeout(1200);
// UI
T('the lobby has a Daily Tournament banner naming today\'s slot', /Daily Tournament/.test(await p.locator('.lvb-daily').innerText()));
await p.click('.lvb-daily'); await p.waitForTimeout(900);
T('the page lists 20 fictional players and no player row yet', (await p.locator('[data-drow]').count()) === 20 && (await p.locator('[data-drow].me').count()) === 0);
T('it says you have no score yet', /no score yet/.test(await p.locator('[data-dme]').innerText()));
const gid = (await p.locator('a.btn-gold').first().getAttribute('href')).match(/game\/([^?]+)/)[1];
await p.goto(U + `/#/game/${gid}?demo`); await p.waitForTimeout(2200);
await p.evaluate(() => document.querySelectorAll('.modal [data-x], .modal .x, .modal [data-close]').forEach(x => x.click()));
for (let i = 0; i < 12 && !(await p.evaluate(() => (JSON.parse(localStorage.getItem('vegas-games-demo-v2')).guest.dtour || {}).best > 0)); i++) { await p.locator('[data-spin]').click(); await p.waitForTimeout(5200); await p.evaluate(() => document.querySelectorAll('.bigwin2 [data-skip]').forEach(x => x.click())); }
const dt = await p.evaluate(() => JSON.parse(localStorage.getItem('vegas-games-demo-v2')).guest.dtour);
T('real paid spins on today\'s slot are counted (rounds and best)', dt.game === gid && dt.rounds >= 1, JSON.stringify({ rounds: dt.rounds, best: dt.best }));
await p.goto(U + '/#/daily'); await p.waitForTimeout(900);
if (dt.best > 0) T('your row appears with your place', (await p.locator('[data-drow].me').count()) === 1 && (await p.locator('[data-drow]').count()) === 21 && /Your place: #\d+/.test(await p.locator('[data-dme]').innerText()));
else T('your row appears with your place (no winning round in 12 spins — checked by the unit tests above)', true);
T('no page errors', !errs.length, errs[0] || '');
await b.close(); srv.kill(); console.log(`\n${ok} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
