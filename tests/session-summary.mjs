// r34: the "Session summary" appears after 1 hour of play, then 3 hours, etc.; the admin can switch it on/off and change the hours.
// API part + browser part with a simulated clock (Chrome emulation; the clock is faked, nobody plays for hours here). Needs the dev server on 8765 and the admin e2eowner.
// node tests/session-summary.mjs [baseUrl]
import { chromium } from 'playwright-core';
import './age-patch.mjs';
const BASE = process.argv[2] || 'http://localhost:8765';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const post = async (path, body, tok) => (await fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json', origin: 'http://localhost:8766', ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify(body) })).json();
const at = (await post('/api/admin', { a: 'login', username: 'e2eowner', password: 'Owner123x' })).token;
const pub = async () => (await post('/api/play', { a: 'pub' })).sessionSummary;
const save = v => post('/api/admin', { a: 'saveSettings', section: 'sessionSummary', value: v }, at);

// ---- API ----
let r = await save({ on: true, hours: '1, 3, 6, 12' });
ok(!r.error, 'admin saves the default hours', JSON.stringify(r).slice(0, 100));
ok(JSON.stringify(await pub()) === JSON.stringify({ on: true, hours: [1, 3, 6, 12] }), 'public config carries the setting', JSON.stringify(await pub()));
r = await save({ on: true, hours: '3, 1, 1, 0.1, 99, abc, 0.5' });
ok(JSON.stringify((await pub()).hours) === '[0.5,1,3]', 'hours are cleaned: sorted, unique, between 0.25 and 24', JSON.stringify((await pub()).hours));
r = await save({ on: true, hours: 'abc' });
ok(!!r.error, 'on with no valid hour is refused', JSON.stringify(r).slice(0, 100));
r = await save({ on: false, hours: '1' });
ok(!r.error && (await pub()).on === false, 'admin switches it off');

// ---- browser with a fake clock ----
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
async function visit(cfg, minutesList) {
  await save(cfg);
  const ctx = await b.newContext({ viewport: { width: 393, height: 800 } }), p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { try { sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); localStorage.setItem('vg-age', '1'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); } catch {} });
  await p.clock.install({ time: new Date() });
  await p.goto(`${BASE}/#/game/lucky-lemons?demo`); await p.waitForTimeout(1500);
  const seen = [];
  let at = 0;
  for (const m of minutesList) {
    await p.clock.runFor((m - at) * 60 * 1000); at = m; await p.waitForTimeout(150);
    const t = await p.evaluate(() => { const o = document.querySelector('.rg-ov'); return o ? o.innerText.replace(/\s+/g, ' ').slice(0, 160) : ''; });
    seen.push([m, /Session summary/.test(t) ? t : '']);
    if (/Session summary/.test(t)) await p.evaluate(() => document.querySelector('.rg-ov [data-ok]')?.click());
  }
  await ctx.close(); return { seen, errs };
}
let v = await visit({ on: true, hours: '1, 3' }, [30, 59, 61, 100, 179, 182, 400]);
const shown = v.seen.filter(([, t]) => t);
ok(v.seen[0][1] === '' && v.seen[1][1] === '', 'no summary before one hour of play', JSON.stringify(v.seen.slice(0, 2)));
ok(shown.length === 2 && shown[0][0] === 61 && shown[1][0] === 182, `summary shown once after 1 hour and once after 3 hours (at minutes ${shown.map(s => s[0]).join(', ')})`, JSON.stringify(shown));
ok(/playing for 1 hour/.test(shown[0]?.[1] || '') && /playing for 3 hours/.test(shown[1]?.[1] || ''), 'the text names the time played', (shown[0]?.[1] || '').slice(0, 120));
ok(!/demo/i.test(shown[0]?.[1] || ''), 'the summary text has no "demo" wording');
ok(v.errs.length === 0, 'no page errors', v.errs.join(' | '));
v = await visit({ on: false, hours: '1' }, [61, 200]);
ok(v.seen.every(([, t]) => !t), 'switched off in the admin: no summary at all');
v = await visit({ on: true, hours: '0.5, 2' }, [20, 31, 100, 121]);
ok(v.seen.filter(([, t]) => t).map(s => s[0]).join() === '31,121', `custom hours (0.5 and 2) are used (at minutes ${v.seen.filter(([, t]) => t).map(s => s[0]).join()})`, JSON.stringify(v.seen));
await save({ on: true, hours: '1, 3, 6, 12' });
await b.close();
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
