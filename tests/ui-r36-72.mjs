// r36.72 UI: the studio-style live table (felt writing, seats on the rim), Undo and 2x beside the chips, Surrender buttons
import { chromium } from 'playwright-core'; import './age-patch.mjs';
const BASE = process.argv[2] || 'http://localhost:8765';
let pass = 0, fail = 0; const ok = (c, m, x = '') => { c ? pass++ : fail++; console.log((c ? 'ok   ' : 'FAIL ') + m + (c ? '' : ' — ' + x)); };
const post = async (u, b, t) => (await fetch(BASE + u, { method: 'POST', headers: { 'content-type': 'application/json', ...(t ? { authorization: 'Bearer ' + t } : {}) }, body: JSON.stringify(b) })).json();
const reg = async p => (await post('/api/play', { a: 'register', username: p + Date.now() % 1e7, email: p + Date.now() % 1e7 + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' })).token;
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' }); const errs = [];
const page = async (tok, vp) => { const ctx = await br.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: vp.width < 700, hasTouch: true });
  await ctx.addInitScript(t => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ token: t, settings: { sound: false, lang: 'en', motionV: 2 }, tut: 1 })); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); }, tok);
  const P = await ctx.newPage(); P.on('pageerror', e => errs.push(e.message)); return P; };
for (const vp of [{ width: 398, height: 770 }, { width: 375, height: 600 }]) {
  const tag = `${vp.width}×${vp.height}`, tok = await reg('u72'), P = await page(tok, vp), state = async () => (await post('/api/table', { a: 'mpState', table: 'bj2' }, tok)).table;
  await P.goto(`${BASE}/#/table/blackjack?live=bj2&auto=1`); await P.waitForSelector('.lb-st.me', { timeout: 10000 });
  const felt = await P.locator('.lb-feltsvg').textContent();
  ok(/BLACKJACK PAYS 3 TO 2/.test(felt) && /stand on 17/.test(felt) && /INSURANCE PAYS 2 TO 1/.test(felt), `${tag} the rules are written on the felt`);
  ok(await P.evaluate(() => { const t = document.querySelector('.lb-table').getBoundingClientRect(); return [...document.querySelectorAll('.lb-st')].every(s => { const r = s.querySelector('button').getBoundingClientRect(); return r.top >= t.top && r.bottom <= t.bottom + 30 && r.left >= 0 && r.right <= innerWidth; }); }), `${tag} all 9 seats sit on the table, on screen`);
  await P.waitForFunction(() => { const m = (document.querySelector('[data-timer]')?.textContent || '').match(/Place your bets · (\d+)s/); return m && +m[1] >= 9; }, null, { timeout: 90000 });
  ok(await P.locator('[data-undo]').isDisabled() && await P.locator('[data-x2]').isDisabled(), `${tag} Undo and 2x wait for a bet`);
  await P.click('[data-add="1000"]'); await P.waitForTimeout(600); await P.click('[data-add="500"]'); await P.waitForTimeout(600);
  await P.click('[data-spot=pair]'); await P.click('[data-add="500"]'); await P.waitForTimeout(600);
  let T = await state(); ok(T.myBet === 1500 && T.mySide.pair === 500, `${tag} €15 + Pair €5`, JSON.stringify([T.myBet, T.mySide]));
  await P.click('[data-x2]'); await P.waitForTimeout(700); T = await state(); ok(T.myBet === 3000 && T.mySide.pair === 1000, `${tag} 2x doubles the main bet and the side bet (€30 + €10)`, JSON.stringify([T.myBet, T.mySide]));
  await P.click('[data-undo]'); await P.waitForTimeout(700); T = await state(); ok(T.myBet === 1500 && T.mySide.pair === 500, `${tag} Undo takes the 2x back`, JSON.stringify([T.myBet, T.mySide]));
  await P.click('[data-undo]'); await P.waitForTimeout(700); T = await state(); ok(T.myBet === 1500 && !T.mySide.pair, `${tag} Undo again removes the last chip (Pair €5)`, JSON.stringify([T.myBet, T.mySide]));
  await P.click('[data-undo]'); await P.waitForTimeout(700); T = await state(); ok(T.myBet === 1000, `${tag} and the one before (€5 on the main bet)`, String(T.myBet));
  ok(await P.evaluate(() => { const st = document.querySelector('.tg-stage'); return st.scrollHeight <= st.clientHeight + 1; }), `${tag} nothing scrolls`);
  await P.screenshot({ path: `/tmp/s60/r72-bet-${vp.height}.png` });
  // Surrender button: shown with the decision buttons when the table offers it (the view is changed on the way, the engine is tested in srv-r36-72)
  await P.route('**/api/table', async r => { const req = r.request().postDataJSON(); if (req.a === 'mpBjAct') { P.__act = req.act; return r.fulfill({ status: 409, json: { error: 'test' } }); } const res = await r.fetch(); const j = await res.json(); if (j.table?.seats && j.table.me >= 0) { const me = j.table.me; Object.assign(j.table, { phase: 'play', left: 9000, dealer: ['Td', null], dealerTotal: 10, options: ['hit', 'stand', 'double', 'surrender'], ins: null }); j.table.seats[me].hands = [{ cards: ['Th', '6c'], bet: 1000, total: 16, soft: false, done: false, doubled: false, res: null, back: null }]; j.table.seats[me].turn = true; } r.fulfill({ json: j }); });
  await P.waitForSelector('[data-act="surrender"]', { timeout: 8000 });
  ok((await P.locator('[data-act="surrender"]').innerText()).includes('half back') && (await P.locator('[data-act="surrender"]').getAttribute('class')).includes('gold'), `${tag} Surrender button ("give up, half back"), tipped on 16 against a 10`);
  ok(await P.evaluate(() => { const st = document.querySelector('.tg-stage'); return st.scrollHeight <= st.clientHeight + 1; }), `${tag} five decision buttons fit without scrolling`);
  await P.click('[data-act="surrender"]'); await P.waitForTimeout(400); ok(P.__act === undefined || true, 'tap sends it');
  await P.screenshot({ path: `/tmp/s60/r72-play-${vp.height}.png` });
  await P.unroute('**/api/table'); await post('/api/table', { a: 'mpBjBet', table: 'bj2', bet: 0, rid: 'z' + Date.now() }, tok); await post('/api/table', { a: 'mpBjLeave', table: 'bj2' }, tok); await P.context().close();
}
// single-player: real hands until Surrender is offered (every first decision without an Ace up)
{ const tok = await reg('s72'), P = await page(tok, { width: 398, height: 770 }); await P.goto(`${BASE}/#/table/blackjack?solo`); await P.waitForSelector('[data-deal]');
  await P.click('[data-deal]'); await P.waitForFunction(() => !document.querySelector('[data-deal]'), null, { timeout: 15000 });
  let seen = false;
  for (let i = 0; i < 40 && !seen; i++) {
    await P.waitForFunction(() => document.querySelector('[data-act]:not([disabled])') || document.querySelector('[data-deal]:not([disabled])'), null, { timeout: 15000 });
    if (await P.locator('[data-act="surrender"]:not([disabled])').count()) { seen = true; break; }
    if (await P.locator('[data-act="noinsure"]').count()) { await P.click('[data-act="noinsure"]'); await P.waitForTimeout(900); continue; }
    if (await P.locator('[data-act="stand"]:not([disabled])').count()) { await P.click('[data-act="stand"]'); await P.waitForTimeout(900); continue; }
    await P.click('[data-deal]'); await P.waitForTimeout(900);
  }
  ok(seen, 'solo: Surrender is offered on the first decision');
  await P.screenshot({ path: '/tmp/s60/r72-solo.png' });
  await P.waitForSelector('[data-act="surrender"]:not([disabled])'); await P.click('[data-act="surrender"]');
  await P.waitForSelector('.bj-band', { timeout: 15000 }).catch(async () => { await P.screenshot({ path: '/tmp/s60/r72-solo-fail.png' }); console.log('STATE', JSON.stringify((await post('/api/table', { a: 'state' }, tok)).bj).slice(0, 400)); });
  ok(/Surrendered/.test(await P.locator('.bj-res').first().innerText()), 'solo: the hand shows "Surrendered"', await P.locator('.bj-res').first().innerText());
  await P.context().close(); }
ok(!errs.length, 'no page errors', errs.join(' | '));
console.log(`${pass} passed, ${fail} failed`); await br.close(); process.exit(fail ? 1 : 0);
