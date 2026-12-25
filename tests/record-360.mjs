// Screen recording at 360 × 640 (Chrome, Android Pixel 5 profile) of the four checks:
// Home → Table Games (three covers, no sideways swipe) → on to the slots; Blackjack bet + Split + result;
// Roulette 36 + red + Spin; Poker: sit down, six seats, Raise + Confirm. No scrolling inside the games.
// Taps are shown with a small ring. node tests/record-360.mjs [base] [out.webm-dir]
import fs from 'node:fs';
import { chromium, devices } from 'playwright-core';
import './age-patch.mjs';
const [BASE = 'http://localhost:8765', OUT = '/tmp/rec'] = process.argv.slice(2);
fs.mkdirSync(OUT, { recursive: true });
async function post(path, b, t) { const r = await fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(t ? { authorization: 'Bearer ' + t } : {}) }, body: JSON.stringify(b) }); const j = await r.json().catch(() => ({})); if (!r.ok) { const e = new Error(j.error); e.code = j.code; throw e; } return j; }
const reg = async (u, extra = {}) => { const t = (await post('/api/play', { a: 'register', username: u, email: u + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' })).token; await post('/api/play', { a: 'profile', lang: 'ro', ...extra }, t); return t; };
const T = (a, b, t) => post('/api/table', { a, ...b }, t);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const tag = Date.now() % 1e5;
const me = await reg('Dani' + tag, { avatar: 3, portrait: true });
// five other players at the table (separate sessions through the API)
const botNames = ['Ana', 'Dan', 'Mara', 'Radu', 'Ioana'], bots = [];
for (let i = 0; i < 5; i++) bots.push(await reg(botNames[i] + tag, { avatar: i, portrait: true }));
for (let i = 0; i < 5; i++) await T('pkJoin', { table: 'p1', seat: i + 1, amount: 10000, k: 'rb' + i }, bots[i]);

const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const ctx = await br.newContext({ ...devices['Pixel 5'], viewport: { width: 360, height: 640 }, deviceScaleFactor: 2, recordVideo: { dir: OUT, size: { width: 360, height: 640 } } });
await ctx.addInitScript(t => {
  localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ token: t, settings: { sound: false, lang: 'ro' } }));
  addEventListener('pointerdown', e => { const d = document.createElement('div'); d.style.cssText = `position:fixed;left:${e.clientX - 16}px;top:${e.clientY - 16}px;width:32px;height:32px;border-radius:50%;border:3px solid #7fd3ff;background:#7fd3ff44;z-index:2147483647;pointer-events:none;transition:opacity .5s,transform .5s`; document.documentElement.append(d); setTimeout(() => { d.style.opacity = '0'; d.style.transform = 'scale(1.6)'; }, 250); setTimeout(() => d.remove(), 800); }, true);
}, me);
const p = await ctx.newPage();
const tap = async sel => { const el = p.locator(sel).first(); await el.scrollIntoViewIfNeeded(); const b = await el.boundingBox(); await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2); };

// 1) Home: down to Table Games, all three covers, then on to the slots
await p.goto(BASE + '/#/');
// the daily bonus window opens by itself on a first visit: close it with its X
try { await p.waitForSelector('[role=dialog] [data-close], [role=dialog] .x', { timeout: 4000 }); await p.waitForTimeout(700); await tap('[role=dialog] [data-close], [role=dialog] .x'); } catch {}
await p.waitForTimeout(900);
const target = await p.evaluate(() => document.querySelector('.tgsec').getBoundingClientRect().top + scrollY - 150);
for (let y = 0; y < target; y += 90) { await p.mouse.wheel(0, 90); await p.waitForTimeout(60); }
await p.waitForTimeout(3000);
for (let k = 0; k < 8; k++) { await p.mouse.wheel(0, 110); await p.waitForTimeout(80); }
await p.waitForTimeout(1500);
for (let k = 0; k < 8; k++) { await p.mouse.wheel(0, -110); await p.waitForTimeout(60); }
await p.waitForTimeout(800);

// 2) Blackjack: tap the cover, set the stake, deal until a pair comes, Split, play both hands, result
await tap('.tgsec .tg-card:nth-child(1)'); await p.waitForTimeout(1800);
await tap('[data-clear]'); await p.waitForTimeout(400); await tap('[data-chip="500"]'); await p.waitForTimeout(400); await tap('[data-chip="500"]'); await p.waitForTimeout(700);
for (let round = 0; round < 40; round++) {
  await tap('[data-deal]'); await p.waitForTimeout(2300);
  if (await p.locator('[data-act="split"]:not(.off)').count()) break;
  while (await p.locator('[data-act="stand"]:not(.off)').count()) { await tap('[data-act="stand"]'); await p.waitForTimeout(1500); }
  await p.waitForTimeout(900);
}
await p.waitForTimeout(800);
await tap('[data-act="split"]'); await p.waitForTimeout(1800);
for (let k = 0; k < 8 && await p.locator('[data-act="stand"]:not(.off)').count(); k++) {
  const tot = await p.evaluate(() => +(document.querySelector('.bj-hand.act .bj-tot')?.textContent.split('/').pop() || 21));
  if (tot <= 11 && await p.locator('[data-act="hit"]:not(.off)').count()) await tap('[data-act="hit"]'); else await tap('[data-act="stand"]');
  await p.waitForTimeout(1600);
}
await p.waitForTimeout(3000);

// 3) Roulette: Numbers → 25–36 → 36, Outside → red, Spin, result
await tap('[data-back]'); await p.waitForTimeout(900);
await tap('.tgsec .tg-card:nth-child(2)'); await p.waitForTimeout(1800);
if (await p.locator('[data-again]:visible').count()) { await tap('[data-again]'); await p.waitForTimeout(400); }
while (await p.locator('[data-undo]:not([disabled])').count()) { await tap('[data-undo]'); await p.waitForTimeout(150); }
await tap('[data-chip="100"]'); await p.waitForTimeout(400);
await tap('[data-v="num"]'); await p.waitForTimeout(700); await tap('[data-g="2"]'); await p.waitForTimeout(700); await tap('[data-n="36"]'); await p.waitForTimeout(900);
await tap('[data-chip="500"]'); await p.waitForTimeout(400);
await tap('[data-v="out"]'); await p.waitForTimeout(700); await tap('[data-k="red"]'); await p.waitForTimeout(1200);
await tap('[data-spin]'); await p.waitForTimeout(8000);

// 4) Poker: open the table, sit down, six seats, Raise + Confirm on my turn
await tap('[data-back]'); await p.waitForTimeout(900);
await p.evaluate(() => { location.hash = '#/table/poker?t=p1'; }); await p.waitForTimeout(2000);
await tap('[data-sit]'); await p.waitForTimeout(1200);
await tap('[data-a="join"]'); await p.waitForTimeout(1500);
let raised = false;
for (let k = 0; k < 160 && !raised; k++) {
  const v = (await T('pkState', { table: 'p1' }, me)).table, H = v.hand;
  if (H && !H.ended && H.toAct === v.me && v.options?.raise) {
    await p.waitForTimeout(1400);
    await tap('[data-a="open"]'); await p.waitForTimeout(1500);
    await tap('[data-pre]:nth-child(2)'); await p.waitForTimeout(1300);
    await tap('[data-a="raise"]'); raised = true; break;
  }
  if (H && !H.ended && H.toAct >= 0 && H.toAct !== v.me) {
    const bt = bots[H.toAct - 1];
    if (bt) { const bv = (await T('pkState', { table: 'p1' }, bt)).table; if (bv.options) { await sleep(700); await T('pkAct', { table: 'p1', hand: bv.hand.id, turn: bv.hand.turn, act: bv.options.check ? 'check' : 'call' }, bt).catch(() => {}); } }
  } else if (H && !H.ended && H.toAct === v.me && v.options) { await sleep(800); await tap(v.options.check ? '[data-a="check"]' : '[data-a="call"]'); }
  await sleep(300);
}
// the others answer the raise
for (let k = 0; k < 30; k++) {
  const v = (await T('pkState', { table: 'p1' }, me)).table, H = v.hand;
  if (!H || H.ended || H.toAct === v.me) break;
  const bt = bots[H.toAct - 1]; if (bt) { const bv = (await T('pkState', { table: 'p1' }, bt)).table; if (bv.options) { await sleep(700); await T('pkAct', { table: 'p1', hand: bv.hand.id, turn: bv.hand.turn, act: bv.options.check ? 'check' : 'call' }, bt).catch(() => {}); } }
  await sleep(300);
}
await p.waitForTimeout(3500);
const video = p.video();
await ctx.close();
const path = await video.path();
console.log('raised', raised, 'video', path);
await T('pkLeave', { table: 'p1' }, me); for (const b of bots) await T('pkLeave', { table: 'p1' }, b);
await br.close();
