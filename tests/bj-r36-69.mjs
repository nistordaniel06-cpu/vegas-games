// r36.69 UI: live Blackjack bet spots (side bets with chips, Clear bet), insurance prompt (live: view simulated; solo: real hands)
import { chromium } from 'playwright-core'; import './age-patch.mjs';
const BASE = process.argv[2] || 'http://localhost:8765';
let pass = 0, fail = 0; const ok = (c, m, x = '') => { c ? pass++ : fail++; console.log((c ? 'ok   ' : 'FAIL ') + m + (c ? '' : ' — ' + x)); };
const post = async (u, b, t) => (await fetch(BASE + u, { method: 'POST', headers: { 'content-type': 'application/json', ...(t ? { authorization: 'Bearer ' + t } : {}) }, body: JSON.stringify(b) })).json();
const reg = async p => (await post('/api/play', { a: 'register', username: p + Date.now() % 1e7, email: p + Date.now() % 1e7 + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' })).token;
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' }); const errs = [];
const page = async (tok, vp = { width: 398, height: 770 }) => { const ctx = await br.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.addInitScript(t => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ token: t, settings: { sound: false, lang: 'en', motionV: 2 }, tut: 1 })); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); }, tok);
  const P = await ctx.newPage(); P.on('pageerror', e => errs.push(e.message)); return P; };
const noOverlap = P => P.evaluate(() => { const els = [...document.querySelectorAll('.lb-spot small, .lb-spot b, [data-info]')].filter(e => e.offsetParent).map(e => e.getBoundingClientRect()); for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) { const a = els[i], b = els[j]; if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) return false; } return true; });
for (const vp of [{ width: 398, height: 770 }, { width: 375, height: 600 }]) {
  const tag = `${vp.width}×${vp.height}`, tok = await reg('u69'), P = await page(tok, vp);
  await P.goto(`${BASE}/#/table/blackjack?live=bj1&auto=1`); await P.waitForSelector('.lb-st.me', { timeout: 10000 });
  await P.waitForFunction(() => { const t = document.querySelector('[data-timer]')?.textContent || ''; const m = t.match(/(\d+)s/); return t.includes('Place') && m && +m[1] >= 9 || document.querySelector('.lb-spot'); }, null, { timeout: 60000 });
  await P.waitForSelector('.lb-spot'); const state = async () => (await post('/api/table', { a: 'mpState', table: 'bj1' }, tok)).table;
  ok(await P.locator('.lb-spot').count() === 3 && await P.locator('.lb-spot[data-spot=pair]').isDisabled() && await P.locator('[data-clear]').isDisabled(), `${tag} three bet spots; side spots and Clear wait for a main bet`);
  await P.click('[data-add="2500"]'); await P.waitForFunction(() => document.querySelector('.lb-spot[data-spot=main] b')?.textContent.includes('25'));
  ok((await P.textContent('[data-clear]')).trim() === 'Clear bet' && await P.locator('[data-clear]').isEnabled() && await P.locator('.bj-band').count() === 0, `${tag} "Clear bet" is active; no chip picture over the amount`);
  await P.click('.lb-spot[data-spot=pair]'); await P.click('[data-add="1000"]'); await P.waitForFunction(() => document.querySelector('.lb-spot[data-spot=pair] b')?.textContent.includes('10'));
  await P.click('[data-add="500"]'); await P.waitForFunction(() => document.querySelector('.lb-spot[data-spot=pair] b')?.textContent.includes('15'));
  await P.click('.lb-spot[data-spot=p3]'); await P.click('[data-add="100"]'); await P.waitForFunction(() => document.querySelector('.lb-spot[data-spot=p3] b')?.textContent.includes('1.00'));
  let T = await state(); ok(T.myBet === 2500 && T.mySide.pair === 1500 && T.mySide.p3 === 100, `${tag} chips go on the chosen spot: main €25, Pair €15, Poker 3 €1`, JSON.stringify([T.myBet, T.mySide]));
  ok(await noOverlap(P) && await P.evaluate(() => { const st = document.querySelector('.tg-stage'); return st.scrollHeight <= st.clientHeight + 1; }), `${tag} nothing overlaps, nothing scrolls`);
  await P.screenshot({ path: `/tmp/s60/r69-spots-${vp.height}.png` });
  await P.click('.lb-spot[data-spot=pair]'); await P.click('[data-add="2500"]'); await P.waitForTimeout(700);
  T = await state(); ok(T.mySide.pair === 2500, `${tag} a side bet stops at the main bet`, String(T.mySide.pair));
  ok((await P.textContent('[data-clear]')).trim() === 'Clear Pair', `${tag} with Pair chosen the button says "Clear Pair"`);
  if (T.phase === 'bet' && T.left > 2500) { await P.click('[data-clear]'); await P.waitForTimeout(700); T = await state(); ok(!T.mySide.pair && T.myBet === 2500 && T.mySide.p3 === 100, `${tag} it clears only that spot`, JSON.stringify(T.mySide));
    if (T.phase === 'bet' && T.left > 2500) { await P.click('.lb-spot[data-spot=main]'); await P.click('[data-clear]'); await P.waitForTimeout(700); T = await state(); ok(!T.myBet && !T.mySide.p3, `${tag} "Clear bet" on the main spot takes everything back`); } }
  // insurance prompt: the table view is changed on the way to the page (the engine itself is tested in ins-r36-69)
  await P.route('**/api/table', async r => { const req = r.request().postDataJSON(); if (req.a === 'mpBjIns') { P.__ins = req; return r.fulfill({ json: { error: 'test', _s: 409 }, status: 409 }); } const res = await r.fetch(); const j = await res.json(); if (j.table?.seats) { const me = j.table.me; j.table.phase = 'ins'; j.table.left = 8000; j.table.dealer = ['As', null]; j.table.dealerTotal = 11; j.table.options = null; j.table.ins = { ask: true, cost: 1250, bet: 0, back: null }; if (me >= 0) { j.table.seats[me].hands = [{ cards: ['9h', '8d'], bet: 2500, total: 17, soft: false, done: false, doubled: false, res: null, back: null }]; j.table.seats[me].bet = 2500; } j.table.myBet = 0; } r.fulfill({ json: j }); });
  await P.waitForSelector('[data-ins="1"]', { timeout: 8000 });
  const it = await P.locator('.lb-ctrl').innerText();
  ok(/Insurance €12\.50/.test(it) && /€37\.50/.test(it) && /No insurance/.test(it) && /Ace/.test(it), `${tag} insurance prompt: cost €12.50, returns €37.50, or No insurance`, it.replace(/\n/g, ' | ').slice(0, 160));
  ok((await P.textContent('[data-timer]')).includes('Insurance?') && await P.locator('[data-act]').count() === 0, `${tag} the bar says "Insurance?" and no Hit/Stand is shown`);
  ok(await P.evaluate(() => { const st = document.querySelector('.tg-stage'); return st.scrollHeight <= st.clientHeight + 1; }), `${tag} the prompt fits without scrolling`);
  await P.screenshot({ path: `/tmp/s60/r69-ins-${vp.height}.png` });
  await P.unroute('**/api/table'); await post('/api/table', { a: 'mpBjLeave', table: 'bj1' }, tok); await P.context().close();
}
// single-player: play real hands until the dealer shows an Ace
{ const tok = await reg('so69'), P = await page(tok); await P.goto(`${BASE}/#/table/blackjack?solo`); await P.waitForSelector('[data-deal]');
  ok((await P.textContent('[data-clear]')).trim() === 'Clear bet', 'solo: the button says "Clear bet"');
  let seen = false;
  for (let i = 0; i < 70 && !seen; i++) {
    await P.waitForSelector('[data-deal]:not([disabled])', { timeout: 15000 }); await P.click('[data-deal]'); await P.waitForFunction(() => !document.querySelector('[data-deal]'), null, { timeout: 15000 });
    await P.waitForFunction(() => document.querySelector('[data-act]:not([disabled])') || document.querySelector('.bj-band'), null, { timeout: 15000 });
    if (await P.locator('[data-act="insure"]').count()) { seen = true; break; }
    for (let k = 0; k < 6 && await P.locator('[data-act="stand"]:not([disabled])').count(); k++) { await P.click('[data-act="stand"]'); await P.waitForTimeout(900); }
    await P.waitForSelector('.bj-band', { timeout: 15000 });
  }
  ok(seen, 'solo: a dealer Ace brings the insurance question (within 70 hands)');
  if (seen) { const t = await P.locator('.bj-ctrl').innerText(); ok(/Insurance €/.test(t) && /No insurance/.test(t) && /Ace/.test(t) && await P.locator('[data-act="hit"]').count() === 0, 'solo: Insurance / No insurance, no Hit yet', t.replace(/\n/g, ' | ').slice(0, 140));
    await P.screenshot({ path: '/tmp/s60/r69-solo-ins.png' });
    const b0 = (await post('/api/play', { a: 'me' }, tok)).account; await P.click('[data-act="insure"]');
    await P.waitForFunction(() => document.querySelector('.bj-band') || document.querySelector('[data-act="stand"]:not([disabled])'), null, { timeout: 15000 });
    for (let k = 0; k < 6 && await P.locator('[data-act="stand"]:not([disabled])').count(); k++) { await P.click('[data-act="stand"]'); await P.waitForTimeout(900); }
    await P.waitForSelector('.bj-band', { timeout: 15000 }); const band = await P.locator('.bj-band').innerText();
    ok(/Insurance (paid|€[\d.,]+ lost)/.test(band), 'solo: the result says what the insurance did', band.replace(/\n/g, ' | ')); await P.screenshot({ path: '/tmp/s60/r69-solo-res.png' }); }
  await P.context().close(); }
ok(!errs.length, 'no page errors', errs.join(' | '));
console.log(`${pass} passed, ${fail} failed`); await br.close(); process.exit(fail ? 1 : 0);
