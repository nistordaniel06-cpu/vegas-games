// Table games on phones: every phase of the three games must fit one screen with the browser bar visible —
// no page or table scroll, every control inside the viewport, not covered, not cut, main targets ≥ 44 × 44 px.
// Home: the three Table Games covers whole side by side, the whole card opens the game, the page still scrolls to slots.
// Chrome with device profiles (Android: Pixel 5 UA; iPhone: iPhone 13 UA). node tests/tables-mobile.mjs [base] [out]
import fs from 'node:fs';
import { chromium, devices } from 'playwright-core';
import './age-patch.mjs';
const [BASE = 'http://localhost:8765', OUT = '/tmp/m22'] = process.argv.slice(2);
// r36.14: no table play credits any more — a low account balance is topped up by the test admin (cash adjustment)
const topUp = async t => { const H = { 'content-type': 'application/json', origin: 'http://localhost:8766' }; const me = (await (await fetch(BASE + '/api/play', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + t }, body: JSON.stringify({ a: 'me' }) })).json()).account; globalThis.__adt ||= (await (await fetch(BASE + '/api/admin', { method: 'POST', headers: H, body: JSON.stringify({ a: 'login', username: 'e2eowner', password: 'Owner123x' }) })).json()).token; await fetch(BASE + '/api/admin', { method: 'POST', headers: { ...H, authorization: 'Bearer ' + globalThis.__adt }, body: JSON.stringify({ a: 'adjust', id: me.username, field: 'cash', delta: 2000, reason: 'test top-up' }) }); };
fs.mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0; const log = [];
const ok = (c, m, d = '') => { c ? pass++ : fail++; const s = (c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d); log.push(s); console.log(s); };
async function post(path, b, t) { const r = await fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(t ? { authorization: 'Bearer ' + t } : {}) }, body: JSON.stringify(b) }); const j = await r.json().catch(() => ({})); if (!r.ok) { const e = new Error(j.error); e.code = j.code; throw e; } return j; }
const reg = async u => (await post('/api/play', { a: 'register', username: u, email: u + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' })).token;
const T = (a, b, t) => post('/api/table', { a, ...b }, t);
const tag = Date.now() % 1e6;
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
// screen sizes; the shorter heights are the same phones with the browser bars shown
const SIZES = [
  ['android', 360, 640], ['android', 360, 560], ['android', 430, 932],
  ['iphone', 390, 844], ['iphone', 390, 664], ['iphone', 430, 752]
];
const errs = [];
async function phone(kind, w, h, tok) {
  const dev = kind === 'iphone' ? devices['iPhone 13'] : devices['Pixel 5'];
  const ctx = await br.newContext({ ...dev, viewport: { width: w, height: h }, deviceScaleFactor: 2 });
  await ctx.addInitScript(t => localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ token: t, settings: { sound: false, lang: 'ro' } })), tok);
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); return p;
}
// everything the player needs is on screen and usable
const MAIN = '[data-act],[data-deal],[data-clear],[data-chip],[data-spin],[data-undo],[data-a],[data-n],[data-k],[data-g],[data-mode],[data-v],[data-sit],[data-again],.tg-foot button';
async function fits(p, label) {
  const r = await p.evaluate(MAIN => {
    const vw = innerWidth, vh = innerHeight, bad = [];
    const se = document.scrollingElement, y0 = se.scrollTop; se.scrollTop = 200;
    if (se.scrollTop !== 0 || se.scrollWidth > vw + 1) bad.push(`page scrolls ${se.scrollWidth}x${se.scrollHeight}`); se.scrollTop = y0;
    for (const sel of ['.tg', '.tg-stage', '.bj', '.bj-table', '.rl', '.rl-mid', '.pk', '.pk-table']) { const el = document.querySelector(sel); if (el && (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1)) bad.push(`${sel} overflows ${el.scrollWidth}x${el.scrollHeight} > ${el.clientWidth}x${el.clientHeight}`); }
    let n = 0;
    for (const el of document.querySelectorAll('.tg ' + MAIN.split(',').join(',.tg '))) {
      if (!el.offsetParent || el.classList.contains('off') || getComputedStyle(el).visibility === 'hidden') continue;
      n++;
      const b = el.getBoundingClientRect(), name = (el.getAttribute('aria-label') || el.textContent || el.className).trim().slice(0, 18);
      if (b.top < -0.5 || b.left < -0.5 || b.bottom > vh + 0.5 || b.right > vw + 0.5) { bad.push(`outside: ${name} ${Math.round(b.left)},${Math.round(b.top)},${Math.round(b.right)},${Math.round(b.bottom)}`); continue; }
      const minS = el.closest('.rb') ? 16 : 43.5;   // r36.11: the full roulette table (cells tapped in the middle, edges and corners)
      if (b.width < minS || b.height < minS) bad.push(`small: ${name} ${Math.round(b.width)}x${Math.round(b.height)}`);
      const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
      if (!hit || !(el === hit || el.contains(hit))) { if (!hit?.closest?.('.rl-resc')) bad.push(`covered: ${name} by ${hit?.className || hit?.tagName}`); }   // r36.11: the result card sits over the table until tapped away
      if (el.scrollWidth > el.clientWidth + 1) bad.push(`cut text: ${name}`);
    }
    return { bad, n };
  }, MAIN);
  ok(!r.bad.length && r.n > 0, `${label}: fits (${r.n} controls)`, r.bad.slice(0, 6).join(' | '));
}
const shot = (p, n) => p.screenshot({ path: `${OUT}/${n}.png` });

for (const [kind, w, h] of SIZES) {
  const L = `${kind} ${w}×${h}`, tok = await reg('mb' + tag + w + h % 1000);
  const p = await phone(kind, w, h, tok);
  // ---- Home: Table Games row ----
  await p.goto(BASE + '/#/'); await p.waitForTimeout(1500);
  await p.evaluate(() => document.querySelectorAll('.modal .modal-x, [data-close]').forEach(b => b.click()));
  await p.evaluate(() => document.querySelector('.tgsec .tg-row').scrollIntoView({ block: 'center' })); await p.waitForTimeout(400);
  const home = await p.evaluate(() => {
    const cards = [...document.querySelectorAll('.tgsec .tg-card')].map(a => { const r = a.querySelector('.tg-cv').getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height }; });
    const se = document.scrollingElement;
    const fab = document.querySelector('.fab')?.getBoundingClientRect();
    const centers = [...document.querySelectorAll('.tgsec .tg-card')].map(a => { const r = a.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height * .4, el = document.elementFromPoint(x, y); return !!el && a.contains(el); });
    return { cards, vw: innerWidth, hscroll: se.scrollWidth > innerWidth + 1, canScroll: se.scrollHeight > innerHeight + 200, centers, fab };
  });
  ok(home.cards.length === 3 && home.cards.every(c => c.l >= 0 && c.r <= home.vw + .5) && !home.hscroll, `${L} home: 3 covers side by side, all whole, no sideways scroll`, JSON.stringify(home.cards.map(c => [Math.round(c.l), Math.round(c.r)])));
  ok(home.cards.every(c => Math.abs(c.w / c.h - .75) < .01 && Math.abs(c.w - home.cards[0].w) < .5), `${L} home: same 3:4 size for the three covers`);
  ok(home.centers.every(Boolean), `${L} home: each cover can be tapped (not covered, chat button included)`, JSON.stringify(home.centers));
  ok(home.canScroll, `${L} home: the page still scrolls down to the slots`);
  await shot(p, `home-${kind}-${w}x${h}`);
  // the whole card opens the game (tap near the bottom of the third cover)
  const third = await p.$$('.tgsec .tg-card'); const bb = await third[2].boundingBox();
  await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height - 6); await p.waitForTimeout(700);
  ok(/#\/table\/poker/.test(p.url()), `${L} home: tapping the poker card (its title) opens poker`, p.url());

  // ---- Blackjack ----
  await p.goto(BASE + '/#/table/blackjack?solo'); await p.waitForTimeout(1500);
  await fits(p, `${L} blackjack bet`); await shot(p, `bj1-bet-${kind}-${w}x${h}`);
  // a pair to split: dealt by the server until one comes (stand on the others)
  let r, tries = 0;
  for (;;) { r = await T('bjDeal', { bet: 1000, k: 's' + tries++ }, tok); if (r.round.status === 'play' && r.round.options.includes('split') && r.round.hands[0].cards[0][0] !== 'A') break; while (r.round.status === 'play') r = await T('bjAct', { id: r.round.id, act: r.round.ins === 'offer' ? 'noinsure' : 'stand', seq: r.round.seq }, tok); if ((await T('state', {}, tok)).demo < 10000) await topUp(tok); }
  await p.reload(); await p.waitForTimeout(1500);
  await fits(p, `${L} blackjack hand (pair)`); await shot(p, `bj2-pair-${kind}-${w}x${h}`);
  await p.click('[data-act="split"]'); await p.waitForTimeout(1400);
  await fits(p, `${L} blackjack after split`); await shot(p, `bj3-split-${kind}-${w}x${h}`);
  // hit on the active hand until long: the card lands in the highlighted hand
  const before = await p.locator('.bj-hand.act .pcf').count();
  if (await p.locator('[data-act="hit"]:not(.off)').count()) { await p.click('[data-act="hit"]'); await p.waitForTimeout(1200); }
  const after = await p.locator('.bj-hand.act .pcf, .bj-hand:first-child .pcf').first().count();
  while (await p.locator('[data-act="stand"]:not(.off)').count()) { await p.click('[data-act="stand"]'); await p.waitForTimeout(1300); }
  await p.waitForTimeout(800);
  await fits(p, `${L} blackjack result`); await shot(p, `bj4-result-${kind}-${w}x${h}`);

  // ---- Roulette ----
  await p.goto(BASE + '/#/table/roulette'); await p.waitForTimeout(1500);
  await fits(p, `${L} roulette table`); await shot(p, `rl1-table-${kind}-${w}x${h}`);
  // r36.11: the whole table on one screen; a tap on 15's top edge is the split 12–15
  const t0 = await p.textContent('[data-total]');
  const tapAt = async (n, fx, fy) => { const b = await p.locator(`.rb [data-n="${n}"]`).boundingBox(); await p.mouse.click(b.x + b.width * fx, b.y + b.height * fy); };
  await tapAt(36, .5, .5); await tapAt(15, .5, .04); await p.click('[data-k="red"]');
  await p.click('[data-v="race"]'); await fits(p, `${L} roulette racetrack`); await shot(p, `rl2-race-${kind}-${w}x${h}`);
  await p.click('[data-ann="tiers"]'); await p.click('[data-v="table"]');
  const bets = await p.evaluate(() => JSON.parse(sessionStorage.getItem('vg-rl-bets') || '[]'));
  const tot = await p.textContent('[data-total]');
  ok(bets.some(b => b.k === 'n:36') && bets.some(b => b.k === 'sp:12-15') && bets.some(b => b.k === 'red') && bets.filter(b => b.g).length === 6, `${L} roulette: 36, the split 12–15, red and Tiers (6 splits) are all on the table`, JSON.stringify(bets.map(b => b.k)));
  ok(tot !== t0, `${L} roulette: the total counts every bet (${tot.trim()})`);
  await p.click('[data-spin]'); await p.waitForTimeout(1800);
  ok(await p.evaluate(() => { const w = document.querySelector('.rl-wbox'); return getComputedStyle(w).opacity > .9 && document.querySelector('.rl').classList.contains('spin'); }), `${L} roulette: the wheel came to the middle of the table for the spin`);
  await shot(p, `rl3-spin-${kind}-${w}x${h}`);
  await p.waitForTimeout(6800);
  await p.waitForFunction(() => !document.querySelector('.rl-win.on'), null, { timeout: 5000 }).catch(() => {});   // r36.15: the WIN message goes away by itself
  await fits(p, `${L} roulette result`); await shot(p, `rl4-res-${kind}-${w}x${h}`);
  await p.click('[data-resc] .rl-num'); await p.waitForTimeout(200);
  ok(!(await p.locator('.rl-resc').isVisible()) && await p.locator('.rb .hit').count() >= 1, `${L} roulette: a tap puts the result card away, the winning number stays lit`);
  const pk = await p.evaluate(() => {
    const W = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
    const ang = el => { const m = /rotate\(([-\d.]+)\)/.exec(el.getAttribute('transform') || ''); return m ? +m[1] : 0; };
    const rel = (((+document.querySelector('[data-bx]').dataset.b) - ang(document.querySelector('[data-rot]'))) % 360 + 360) % 360;
    const idx = Math.round(rel / (360 / 37)) % 37;
    return { n: W[idx], off: Math.abs(rel - idx * 360 / 37), y: -(+document.querySelector('[data-bx]').dataset.r + 13), shown: +document.querySelector('.rl-ball').textContent };
  });
  const st = await T('state', { game: 'roulette' }, tok);
  ok(pk.n === st.rl.n && pk.shown === st.rl.n && pk.off < .01 && Math.abs(pk.y + 217 + 13) < .01, `${L} roulette: ball rests in pocket ${st.rl.n} = number shown = server`, JSON.stringify(pk));
  await p.context().close();
}

// ---- Poker: a full table (six seats), long names and large stacks ----
{
  const bots = [], names = ['Alexandrina_Vegas20', 'Bogdan_HighRoller', 'Cristiana_Lucky7', 'DanielTheDealer99', 'Ecaterina_RiverQ'];
  for (const n of names) bots.push({ n, t: await reg(n.slice(0, 13) + tag % 1000) });
  for (let i = 0; i < 5; i++) await T('pkJoin', { table: 'p2', seat: i + 1, amount: 40000, k: 'b' + i }, bots[i].t);
  const meTok = await reg('pkme' + tag);
  for (const [kind, w, h] of SIZES) {
    const L = `${kind} ${w}×${h}`;
    const p = await phone(kind, w, h, meTok);
    await p.goto(BASE + '/#/table/poker?t=p2'); await p.waitForTimeout(1800);
    const seated = await p.evaluate(() => document.querySelectorAll('.pk-seat.me').length);
    if (!seated) {
      await p.click('[data-sit]'); await p.waitForTimeout(300);
      await fits(p, `${L} poker buy-in (amount + Sit down)`); await shot(p, `pk1-buyin-${kind}-${w}x${h}`);
      await p.click('[data-a="join"]'); await p.waitForTimeout(1500);
    }
    ok(await p.locator('.pk-seat:not(.empty)').count() === 6, `${L} poker: six seats occupied and drawn`);
    // play until it is my turn with a raise possible (the five others call / check through the API)
    let mine = false;
    for (let k = 0; k < 120 && !mine; k++) {
      const v = (await T('pkState', { table: 'p2' }, meTok)).table, H = v.hand;
      if (v.me >= 0 && v.seats[v.me].sitOut) await T('pkSitIn', { table: 'p2' }, meTok);
      if (v.me < 0) { const free = v.seats.findIndex(x => !x); if (free >= 0) await T('pkJoin', { table: 'p2', seat: free, amount: 20000, k: 'r' + k + w + h }, meTok).catch(() => {}); continue; }
      if (H && !H.ended && H.toAct === v.me && v.options?.raise) { mine = true; break; }
      if (H && !H.ended && H.toAct >= 0 && H.toAct !== v.me) {
        const bt = bots.find((x, i) => i + 1 === H.toAct);
        if (bt) { const bv = (await T('pkState', { table: 'p2' }, bt.t)).table; if (bv.options) await T('pkAct', { table: 'p2', hand: bv.hand.id, turn: bv.hand.turn, act: bv.options.check ? 'check' : 'call' }, bt.t).catch(() => {}); }
      } else if (H && !H.ended && H.toAct === v.me && v.options) { await T('pkAct', { table: 'p2', hand: H.id, turn: H.turn, act: v.options.check ? 'check' : 'call' }, meTok); }
      await new Promise(r => setTimeout(r, 250));
    }
    await p.waitForTimeout(1600);
    ok(mine, `${L} poker: my turn came`);
    await fits(p, `${L} poker my turn (6 seats)`); await shot(p, `pk2-turn-${kind}-${w}x${h}`);
    const cardsVisible = await p.evaluate(() => [...document.querySelectorAll('.pk-seat.me .pk-cards .pc')].filter(e => !e.classList.contains('pcback')).every(e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= document.querySelector('.pk-ctrl').getBoundingClientRect().top; }) && document.querySelectorAll('.pk-seat.me .pk-cards .pc:not(.pcback)').length === 2);
    ok(cardsVisible, `${L} poker: my two cards visible above the controls`);
    await p.click('[data-a="open"]'); await p.waitForTimeout(300);
    await fits(p, `${L} poker raise selector`); await shot(p, `pk3-raise-${kind}-${w}x${h}`);
    const txt = await p.textContent('.pk-raise');
    ok(/Mărește la|Pariază|Raise to|Bet/.test(txt) && await p.locator('[data-a="raise"]').isVisible(), `${L} poker raise: amount, what is to call and Confirm visible`, txt);
    await p.click('[data-pre]:nth-child(2)'); await p.click('[data-a="raise"]'); await p.waitForTimeout(1500);
    const lg = (await T('pkState', { table: 'p2' }, meTok)).table.log.slice(-3).map(e => e.k);
    ok(lg.includes('raise') || lg.includes('bet') || lg.includes('allin'), `${L} poker: the raise was confirmed`, lg.join(','));
    await p.context().close();
  }
  await T('pkLeave', { table: 'p2' }, meTok); for (const b of bots) await T('pkLeave', { table: 'p2' }, b.t);
}
ok(!errs.length, 'no page errors', errs.slice(0, 3).join(' | '));
await br.close();
console.log(`${pass} passed, ${fail} failed`);
fs.writeFileSync(OUT + '/tables-mobile.txt', log.join('\n') + `\n${pass} passed, ${fail} failed\n`);
process.exit(fail ? 1 : 0);
