// Responsible play in the browser: 18+ entry check, daily time limit screen, reality-check dialog. Chrome iPhone 13 emulation.
import { chromium, devices } from 'playwright-core';
const BASE = process.argv[2] || 'http://localhost:8765';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const today = new Date().toISOString().slice(0, 10);
async function page(init) { const c = await br.newContext({ ...devices['iPhone 13'] }); if (init) await c.addInitScript(init); const p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); return p; }
// 1) a new visitor sees the 18+ check; "under 18" shuts the door; "yes" lets them in and is remembered
let p = await page(`sessionStorage.setItem('vg-daily','${today}')`);
await p.goto(BASE + '/#/'); await p.waitForSelector('.rg-ov.terms');
ok(await p.locator('.rg-ov.terms [data-yes]').count() === 1, 'new visitor sees the 18+ check');
await p.click('.rg-ov.terms [data-no]'); ok((await p.textContent('.rg-ov.terms')).includes('adults only'), 'under 18 gets a closed door');
await p.reload(); await p.waitForSelector('.rg-ov.terms'); ok(await p.locator('.rg-ov.terms [data-yes]').isDisabled(), 'nobody enters before both boxes are ticked'); await p.check('.rg-ov.terms [data-a]'); await p.check('.rg-ov.terms [data-t]'); await p.click('.rg-ov.terms [data-yes]');
ok(await p.locator('.rg-ov.terms').count() === 0, 'yes lets the visitor in');
await p.reload(); await p.waitForTimeout(1200); ok(await p.locator('.rg-ov.terms').count() === 0, 'the answer is remembered');
ok(p.errs.length === 0, 'no page errors', p.errs.join('|'));
// 2) the daily time limit blocks the day once the minutes are used up
p = await page(`localStorage.setItem('vg-age','true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999');sessionStorage.setItem('vg-daily','${today}');localStorage.setItem('vg-tlimit',JSON.stringify({cur:60,next:60,day:'${today}'}));localStorage.setItem('vg-play',JSON.stringify({day:'${today}',ms:3600000}))`);
await p.goto(BASE + '/#/'); await p.waitForSelector('.rg-ov.limit', { timeout: 5000 });
ok((await p.textContent('.rg-ov.limit')).includes('60 minutes'), 'the daily limit screen names the limit');
// 3) with no limit set nothing blocks
p = await page(`localStorage.setItem('vg-age','true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999');sessionStorage.setItem('vg-daily','${today}');localStorage.setItem('vg-play',JSON.stringify({day:'${today}',ms:99999999}))`);
await p.goto(BASE + '/#/'); await p.waitForTimeout(1500); ok(await p.locator('.rg-ov').count() === 0, 'no limit set: nothing blocks');
await br.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
