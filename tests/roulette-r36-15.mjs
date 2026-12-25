// r36.15 roulette: the tilted wheel and the raised turret look the same in WebKit (the iPhone's engine) and Chrome
// (Android), drawn with 2D transforms only; WIN on the screen after a winning spin; the whole bet cleared in one tap
// (✕ next to Undo, or a long press on Undo); the new roulette sounds play without errors.
// Playwright WebKit (iPhone 13 profile) and Chrome (Pixel 7) on the dev server. Sound not listened to.
import { webkit, chromium, devices } from 'playwright-core'; import './age-patch.mjs'; import fs from 'node:fs';
const BASE = process.argv[2] || 'http://localhost:8765', OUT = process.argv[3] || '/tmp/r3615'; fs.mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const post = async b => (await (await fetch(BASE + '/api/play', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) })).json());
const u = 'r' + Date.now() % 1e6; const tok = (await post({ a: 'register', username: u, email: u + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' })).token;
const errs = [], geo = {};
for (const [nm, bt, dev] of [['webkit', webkit, devices['iPhone 13']], ['chrome', chromium, devices['Pixel 7']]]) {
  const br = await bt.launch(nm === 'chrome' ? { executablePath: '/usr/bin/google-chrome' } : {});
  const { defaultBrowserType, ...d } = dev;
  const ctx = await br.newContext({ ...d, reducedMotion: 'no-preference' });
  await ctx.addInitScript(t => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ token: t, settings: { sound: true, lang: 'en' }, tut: 1 })); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); }, tok);
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(nm + ': ' + e.message));
  await p.goto(BASE + '/#/table/roulette'); await p.waitForSelector('.rb'); await p.waitForTimeout(1200);
  // clear all: ✕ and long press on Undo
  await p.evaluate(() => { document.querySelector("[data-again]")?.click(); const c = document.querySelector("[data-clear]"); if (c && !c.disabled) c.click(); });
  for (const n of [20, 23, 26]) await p.click(`.rb [data-n="${n}"]`);
  const nch = await p.locator('.rb-chips .bchip').count(), cls = await p.evaluate(() => document.querySelector('.rl').className);
  ok(nch === 3, `${nm}: three chips on the table`, `${nch} ${cls}`);
  await p.click('[data-clear]'); await p.waitForTimeout(200);
  ok(await p.locator('.rb-chips .bchip').count() === 0 && (await p.textContent('[data-total]')).includes('0.00'), `${nm}: ✕ clears the whole bet in one tap`);
  for (const n of [20, 23]) await p.click(`.rb [data-n="${n}"]`);
  const ub = await p.locator('[data-undo]').boundingBox(); await p.mouse.move(ub.x + ub.width / 2, ub.y + ub.height / 2); await p.mouse.down(); await p.waitForTimeout(900); await p.mouse.up(); await p.waitForTimeout(200);
  ok(await p.locator('.rb-chips .bchip').count() === 0, `${nm}: a long press on Undo clears everything too`);
  await p.click('.rb [data-n="17"]'); await p.click('[data-undo]'); await p.waitForTimeout(150);
  ok(await p.locator('.rb-chips .bchip').count() === 0, `${nm}: a short tap on Undo still takes one chip back`);
  // the wheel: tilted plane, raised turret, round ball — measured on screen during a spin
  await p.click('.rb [data-k="red"]'); await p.click('[data-spin]'); await p.waitForTimeout(1600);
  const g = await p.evaluate(() => {
    const r = e => e.getBoundingClientRect(), pl = r(document.querySelector('.rl-plane .rl-svg')), w = r(document.querySelector('.rl-wheel'));
    const dome = [...document.querySelectorAll('.rl-tur .t-dome')].at(-1), sh = document.querySelector('.rl-tur .t-shadow'), b = r(document.querySelector('.rl-ballx'));
    return { ratio: pl.height / pl.width, lift: (r(sh).top + r(sh).height / 2) - (r(dome).top + r(dome).height / 2), wheelW: w.width, ball: b.width / b.height };
  });
  geo[nm] = g;
  ok(g.ratio > .6 && g.ratio < .72 && g.lift > g.wheelW * .02 && Math.abs(g.ball - 1) < .05, `${nm}: wheel tilted (height/width ${g.ratio.toFixed(2)}), turret raised ${g.lift.toFixed(1)} px, round ball`, JSON.stringify(g));
  await p.screenshot({ path: `${OUT}/${nm}-spin.png` });
  await p.waitForSelector('.rl2.res', { timeout: 15000 });
  await ctx.close(); await br.close();
}
ok(Math.abs(geo.webkit.ratio - geo.chrome.ratio) < .02 && Math.abs(geo.webkit.lift / geo.webkit.wheelW - geo.chrome.lift / geo.chrome.wheelW) < .01, 'iPhone engine (WebKit) and Android (Chrome) draw the wheel the same way', JSON.stringify(geo));
// WIN on the screen (reduced motion makes each spin instant; bet red until a spin wins)
{
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  const { defaultBrowserType, ...d } = devices['Pixel 7'];
  const ctx = await br.newContext({ ...d, reducedMotion: 'reduce' });
  await ctx.addInitScript(t => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ token: t, settings: { sound: true, lang: 'en' }, tut: 1 })); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); sessionStorage.removeItem('vg-rl-bets'); }, tok);
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push('win: ' + e.message));
  await p.goto(BASE + '/#/table/roulette'); await p.waitForSelector('.rb'); await p.waitForTimeout(800);
  let won = false, lost = 0;
  for (let i = 0; i < 14 && !won; i++) {
    await p.evaluate(() => document.querySelector('[data-again]')?.click());
    if (!await p.locator('.rb-chips .bchip').count()) await p.click('.rb [data-k="red"]');
    await p.click('[data-spin]'); await p.waitForSelector('.rl2.res', { timeout: 10000 }); await p.waitForTimeout(250);
    const back = await p.evaluate(() => document.querySelector('.rl-sum b')?.textContent || '');
    if (await p.locator('.rl-win.on').count()) { won = true; await p.screenshot({ path: OUT + '/win.png' }); ok((await p.textContent('.rl-win .rw-t')) === 'WIN' && (await p.textContent('.rl-win .rw-a')).startsWith('+€'), 'a winning spin shows WIN and the amount on the screen', back); }
    else if (!back.includes('0.00')) { ok(false, 'a win without the WIN message', back); won = true; } else lost++;
  }
  ok(won, 'found a winning spin to check WIN', `lost ${lost}`);
  await p.click('.rl-win'); await p.waitForTimeout(400);
  ok(await p.locator('.rl-win.on').count() === 0, 'a tap puts the WIN message away');
  await ctx.close(); await br.close();
}
ok(!errs.length, 'no page errors (sound on)', errs.join(' | '));
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
