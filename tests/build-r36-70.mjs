// r36.70: a version published while the app is open: opening a table reloads the app once, so the texts and styles
// match the table's code (no raw keys like "lb.clearbet"). Changes demo-app/js/build.js for a moment and puts it back.
import { chromium } from 'playwright-core'; import fs from 'node:fs'; import './age-patch.mjs';
const BASE = 'http://localhost:8765', F = new URL('../demo-app/js/build.js', import.meta.url).pathname, orig = fs.readFileSync(F, 'utf8');
let pass = 0, fail = 0; const ok = (c, m, x = '') => { c ? pass++ : fail++; console.log((c ? 'ok   ' : 'FAIL ') + m + (c ? '' : ' — ' + x)); };
const post = async (u, b, t) => (await fetch(BASE + u, { method: 'POST', headers: { 'content-type': 'application/json', ...(t ? { authorization: 'Bearer ' + t } : {}) }, body: JSON.stringify(b) })).json();
const n = 'bv' + Date.now() % 1e7, tok = (await post('/api/play', { a: 'register', username: n, email: n + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' })).token;
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' }); const errs = [];
const ctx = await br.newContext({ viewport: { width: 398, height: 770 }, isMobile: true, hasTouch: true });
await ctx.addInitScript(t => { if (!localStorage.getItem('vegas-games-demo-v2')) localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ token: t, settings: { sound: false, lang: 'en', motionV: 2 }, tut: 1 })); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); }, tok);
const P = await ctx.newPage(); P.on('pageerror', e => errs.push(e.message));
let loads = 0; P.on('load', () => loads++);
try {
  await P.goto(BASE + '/#/casino'); await P.waitForSelector('a.tg-card[href="#/table/blackjack"]'); const l0 = loads;
  fs.writeFileSync(F, orig.replace(/BUILD = '([^']+)'/, "BUILD = 'r99.test'"));          // "published" while the app is open
  await P.click('a.tg-card[href="#/table/blackjack"]');
  await P.waitForSelector('.lb2 .lb-st', { timeout: 15000 });
  ok(loads === l0 + 1, 'opening the table reloads the app once', `${loads - l0}`);
  ok(P.url().includes('/table/blackjack'), 'and lands back on the table', P.url());
  const txt = await P.locator('.lb2').innerText();
  ok(!/\b(lb|sb|ins|l)\.[a-z]+/.test(txt), 'no raw text keys on the table', (txt.match(/\b(lb|sb|ins|l)\.[a-z]+/) || [''])[0]);
  await P.goto(BASE + '/#/casino'); await P.waitForSelector('a.tg-card[href="#/table/blackjack"]'); const l1 = loads;
  await P.waitForTimeout(31000); await P.click('a.tg-card[href="#/table/blackjack"]'); await P.waitForSelector('.lb2 .lb-st', { timeout: 15000 });
  ok(loads === l1, 'same version: no reload (and never twice for one version)', `${loads - l1}`);
} finally { fs.writeFileSync(F, orig); }
ok(!errs.length, 'no page errors', errs.join(' | '));
console.log(`${pass} passed, ${fail} failed`); await br.close(); process.exit(fail ? 1 : 0);
