// r36.43–r36.46 (package 4): loss and wager limits, self-check, signed-in devices, Help & FAQ, promo codes, invite a friend.
// Chrome Pixel 7 emulation on the local dev servers; admin e2eowner (tests/mkadmin.mjs first).
import { chromium, devices } from 'playwright-core'; import './age-patch.mjs';
import { execFileSync } from 'node:child_process';
const ADM = 'http://localhost:8766', BASE = 'http://localhost:8765';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const post = async (path, body, tok, adm) => { const r = await fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': body.ua || 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36', ...(adm ? { origin: ADM } : {}), ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify(body) }); return r.json(); };
const atok = (await post('/api/admin', { a: 'login', username: 'e2eowner', password: 'Owner123x' }, null, true)).token;
const adm = (a, b) => post('/api/admin', { a, ...b }, atok, true);
const play = (a, b, t) => post('/api/play', { a, ...b }, t);
const reg = async (n, extra = {}) => { const u = n + (Date.now() % 1e6); const r = await play('register', { username: u, email: u + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01', ...extra }); return { u, tok: r.token }; };
const nonce = () => 'n' + Math.random().toString(36).slice(2, 12);
const spin = (t, stake = 1, game = 'burning-hot-vegas') => play('spin', { game, bet: stake, useFree: false, nonce: nonce() }, t);
for (const s of ['refer', 'promoCodes']) await adm('resetSection', { section: s });
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' }); const errs = [];
const page = async (tok, account) => { const ctx = await br.newContext(devices['Pixel 7']); await ctx.addInitScript(([t, a]) => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ token: t, account: a, settings: { sound: false, lang: 'en', motionV: 2 }, tut: 1, guest: { demo: 5000, favorites: [] } })); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); }, [tok || null, account || null]); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); return p; };

// ---- 1. wager and loss limits
const W = await reg('wagerlim');
await play('limits', { kind: 'wager', daily: 5, weekly: 0, monthly: 0 }, W.tok);
let n = 0, refused = null; for (let i = 0; i < 10; i++) { const r = await spin(W.tok, 1); if (r.error) { refused = r; break; } n++; }
ok(n === 5 && /wager limit/.test(refused?.error || ''), 'wager limit €5 a day: the 6th €1 stake is refused before it is taken', `${n} ${JSON.stringify(refused)}`);
let u = await play('rgUsage', {}, W.tok);
ok(u.used.daily.staked === 5 && u.wager.daily === 5, 'usage shows €5 staked today', JSON.stringify(u.used.daily));
await play('limits', { kind: 'wager', daily: 50 }, W.tok); u = await play('rgUsage', {}, W.tok);
ok(u.wager.daily === 5 && u.wager.pending?.daily === 50, 'a higher limit waits 24 hours', JSON.stringify(u.wager));
await play('limits', { kind: 'wager', daily: 3 }, W.tok); u = await play('rgUsage', {}, W.tok);
ok(u.wager.daily === 3, 'a lower limit applies at once');
const L = await reg('losslim'); await play('limits', { kind: 'loss', daily: 4 }, L.tok);
let lref = null, k = 0; for (let i = 0; i < 200; i++) { const r = await spin(L.tok, 1); if (r.error) { lref = r; break; } k++; }
u = await play('rgUsage', {}, L.tok);
ok((lref ? /loss limit/.test(lref.error) && u.used.daily.lost + 1 > 4 : k === 200) && u.used.daily.lost <= 4, 'loss limit €4: a stake that could pass it is refused; lost never above the limit', `${k} spins, lost ${u.used.daily.lost}, ${lref?.error}`);
const unit = execFileSync('node', ['--input-type=module', '-e', `
  const T = await import('${process.cwd()}/demo-app/api/_twallet.js'); const a = { cash: 100, bonus: 0, wlim: { daily: 5 } }; let out = [];
  T.take(a, 300); out.push('ok'); try { T.take(a, 300); out.push('took'); } catch (e) { out.push(e.code || e.message); }
  const b = { cash: 100, bonus: 0, llim: { daily: 5 } }; T.take(b, 400); T.give(b, 400); T.take(b, 400); try { T.take(b, 200); out.push('took'); } catch (e) { out.push(e.message.includes('loss') ? 'loss' : e.message); }
  console.log(JSON.stringify(out));`], { env: { ...process.env, VGD_LOCAL_FILE: '/tmp/p4-unit.json' } }).toString().trim().split('\n').pop();
ok(unit === '["ok","wagerlimit"]' || /"ok",".*wager.*","loss"/.test(unit) || unit === '["ok","wagerlimit","loss"]', 'tables: bets and buy-ins count for the limits (wager refused; a win lowers the loss)', unit);
let p = await page(W.tok, (await play('me', {}, W.tok)).account); await p.goto(BASE + '/#/account/limits'); await p.waitForSelector('[data-rgf=loss]', { timeout: 15000 }).catch(() => {});
ok(await p.$$eval('[data-rgf]', f => f.length === 2).catch(() => false) && /Staked so far: €5\.00/.test(await p.$eval('[data-rgf=wager]', e => e.textContent).catch(() => '')), 'Responsible play page: Loss limits and Wager limits cards with what was used');
await p.screenshot({ path: '/tmp/out/p4-limits.png', fullPage: false });

// ---- 2. self-check
await p.goto(BASE + '/#/page/selftest'); await p.waitForSelector('[data-st]');
for (let i = 0; i < 9; i++) await p.check(`input[name=q${i}][value="1"]`);
await p.click('[data-st] button'); await p.waitForSelector('[data-stres]');
ok(/High risk/.test(await p.$eval('[data-stres]', e => e.textContent)) && /Score 9 of 27/.test(await p.$eval('[data-stres]', e => e.textContent)), 'self-check: 9 answers "Sometimes" = score 9, high risk, with help links');
await p.screenshot({ path: '/tmp/out/p4-selftest.png' });

// ---- 5. signed-in devices
const D = await reg('devices');
const t2 = (await play('login', { username: D.u, password: 'Secret123', ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1' })).token;
let sl = await play('sessions', {}, D.tok);
ok(sl.rows.length === 2 && sl.rows.filter(r => r.current).length === 1 && sl.rows.some(r => r.dev === 'Safari on iPhone') && sl.rows.some(r => r.dev === 'Chrome on Android'), 'devices: two sign-ins listed with a short device name, this one marked', JSON.stringify(sl.rows.map(r => [r.dev, r.current])));
const pd = await page(D.tok, (await play('me', {}, D.tok)).account); await pd.goto(BASE + '/#/account/security'); await pd.waitForSelector('[data-dev]', { timeout: 15000 }).catch(() => {});
ok((await pd.$$('[data-dev]')).length === 2, 'Security page lists the devices'); await pd.evaluate(() => document.querySelector('[data-devs]').scrollIntoView()); await pd.screenshot({ path: '/tmp/out/p4-devices.png' });
const e1 = await play('sessionEnd', { others: true }, D.tok);
ok(e1.ended === 1 && !!(await play('me', {}, t2)).error && !(await play('me', {}, D.tok)).error, 'sign out all others: the other device is out, this one stays');

// ---- 7. Help & FAQ
await p.goto(BASE + '/#/page/faq'); await p.waitForSelector('[data-faq]');
const nq = await p.$$eval('[data-faq]', d => d.length); await p.fill('[data-faqq]', 'jackpot'); await p.waitForTimeout(300);
const vis = await p.$$eval('[data-faq]', d => d.filter(x => !x.hidden).length);
ok(nq >= 15 && vis >= 1 && vis < nq, 'Help & FAQ: questions by topic, search filters them', `${nq} → ${vis}`);
await p.fill('[data-faqq]', ''); await p.screenshot({ path: '/tmp/out/p4-faq.png' });
await p.goto(BASE + '/#/menu'); await p.waitForTimeout(800);
ok(await p.$('a[href="#/page/faq"]').then(Boolean), 'menu has Help & FAQ');

// ---- 10. promo codes
const C1 = 'WELCOME' + (Date.now() % 1e6), C2 = 'SPRING' + (Date.now() % 1e6);
const bad = await adm('saveSettings', { section: 'promoCodes', value: [{ code: 'x', on: true, amount: 5 }] });
ok(!!bad.error, 'admin: an invalid code is refused');
await adm('saveSettings', { section: 'promoCodes', value: [{ code: C1, on: true, amount: 5, spins: 3, uses: 1 }, { code: 'OFFCODE', on: false, amount: 9 }] });
const P1 = await reg('promoa'), P2 = await reg('promob');
const b0 = (await play('me', {}, P1.tok)).account;
const r1 = await play('promoRedeem', { code: C1.toLowerCase() }, P1.tok), b1 = r1.account;
ok(r1.amount === 5 && Math.abs(b1.bonus - b0.bonus - 5) < 1e-9 && b1.freeSpins === b0.freeSpins + 3, 'promo code: +€5 Bonus and 3 free spins, code typed in any case', JSON.stringify({ a: r1.amount, s: r1.spins }));
ok(/already used/.test((await play('promoRedeem', { code: C1 }, P1.tok)).error || ''), 'the same player can\'t use it twice');
ok(/used up/.test((await play('promoRedeem', { code: C1 }, P2.tok)).error || ''), 'max uses reached: refused for the next player');
ok(/not valid/.test((await play('promoRedeem', { code: 'OFFCODE' }, P2.tok)).error || '') && /not valid/.test((await play('promoRedeem', { code: 'NOPE99' }, P2.tok)).error || ''), 'a code that is off or unknown is not valid');
const set = await adm('settings', {});
ok(set.promoUses?.[C1] === 1, 'admin sees the uses of each code');
const pw = await page(P2.tok, (await play('me', {}, P2.tok)).account); await pw.goto(BASE + '/#/wallet'); await pw.waitForSelector('[data-promo-code]', { timeout: 15000 }).catch(() => {});
await adm('saveSettings', { section: 'promoCodes', value: [{ code: C1, on: true, amount: 5, spins: 3, uses: 1 }, { code: C2, on: true, amount: 2, spins: 0, uses: 0 }] });
await pw.evaluate(() => { document.querySelector('[data-promo-code]').closest('details').open = true; }); await pw.fill('[data-promo-code] input', C2.toLowerCase()); await pw.click('[data-promo-code] button'); await pw.waitForTimeout(1500);
ok(((await play('me', {}, P2.tok)).account.codes || []).includes(C2), 'Wallet: Promo code card applies a code');
await pw.evaluate(() => document.querySelector('[data-promo-code]').scrollIntoView()); await pw.screenshot({ path: '/tmp/out/p4-promo.png' });
await adm('resetSection', { section: 'promoCodes' });

// ---- 10. invite a friend
ok((await play('pub', {})).refer.on === false, 'invite a friend is off by default');
await adm('saveSettings', { section: 'refer', value: { on: true, inviter: 2, friend: 1, rounds: 3, max: 10 } });
const I = await reg('inviter'), F = await reg('friend', { ref: I.u });
const ib0 = (await play('me', {}, I.tok)).account.bonus, fb0 = (await play('me', {}, F.tok)).account.bonus;
await spin(F.tok); await spin(F.tok);
await spin(F.tok); await spin(F.tok);
const ia = (await play('me', {}, I.tok)).account, fa = (await play('me', {}, F.tok)).account;
ok(Math.abs(ia.bonus - ib0 - 2) < 1e-9 && fa.refDone && ia.notes.some(x => /friend/.test(x.text)), 'after the friend\'s 3 paid rounds: inviter +€2 Bonus, once', JSON.stringify({ ib0, ib: ia.bonus }));
const ri = await play('referInfo', {}, I.tok);
ok(ri.on && ri.joined === 1 && ri.earned === 2 && ri.code === I.u, 'invite page data: 1 friend, €2 earned');
const self = await reg('selfref', { ref: 'selfref' + (Date.now() % 1e6) });
ok(!(await play('me', {}, self.tok)).account.refBy, 'an unknown or own code is ignored at sign-up');
const pi = await page(I.tok, ia); await pi.goto(BASE + '/#/invite'); await pi.waitForSelector('[data-invl]', { timeout: 15000 }).catch(() => {});
const link = await pi.$eval('[data-invl]', e => e.value).catch(() => '');
ok(link.includes('ref=' + I.u), 'Invite page shows the personal link', link); await pi.screenshot({ path: '/tmp/out/p4-invite.png' });
const pj = await page(); await pj.goto(link.replace(/^https?:\/\/[^/]+/, BASE)); await pj.waitForSelector('[data-form]');
ok(await pj.evaluate(() => sessionStorage.getItem('vg-ref')) === I.u && /Create Account/.test(await pj.$eval('.authpage', e => e.innerText + e.innerHTML)), 'the link opens Create Account and keeps the invite');
await adm('resetSection', { section: 'refer' });
ok(!errs.length, 'no page errors', errs.join(' | '));
await br.close(); console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
