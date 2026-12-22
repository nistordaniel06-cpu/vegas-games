// r36.27 Lobby from the admin panel: Top 10 order, "Recommended for you" for new players, adding / taking slots out of
// categories. Empty settings = the automatic lobby exactly as before. Chrome emulation (Pixel 7) on the local dev servers;
// admin e2eowner (run tests/mkadmin.mjs first).
import { chromium, devices } from 'playwright-core'; import './age-patch.mjs';
const { TOP10, GAMES } = await import('../demo-app/js/data.js');
const ADM = 'http://localhost:8766', BASE = 'http://localhost:8765';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const post = async (path, body, tok) => { const r = await fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json', origin: ADM, ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify(body) }); return r.json(); };
const tok = (await post('/api/admin', { a: 'login', username: 'e2eowner', password: 'Owner123x' })).token;
await post('/api/admin', { a: 'resetSection', section: 'lobby' }, tok);
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const errs = [];
const player = async () => {   // a new player (no history on this device)
  const ctx = await br.newContext(devices['Pixel 7']);
  await ctx.addInitScript(() => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ settings: { sound: false, lang: 'en' }, tut: 1 })); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); });
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); return p;
};
const lobby = async p => {
  await p.goto(BASE + '/#/'); await p.waitForSelector('.top10 .item', { timeout: 20000 }); await p.waitForTimeout(500);
  return p.evaluate(() => ({ top: [...document.querySelectorAll('.top10 .item')].map(x => x.querySelector('.tile, a')?.textContent.trim().slice(0, 40)), rec: [...document.querySelectorAll('[data-recnew] .tile, [data-recnew] a.tile')].map(x => x.textContent.trim().slice(0, 40)), recAny: !!document.querySelector('[data-recsec]') }));
};
const cat = async (p, id) => { await p.goto(BASE + `/#/slots?cat=${id}`); await p.waitForSelector('[data-count]', { timeout: 20000 }); await p.waitForTimeout(300); return p.$$eval('.grid .tile', t => t.map(x => x.textContent)); };
const title = id => GAMES.find(g => g.id === id).title;

// 1) nothing set: the lobby is the automatic one (as before r36.27)
let p = await player();
const before = await lobby(p), fruitBefore = await cat(p, 'fruit'), popBefore = await cat(p, 'popular');
ok(before.top.length === 10 && TOP10.slice(0, 10).every((id, i) => before.top[i].includes(title(id))), 'no lobby settings: Top 10 is the built-in order', before.top.join(' | '));
ok(!before.recAny, 'no lobby settings: a new player sees no "Recommended for you" row (as before)');
await p.context().close();

// 2) the admin page: set Top 10 (Shining Vegas 10 first), picks for new players, a category change, then Save
const ac = await br.newContext(devices['Pixel 7']); await ac.addInitScript(t => { localStorage.setItem('vga-token', t); sessionStorage.setItem('vga-token', t); }, tok);
const a = await ac.newPage(); a.on('pageerror', e => errs.push('admin: ' + e.message));
await a.goto(ADM + '/#/lobby'); await a.waitForSelector('[data-top="0"]', { timeout: 30000 });
ok(await a.$eval('[data-top="0"]', s => s.value) === TOP10[0], 'admin Lobby page opens with the current Top 10 filled in');
await a.selectOption('[data-top="0"]', 'shining-vegas-10'); await a.selectOption('[data-top="1"]', 'burning-vegas-100');
await a.selectOption('[data-rec="0"]', 'burning-hot-vegas'); await a.selectOption('[data-rec="1"]', 'shining-vegas-10');
await a.click('[data-cat="fruit"]'); await a.waitForTimeout(200);
const sweet = await a.$('tr[data-cid="sweet-tumble"] [data-cin]'), sv = await a.$('tr[data-cid="shining-vegas-10"] [data-cin]');
ok(await sv.getAttribute('aria-checked') === 'true' && await sweet.getAttribute('aria-checked') === 'false', 'Classic Fruits shows its automatic slots (Shining Vegas 10 in, Sweet Tumble out)');
await a.click('tr[data-cid="sweet-tumble"] [data-cin]'); await a.click('tr[data-cid="shining-vegas-10"] [data-cin]'); await a.waitForTimeout(100);
ok(await a.textContent('tr[data-cid="sweet-tumble"]').then(t => /Added by you/.test(t)) && await a.textContent('tr[data-cid="shining-vegas-10"]').then(t => /Taken out by you/.test(t)), 'the switches mark "Added by you" / "Taken out by you"');
await a.click('[data-lsave]'); await a.waitForTimeout(1500);
const pub = await post('/api/play', { a: 'pub' });
ok(pub.lobby?.top10?.[0] === 'shining-vegas-10' && pub.lobby.top10[1] === 'burning-vegas-100' && pub.lobby.top10.length === 10 && pub.lobby.recoNew.join() === 'burning-hot-vegas,shining-vegas-10'
  && pub.lobby.cats.fruit.add.includes('sweet-tumble') && pub.lobby.cats.fruit.remove.includes('shining-vegas-10'), 'Save stores the lobby for players', JSON.stringify(pub.lobby));
await a.screenshot({ path: '/tmp/out/admin-lobby.png', fullPage: true }).catch(() => {});

// 3) the player sees it
p = await player();
const after = await lobby(p), fruitAfter = await cat(p, 'fruit'), popAfter = await cat(p, 'popular');
ok(after.top[0].includes('Shining Vegas 10') && after.top[1].includes('Burning Vegas 100') && after.top.length === 10, 'home Top 10 follows the admin order', after.top.slice(0, 3).join(' | '));
ok(after.rec.length === 2 && after.rec[0].includes('Burning Vegas 5') && after.rec[1].includes('Shining Vegas 10'), 'a new player sees the admin picks under "Recommended for you"', after.rec.join(' | '));
ok(fruitAfter.some(t => t.includes('Sweet Tumble')) && !fruitAfter.some(t => t.includes('Shining Vegas 10')) && fruitAfter.length === fruitBefore.length, 'Classic Fruits: Sweet Tumble added, Shining Vegas 10 taken out, everything else as before', `${fruitBefore.length} → ${fruitAfter.length}`);
ok(popAfter[0].includes('Shining Vegas 10') && popAfter.length === popBefore.length, 'Popular follows the new Top 10 order');
await p.goto(BASE + '/#/game/burning-vegas-40?demo'); await p.waitForSelector('[data-spin]'); await p.waitForTimeout(800);
await p.evaluate(() => { const o = JSON.parse(localStorage.getItem('vg-plays') || '{}'); o['burning-vegas-40'] = 5; localStorage.setItem('vg-plays', JSON.stringify(o)); });
const played = await lobby(p);
ok(played.recAny && played.rec.length === 0, 'after playing, "Recommended for you" is personal again (the admin picks are only for new players)');
await p.context().close();

// 4) a disabled slot never shows, even if picked; Reset brings back the automatic lobby
const s0 = await post('/api/admin', { a: 'settings' }, tok); const gms = s0.settings.games; gms['shining-vegas-10'] = { ...gms['shining-vegas-10'], enabled: false };
await post('/api/admin', { a: 'saveSettings', section: 'games', value: gms }, tok);
p = await player(); const hid = await lobby(p);
ok(!hid.top.some(t => t.includes('Shining Vegas 10')) && !hid.rec.some(t => t.includes('Shining Vegas 10')), 'a slot switched off in Games is not shown in the Top 10 or the picks');
await p.context().close();
gms['shining-vegas-10'] = { ...gms['shining-vegas-10'], enabled: true }; await post('/api/admin', { a: 'saveSettings', section: 'games', value: gms }, tok);
const bad = await post('/api/admin', { a: 'saveSettings', section: 'lobby', value: { top10: ['nope', 'burning-vegas-20', 'burning-vegas-20'], recoNew: [], cats: { fruit: { add: ['x'], remove: [] }, hacked: { add: ['burning-vegas-20'] } } } }, tok);
ok(bad.settings?.lobby?.top10?.join() === 'burning-vegas-20' && !bad.settings.lobby.cats.hacked && !bad.settings.lobby.cats.fruit, 'the server keeps only known slots, once each, and known categories', JSON.stringify(bad.settings?.lobby || bad));
await a.goto(ADM + '/#/lobby'); await a.waitForSelector('[data-lreset]'); await a.click('[data-lreset]'); await a.waitForSelector('.modal'); await a.click('.modal .btn-gold, .modal [data-yes]').catch(() => {}); await a.waitForTimeout(1500);
const pub2 = await post('/api/play', { a: 'pub' });
ok(!pub2.lobby.top10.length && !pub2.lobby.recoNew.length && !Object.keys(pub2.lobby.cats).length, 'Reset the lobby: back to the automatic lobby', JSON.stringify(pub2.lobby));
ok(!errs.length, 'no page errors', errs.join(' | '));
await br.close();
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
