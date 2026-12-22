// r36.28–r36.36 (package 2): banners from the admin, game skins (big-win plate, loading art), "Share my win", recent wins
// ticker, 16 avatars, gift calendar (off until the owner sets it), My stats, living covers, long-press game card.
// Chrome emulation (Pixel 7) on the local dev servers; admin e2eowner (tests/mkadmin.mjs first). Not a phone test.
import { chromium, devices } from 'playwright-core'; import './age-patch.mjs';
const ADM = 'http://localhost:8766', BASE = 'http://localhost:8765';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const post = async (path, body, tok, adm) => { const r = await fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(adm ? { origin: ADM } : {}), ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify(body) }); return r.json(); };
const atok = (await post('/api/admin', { a: 'login', username: 'e2eowner', password: 'Owner123x' }, null, true)).token;
const adm = (a, b) => post('/api/admin', { a, ...b }, atok, true);
for (const s of ['banners', 'ticker', 'calendar', 'lobby']) await adm('resetSection', { section: s });
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' }); const errs = [];
const page = async (tok, account) => {
  const ctx = await br.newContext(devices['Pixel 7']);
  await ctx.addInitScript(([t, a]) => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ token: t, account: a, settings: { sound: false, lang: 'en', motionV: 2 }, tut: 1, guest: { demo: 5000, favorites: [] } })); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); }, [tok || null, account || null]);
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); return p;
};

// ---- banners (r36.28)
let pub = await post('/api/play', { a: 'pub' });
ok(pub.banners?.length === 2 && pub.banners.map(b => b.link).join() === '#/slots?q=burning,#/game/shining-vegas-10', 'two banners by default: Burning Vegas and Shining Vegas 10', JSON.stringify(pub.banners));
let p = await page();
await p.goto(BASE + '/#/'); await p.waitForSelector('.hero-track .slide'); await p.waitForTimeout(600);
const slides = await p.$$eval('.hero-track .slide', s => s.map(x => x.textContent.replace(/\s+/g, ' ').trim().slice(0, 40)));
ok(slides.length === pub.promos.length + 2 && /SHINING/.test(slides[slides.length - 1]), 'the home carousel shows the promotions, then the banners', slides.join(' | '));
await p.evaluate(() => [...document.querySelectorAll('[data-promo]')].find(b => b.dataset.promo === '#/game/shining-vegas-10').click()); await p.waitForTimeout(800);
const bad = await adm('saveSettings', { section: 'banners', value: [{ on: true, img: 'burning', title: 'X', link: 'https://evil.example' }] });
ok(!!bad.error || bad.ok === false || !bad.settings, 'a banner that leads outside the casino is refused', JSON.stringify(bad).slice(0, 120));
const fut = new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10);
await adm('saveSettings', { section: 'banners', value: [{ on: true, first: true, img: 'newslots', title: 'NEW', strong: 'SLOTS', line: 'x', cta: 'SEE', link: '#/slots', from: '', to: '' }, { on: true, img: 'burning', title: 'LATER', link: '#/slots', from: fut, to: '' }, { on: false, img: 'shining', title: 'OFF', link: '#/slots' }] });
pub = await post('/api/play', { a: 'pub' });
ok(pub.banners.length === 1 && pub.banners[0].first && pub.banners[0].img === 'newslots', 'only banners switched on and inside their dates reach players; "before the promotions" works', JSON.stringify(pub.banners));
await adm('resetSection', { section: 'banners' });

// ---- recent wins + my stats (r36.31, r36.32): a real player plays a few rounds
const u = 'annamaria' + (Date.now() % 1e5), reg = await post('/api/play', { a: 'register', username: u, email: u + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true }), tok = reg.token;
ok(!!tok, 'a test player is registered');
await adm('saveSettings', { section: 'ticker', value: { on: true, min: 1 } });
let wins = 0; for (let i = 0; i < 120 && wins < 3; i++) { const r = await post('/api/play', { a: 'spin', game: 'burning-hot-vegas', bet: 2, useFree: false, nonce: 'w' + i + Math.random().toString(36).slice(2, 8) }, tok); if (r.error) { console.log('spin', r.error); break; } if ((r.total || r.round?.total || r.win || 0) >= 1) wins++; }
const rw = await post('/api/play', { a: 'recentWins' });
ok(rw.rows?.length > 0 && rw.rows.every(r => /^\w{2}\*\*\*\w$/.test(r.name) && r.win >= 1) && rw.rows.some(r => r.name === u.slice(0, 2) + '***' + u.slice(-1)), 'recent wins: real rounds, names masked', JSON.stringify(rw.rows?.slice(0, 2)));
p = await page(); await p.goto(BASE + '/#/'); await p.waitForSelector('[data-wtick]:not([hidden])', { timeout: 15000 }).catch(() => {});
ok(await p.$eval('[data-wtick]', e => !e.hidden && /won €/.test(e.textContent)).catch(() => false), 'the home page shows the recent wins line');
await adm('saveSettings', { section: 'ticker', value: { on: false, min: 10 } });
ok((await post('/api/play', { a: 'recentWins' })).rows.length === 0, 'switched off in the admin: no recent wins');
const ms = await post('/api/play', { a: 'myStats' }, tok);
ok(ms.rounds > 0 && ms.staked >= 2 && ms.favorites[0]?.game === 'burning-hot-vegas' && (!ms.biggest || ms.biggest.win > 0), 'My stats: rounds, staked, biggest win, most played slot', JSON.stringify(ms).slice(0, 200));
const acct = (await post('/api/play', { a: 'me' }, tok)).account;
p = await page(tok, acct); await p.goto(BASE + '/#/stats'); await p.waitForSelector('.mst', { timeout: 15000 }).catch(() => {});
ok(await p.$eval('.mst', e => /rounds played/.test(e.textContent) && /Burning Vegas 5/.test(e.textContent)).catch(() => false), 'the My stats page shows them');

// ---- gift calendar (r36.33): off by default, the owner sets the amounts
pub = await post('/api/play', { a: 'pub' });
ok(pub.calendar && !pub.calendar.on, 'gift calendar is off by default (it pays real Bonus)');
ok(!!(await post('/api/play', { a: 'calClaim' }, tok)).error, 'while it is off nobody can open a gift');
await adm('saveSettings', { section: 'calendar', value: { on: true, days: [0.5, 1, 1, 1, 2, 2, 5] } });
const b0 = (await post('/api/play', { a: 'me' }, tok)).account.bonus;
const c1 = await post('/api/play', { a: 'calClaim' }, tok), c2 = await post('/api/play', { a: 'calClaim' }, tok);
const b1 = (await post('/api/play', { a: 'me' }, tok)).account.bonus;
ok(c1.day === 1 && c1.amount === 0.5 && Math.abs(b1 - b0 - 0.5) < 1e-9 && !!c2.error, 'day 1 pays €0.50 Bonus once; a second tap the same day pays nothing', JSON.stringify({ c1: [c1.day, c1.amount], c2: c2.error, b0, b1 }));
p = await page(tok, (await post('/api/play', { a: 'me' }, tok)).account); await p.goto(BASE + '/#/'); await p.waitForSelector('[data-gcal]', { timeout: 15000 }).catch(() => {});
ok(await p.$eval('[data-gclaim]', b => b.disabled && /tomorrow/i.test(b.textContent)).catch(() => false) && await p.$$eval('[data-gd]', d => d.length === 7), 'the home page shows the 7 gifts and today\'s is already open');
await adm('resetSection', { section: 'calendar' });

// ---- avatars (r36.34)
const av = await post('/api/play', { a: 'profile', avatar: 13, portrait: true }, tok);
ok((av.account || {}).avatar === 13, 'a player can pick one of the 8 new portraits (ids 8-15)', JSON.stringify(av).slice(0, 120));
p = await page(tok, av.account); await p.goto(BASE + '/#/account/details'); await p.waitForSelector('[data-av]', { timeout: 15000 }).catch(() => {});
ok(await p.$$eval('[data-av]', b => b.length === 16 && b.some(x => x.innerHTML.includes('tiger.webp'))).catch(() => false), 'the avatar picker shows 16 portraits');

// ---- living covers (r36.35), long-press card (r36.36)
p = await page(); await p.goto(BASE + '/#/slots'); await p.waitForSelector('.tile'); await p.waitForTimeout(500);
const tiles = await p.evaluate(() => ({ newShine: getComputedStyle(document.querySelector('.tile.t-new .cover'), '::after').animationName, fire: getComputedStyle(document.querySelector('.tile.t-fire .cover'), '::before').animationName, crown: !!document.querySelector('.tile.t-crown') }));
ok(tiles.newShine === 'cvshine' && tiles.fire === 'fireflick' && tiles.crown, 'covers: light sweep on NEW slots, flames on the fire slots, glint on the crown slot', JSON.stringify(tiles));
const t = await p.$('.tile[data-tid="shining-vegas-10"] a[href^="#/game/"]'); await t.scrollIntoViewIfNeeded(); await p.waitForTimeout(300); const bx = await t.boundingBox();
await p.mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2); await p.mouse.down(); await p.waitForTimeout(800); await p.mouse.up(); await p.waitForTimeout(800);
ok((await p.evaluate(() => location.hash)) === '#/about/shining-vegas-10', 'press and hold a slot: its card opens (not the game)', await p.evaluate(() => location.hash));
await p.waitForSelector('.gi-syms figure', { timeout: 10000 }).catch(() => {});
ok(await p.$$eval('.gi-syms figure', f => f.length >= 8 && f.some(x => /Crown|Red 7/.test(x.textContent))).catch(() => false), 'the card shows how it plays and the symbols with their top pay');
await p.screenshot({ path: '/tmp/out/p2-card.png' }).catch(() => {});

// ---- game skins (r36.29): loading art and the big-win plate; "Share my win" (r36.30)
p = await page(); await p.goto(BASE + '/#/game/shining-vegas-10?demo&intro'); await p.waitForSelector('.gload', { timeout: 15000 }).catch(() => {});
ok(await p.$eval('.gload', e => e.classList.contains('skin') && getComputedStyle(e).backgroundImage.includes('load-crown')).catch(() => false), 'the game opens on its own loading art');
p = await page(); await p.goto(BASE + '/#/game/shining-vegas-10?demo'); await p.waitForTimeout(3500);
await p.evaluate(() => { document.querySelector('.game').__celebrate(30, 1); }); await p.waitForTimeout(900);
const bw = await p.evaluate(() => ({ plate: document.querySelector('.bigwin2 .bw-plate')?.getAttribute('src'), share: !!document.querySelector('.bigwin2 [data-bwshare]') }));
ok(bw.plate === '/assets/games/skins/plate-crown.webp' && bw.share, 'big win: the title sits on the crown plate and has "Share my win"', JSON.stringify(bw));
await p.screenshot({ path: '/tmp/out/p2-bigwin.png' }).catch(() => {});
const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }).catch(() => null), p.click('[data-bwshare]')]);
let size = 0; if (dl) { const f = await dl.path(); size = (await import('node:fs')).statSync(f).size; (await import('node:fs')).copyFileSync(f, '/tmp/out/p2-share.jpg'); }
ok(dl && /win\.jpg$/.test(dl.suggestedFilename()) && size > 50000, '"Share my win" makes a picture (downloaded here; on a phone the share sheet opens)', `${dl?.suggestedFilename()} ${size}`);
ok(!errs.length, 'no page errors', errs.join(' | '));
await br.close();
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
