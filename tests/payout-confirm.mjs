// r36.6: setting the payout factor of every slot from a phone: Save → the confirmation shows a summary and its
// Confirm button without scrolling → the factor is in force for players (pub) → a slot really pays more.
// Chrome emulation (Pixel 7) on the local dev servers; admin e2eowner.
import { chromium, devices } from 'playwright-core'; import './age-patch.mjs';
const ADM = 'http://localhost:8766', BASE = 'http://localhost:8765';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const post = async (path, body, tok) => { const r = await fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json', origin: ADM, ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify(body) }); return r.json(); };
const tok = (await post('/api/admin', { a: 'login', username: 'e2eowner', password: 'Owner123x' })).token;
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const ctx = await br.newContext(devices['Pixel 7']); await ctx.addInitScript(t => { localStorage.setItem('vga-token', t); sessionStorage.setItem('vga-token', t); }, tok);
const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
const pubPct = async () => Object.values((await post('/api/play', { a: 'pub' })).games).map(g => g.payout);
// 1) cancel: nothing changes
await p.goto(ADM + '/#/games'); await p.waitForSelector('[data-bulk]', { timeout: 20000 }); await p.click('[data-bulk] summary');
await p.click('[data-preset="120"]'); await p.click('[data-applyall]'); await p.click('[data-save]');
await p.waitForSelector('.modal [data-yes]', { timeout: 30000 });
const vis = await p.evaluate(() => { const y = document.querySelector('.modal [data-yes]').getBoundingClientRect(), n = document.querySelector('.modal [data-no]').getBoundingClientRect(); return y.top >= 0 && y.bottom <= innerHeight && n.bottom <= innerHeight; });
ok(vis, 'Confirm and Cancel are on screen without scrolling');
const sum = await p.evaluate(() => document.querySelector('.modal .bd').textContent);
ok(/121 slots/.test(sum) && /100% → 120%/.test(sum), 'the window says how many slots change and to what', sum.slice(0, 120));
ok(await p.locator('.modal details').count() === 1, 'the full list is folded under "All 121 slots"');
await p.click('.modal [data-no]'); await p.waitForTimeout(600);
const tx = await p.evaluate(() => document.body.textContent);
ok(/Not saved/.test(tx), 'Cancel tells the admin nothing was saved');
ok((await pubPct()).every(v => v === 100), 'after Cancel the slots stay at 100%');
// 2) confirm: 120 % everywhere
await p.click('[data-save]'); await p.waitForSelector('.modal [data-yes]', { timeout: 30000 }); await p.click('.modal [data-yes]'); await p.waitForTimeout(2500);
const after = await pubPct(); ok(after.length === 121 && after.every(v => v === 120), 'after Confirm every slot is at 120% for players', JSON.stringify(after));
// 3) one slot only, 50 %
await p.goto(ADM + '/#/games'); await p.waitForSelector('[data-bulk]'); await p.click('tr[data-id="royal-crown-40"] [data-more]');
await p.fill('tr[data-id="royal-crown-40"] [data-p]', '50'); await p.click('[data-save]');
await p.waitForSelector('.modal [data-yes]', { timeout: 30000 });
const one = await p.evaluate(() => document.querySelector('.modal .bd').textContent);
ok(/Royal Crown 40/.test(one) && /120% → 50%/.test(one) && !/All \d+ slots/.test(one), 'one slot: named with its own example, no folded list', one.slice(0, 120));
await p.click('.modal [data-yes]'); await p.waitForTimeout(2500);
const g = (await post('/api/play', { a: 'pub' })).games; ok(g['royal-crown-40'].payout === 50 && g['blazing-sevens'].payout === 120, 'Royal Crown 40 at 50%, the others stay at 120%');
ok(!errs.length, 'no page errors', errs.join('|'));
await br.close();
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
