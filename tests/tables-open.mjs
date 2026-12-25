// r37.02: every table lobby and table opens, without an error box or a page error, in English and Romanian. Needs :8765. node tests/tables-open.mjs [url]
import { chromium, devices } from 'playwright-core';
const U = process.argv[2] || 'http://localhost:8765', T = ['table/blackjack', 'table/roulette', 'table/poker', 'table/live', 'table/live/roulette', 'table/live/blackjack', 'table/live/baccarat', 'table/live/holdem', 'table/live/wheel'];
let fail = 0, n = 0; const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
let token; if (!process.argv[2]) { const r = await fetch(U + '/api/play', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ a: 'register', username: 'op' + Date.now().toString(36), email: 'o@x.co', password: 'Player123', confirm: 'Player123', adult: true }) }); token = (await r.json()).token; }
for (const lang of ['en', 'ro']) { const c = await br.newContext(devices['Pixel 7']), p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await c.addInitScript(([lang, token]) => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ token, settings: { sound: false, lang, motionV: 2 }, tut: 1 })); for (const [k, v] of Object.entries({ 'vg-age': 'true', 'vg-terms': '"9999"', 'vg-news': '9999', 'vg-tut': '1' })) localStorage.setItem(k, v); }, [lang, token]);
  for (const t of T) { errs.length = 0; await p.goto(`${U}/?${lang}${t}#/${t}`); await p.waitForTimeout(3500); const txt = await p.evaluate(() => document.body.innerText), bad = /is not (a function|defined)|undefined|Cannot read/.exec(txt), ok = !bad && !errs.length && txt.length > 120; n++; if (!ok) fail++; console.log(ok ? 'PASS' : 'FAIL', lang, t, bad?.[0] || '', errs[0] || ''); await p.screenshot({ path: `/tmp/aud/to-${lang}-${t.replace(/\//g, '_')}.jpg`, type: 'jpeg', quality: 75 }); }
  await c.close(); }
await br.close(); console.log(`\n${n - fail} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
