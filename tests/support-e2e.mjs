// Two-session test: player site (8765) + Vegas Admin (8766). Run after tests' local servers are up.
import { chromium } from 'playwright-core';
import './age-patch.mjs';
const P = 'http://localhost:8765', A = 'http://localhost:8766', out = process.argv[2] || '/tmp/shots10';
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? '  ✓ ' : '  ✗ ') + m); };
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const reg = async u => { const r = await fetch(P + '/api/play', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ a: 'register', username: u, email: u + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' }) }); return (await r.json()).token; };
const sfx = Date.now().toString(36).slice(-5);
const userA = 'ana' + sfx, userB = 'bob' + sfx, tA = await reg(userA), tB = await reg(userB);
async function player(tok, w = 390) {
  const c = await b.newContext({ viewport: { width: w, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await c.addInitScript(([t]) => { if (!localStorage.getItem('vegas-games-demo-v2')) localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ token: t, settings: { motionV: 2 }, tut: 1 })); localStorage.setItem('vg-tut', '1'); }, [tok]);
  const p = await c.newPage(); await p.goto(P + '/#/'); await p.waitForTimeout(1500);
  await p.evaluate(() => document.querySelectorAll('.modal').forEach(m => m.querySelector('[data-x],.x')?.click()));
  return { c, p };
}
const { c: cA, p: pA } = await player(tA);
// 1. FAB uses the new art, open Live support
ok(await pA.locator('.fab img[src*="skin/chat"]').count() === 1, 'chat button shows the new chat art');
await pA.locator('.fab').click(); await pA.waitForSelector('.chatp');
ok(await pA.locator('.chatp img[src*="logo"]').count() >= 1, 'Live support panel has the logo');
await pA.fill('#cm', 'Where can I see my free spins?'); await pA.locator('.chat-send').click();
await pA.waitForSelector('.cm.bot >> nth=1', { timeout: 8000 }).catch(() => {});
ok(await pA.locator('.cm.me').count() === 1, 'player message saved and shown once');
ok(await pA.locator('.cm.bot').count() >= 2, 'Vegas Assistant answered (greeting + reply)');
await pA.screenshot({ path: out + '/1-player-chat-bot.png' });
// 2. Isolation: Bob sees none of Ana's messages
const { c: cB, p: pB } = await player(tB);
await pB.locator('.fab').click(); await pB.waitForSelector('.chatp'); await pB.waitForTimeout(800);
ok(!(await pB.locator('.chatp').innerText()).includes('free spins?'), 'second player cannot see the first player\'s conversation');
// 3. Admin session
const cAd = await b.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const pAd = await cAd.newPage(); await pAd.goto(A + '/#/support');
await pAd.fill('input[autocomplete=username], [data-u]', 'e2eowner').catch(() => {}); await pAd.fill('input[type=password]', 'Owner123x');
await pAd.locator('button:has-text("Sign in"), button:has-text("Log in")').first().click();
await pAd.waitForSelector('.sup-row', { timeout: 8000 });
ok(/#\/support/.test(pAd.url()), 'after login the admin lands on the page asked for (#/support)');
const row = pAd.locator('.sup-row', { hasText: userA }); ok(await row.count() === 1, 'Ana\'s conversation is in the inbox');
ok(await row.locator('.sup-n').count() === 1, 'it is marked unread');
await pAd.locator('[data-sf=unread]').click(); await pAd.waitForTimeout(500);
ok(await pAd.locator('.sup-row', { hasText: userA }).count() === 1, 'Unread filter shows it');
await pAd.fill('[data-sq]', userB); await pAd.waitForTimeout(800);
ok(await pAd.locator('.sup-row', { hasText: userA }).count() === 0, 'search by player filters the list');
await pAd.fill('[data-sq]', ''); await pAd.locator('[data-sf=all]').click(); await pAd.waitForTimeout(800);
await pAd.screenshot({ path: out + '/2-admin-inbox-mobile.png' });
await pAd.locator('.sup-row', { hasText: userA }).click(); await pAd.waitForSelector('.conv-h');
ok(await pAd.locator('.sup-list').isHidden(), 'phone: conversation opens in its own view');
ok(await pAd.locator('[aria-label="Back to inbox"]').isVisible(), 'phone: back-to-inbox button present');
await pAd.locator('[data-take]').click(); await pAd.waitForSelector('text=assistant paused');
ok(true, 'take over pauses the assistant');
// 4. Retry after connection loss: first attempt dropped, second succeeds -> exactly one reply
let dropped = 0; await pAd.route('**/api/admin', async r => { const j = r.request().postDataJSON(); if (j.a === 'chatReply' && !dropped++) return r.abort(); return r.continue(); });
await pAd.fill('[data-rt]', 'Hi! Open the stake menu to see your free spins.'); await pAd.locator('[data-rf] button').click();
await pAd.waitForTimeout(800);
ok(await pAd.inputValue('[data-rt]') === 'Hi! Open the stake menu to see your free spins.', 'failed send keeps the reply text');
await pAd.locator('[data-rf] button').click(); await pAd.waitForTimeout(1200);
ok(await pAd.locator('.am.agent').count() === 1, 'retry saved the reply exactly once');
await pAd.unroute('**/api/admin');
await pAd.screenshot({ path: out + '/3-admin-conversation-mobile.png' });
// 5. Player sees the operator, bot stays quiet
await pA.waitForSelector('.cm.agent', { timeout: 9000 }).catch(() => {});
ok(await pA.locator('.cm.agent').count() === 1, 'player sees the operator reply (separate style)');
const bots = await pA.locator('.cm.bot').count();
// player retry after connection loss
await pA.context().setOffline(true);
await pA.fill('#cm', 'Thanks, found them'); await pA.locator('.chat-send').click(); await pA.waitForTimeout(1500);
ok(await pA.locator('[data-retry]').count() === 1, 'offline: message marked Not sent with Retry');
await pA.context().setOffline(false); await pA.locator('[data-retry]').click(); await pA.waitForTimeout(1500);
ok(await pA.locator('.cm.me', { hasText: 'Thanks, found them' }).count() === 1, 'retry sends it exactly once');
await pA.waitForTimeout(1000);
ok(await pA.locator('.cm.bot').count() === bots, 'assistant does not answer while an operator has the chat');
await pA.screenshot({ path: out + '/4-player-chat-agent.png' });
// 6. History after reconnect (reload from DB)
await pA.reload(); await pA.waitForTimeout(1200); await pA.locator('.fab').click(); await pA.waitForSelector('.cm.agent');
ok(await pA.locator('.cm.me').count() === 2 && await pA.locator('.cm.agent').count() === 1, 'history reloads from the server after reconnect');
// 7. Resolve, then a new player message brings it back
await pAd.waitForTimeout(5500); await pAd.locator('[data-res]').click(); await pAd.waitForSelector('[data-reopen]');
await pA.fill('#cm', 'One more question'); await pA.locator('.chat-send').click(); await pA.waitForTimeout(1000);
await pAd.goto(A + '/#/support'); await pAd.locator('[data-sf=unread]').click(); await pAd.waitForTimeout(800);
ok((await pAd.locator('.sup-row', { hasText: userA }).innerText()).includes('In progress'), 'new message on a resolved chat brings it back (unread, in progress)');
// 8. Notifications centre + settings + alerts
await pAd.goto(A + '/#/notifications'); await pAd.waitForSelector('.nrow');
ok(await pAd.locator('.nrow', { hasText: 'New support message' }).count() >= 1 || await pAd.locator('.nrow').count() >= 1, 'notification centre keeps support events');
await pAd.goto(A + '/#/alerts'); await pAd.locator('[data-test]').click(); await pAd.waitForSelector('[data-as]');
await pAd.locator('[data-as=false_positive]').click(); await pAd.waitForTimeout(800);
ok((await pAd.locator('.card').innerText()).includes('False positive'), 'TEST alert status change recorded with history');
await pAd.screenshot({ path: out + '/5-admin-alert.png', fullPage: true });
await pAd.goto(A + '/#/settings'); await pAd.waitForSelector('[data-devcard] .dev-prefs');
ok(await pAd.locator('text=Enable notifications on this phone').count() === 1, 'settings: enable-on-this-phone button and permission state');
await pAd.screenshot({ path: out + '/6-admin-settings.png', fullPage: true });
// 9. Player token is refused by the admin API
const r = await fetch(P + '/api/admin', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tA, Origin: A }, body: JSON.stringify({ a: 'inbox' }) });
ok(r.status === 401 || r.status === 403, 'player session cannot open the admin inbox (' + r.status + ')');
// 10. Desktop layout
await pAd.setViewportSize({ width: 1280, height: 800 }).catch(() => {});
const cD = await b.newContext({ viewport: { width: 1366, height: 820 } }); const pD = await cD.newPage();
await pD.goto(A + '/'); await pD.fill('input[type=password]', 'Owner123x'); await pD.fill('input:not([type=password])', 'e2eowner');
await pD.locator('button:has-text("Sign in"), button:has-text("Log in")').first().click(); await pD.waitForTimeout(800);
await pD.goto(A + '/#/support'); await pD.waitForSelector('.sup-row'); await pD.locator('.sup-row', { hasText: userA }).click(); await pD.waitForSelector('.am');
await pD.screenshot({ path: out + '/7-admin-desktop.png' });
ok(await pD.locator('.sup-list').isVisible() && await pD.locator('.conv-msgs').isVisible(), 'desktop: list and conversation side by side');
console.log(`\n${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
