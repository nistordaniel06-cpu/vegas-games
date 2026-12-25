// Table games in the browser (Chrome with iPhone device profiles): the three demonstrations with screenshots,
// animation end frames, Back during animations, and three independent poker sessions.
// node tests/tables-ui.mjs [base] [out]
import fs from 'node:fs';
import { chromium, devices } from 'playwright-core';
import './age-patch.mjs';
const [BASE = 'http://localhost:8765', OUT = '/tmp/tables'] = process.argv.slice(2);
// r36.14: no table play credits any more — a low account balance is topped up by the test admin (cash adjustment)
const topUp = async t => { const H = { 'content-type': 'application/json', origin: 'http://localhost:8766' }; const me = (await (await fetch(BASE + '/api/play', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + t }, body: JSON.stringify({ a: 'me' }) })).json()).account; globalThis.__adt ||= (await (await fetch(BASE + '/api/admin', { method: 'POST', headers: H, body: JSON.stringify({ a: 'login', username: 'e2eowner', password: 'Owner123x' }) })).json()).token; await fetch(BASE + '/api/admin', { method: 'POST', headers: { ...H, authorization: 'Bearer ' + globalThis.__adt }, body: JSON.stringify({ a: 'adjust', id: me.username, field: 'cash', delta: 2000, reason: 'test top-up' }) }); };
fs.mkdirSync(OUT, { recursive: true });
const log = []; let pass = 0, fail = 0;
const say = s => { log.push(s); console.log(s); };
const ok = (c, m, d = '') => { c ? pass++ : fail++; say((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const E = c => (c / 100).toFixed(2) + ' €';
async function post(path, b, t) { const r = await fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(t ? { authorization: 'Bearer ' + t } : {}) }, body: JSON.stringify(b) }); const j = await r.json().catch(() => ({})); if (!r.ok) { const e = new Error(j.error); e.code = j.code; throw e; } return j; }
const reg = async u => (await post('/api/play', { a: 'register', username: u, email: u + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' })).token;
const T = (a, b, t) => post('/api/table', { a, ...b }, t);
const tag = Date.now() % 1e6;
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const errs = [];
async function phone(tok, w = 390, lang = 'ro') {
  const ctx = await br.newContext({ ...devices['iPhone 13'], viewport: { width: w, height: 844 } });
  await ctx.addInitScript(([t, l]) => localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ token: t, settings: { sound: false, lang: l } })), [tok, lang]);
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  return p;
}
const shot = (p, n) => p.screenshot({ path: `${OUT}/${n}.png` });
const bal = async t => (await T('state', {}, t)).demo;

// ================= Blackjack =================
say('=== BLACKJACK (Chrome, iPhone 13 profile, 390 px) ===');
{
  const tok = await reg('ubj' + tag); await post('/api/play', { a: 'profile', lang: 'ro' }, tok);
  const p = await phone(tok);
  // natural at €10: deal until the server deals a natural, then show it
  let r, tries = 0, b0;
  for (;;) { b0 = await bal(tok); r = await T('bjDeal', { bet: 1000, k: 'n' + tries++ }, tok); if (r.round.status === 'done' && r.round.hands[0].result === 'blackjack') break; while (r.round.status === 'play') r = await T('bjAct', { id: r.round.id, act: r.round.ins === 'offer' ? 'noinsure' : 'stand', seq: r.round.seq }, tok); if (await bal(tok) < 10000) await topUp(tok); }
  await p.goto(BASE + '/#/table/blackjack?solo'); await p.waitForTimeout(1800); await shot(p, 'bj1-natural');
  const shown = await p.textContent('[data-info]');
  say(`Natural: balance before ${E(b0)} · stake ${E(1000)} · returned ${E(r.round.back)} · balance after ${E(r.demo)} · screen: "${shown.trim()}"`);
  ok(r.round.back === 2500 && /\+\s?15/.test(shown.replace(/\s/g, ' ')), 'natural at 10 € shows +15 € (25 € returned)', shown);
  // split: deal until a pair, then split on screen
  tries = 0;
  for (;;) { b0 = await bal(tok); r = await T('bjDeal', { bet: 1000, k: 's' + tries++ }, tok); if (r.round.status === 'play' && r.round.options.includes('split')) break; while (r.round.status === 'play') r = await T('bjAct', { id: r.round.id, act: r.round.ins === 'offer' ? 'noinsure' : 'stand', seq: r.round.seq }, tok); if (await bal(tok) < 10000) await topUp(tok); }
  await p.reload(); await p.waitForTimeout(1800); await shot(p, 'bj2-pair');
  await p.click('[data-act="split"]'); await p.waitForTimeout(1600); await shot(p, 'bj3-split-active');
  const aces = r.round.hands[0].cards[0][0] === 'A';   // split aces: one card each, the hand ends at once
  ok(await p.locator('.bj-hand').count() === 2 && (aces || await p.locator('.bj-hand.act').count() === 1), 'after Split: two hands on screen, the active one highlighted' + (aces ? ' (aces: one card each, settled)' : ''));
  while (await p.locator('[data-act="stand"]').count()) { await p.click('[data-act="stand"]'); await p.waitForTimeout(1500); }
  await p.waitForTimeout(800); await shot(p, 'bj4-split-done');
  const s = (await T('state', {}, tok)).bj;
  say(`Split: pair ${s.hands.map(h => h.cards[0]).join(' ')} · hands ${s.hands.map(h => `${h.cards.join(' ')}=${h.total} ${h.result}`).join(' | ')} · dealer ${s.dealer.join(' ')}=${s.dealerTotal}`);
  say(`  balance before ${E(b0)} · stake ${E(s.staked)} · returned ${E(s.back)} · balance after ${E(await bal(tok))}`);
  ok(await bal(tok) === b0 - s.staked + s.back, 'split settled in the balance');
  // refresh during a hand: same cards, same stake, same decision
  for (;;) { r = await T('bjDeal', { bet: 1000, k: 'f' + Math.random() }, tok); if (r.round.status === 'play' && r.round.ins !== 'offer') break; while (r.round.status === 'play') r = await T('bjAct', { id: r.round.id, act: r.round.ins === 'offer' ? 'noinsure' : 'stand', seq: r.round.seq }, tok); }
  await p.reload(); await p.waitForTimeout(1500);
  const before = await p.locator('.bj-hands .pc').allTextContents();
  await shot(p, 'bj5-before-refresh');
  await p.reload(); await p.waitForTimeout(1800);
  const after = await p.locator('.bj-hands .pc').allTextContents(), opts = await p.locator('[data-act]').allTextContents();
  await shot(p, 'bj6-after-refresh');
  ok(JSON.stringify(before) === JSON.stringify(after) && opts.length >= 2 && await p.locator('.bj-dealer .pcf:not(.up)').count() === 1, 'refresh: same cards, decision buttons back, dealer card still face down', JSON.stringify({ before, after, opts }));
  say(`Refresh: hand ${r.round.id} · cards ${r.round.hands[0].cards.join(' ')} · stake ${E(r.round.bet)} · decisions after refresh: ${opts.join(' / ')}`);
  // Back during the deal animation, then return: the hand is there, settled or waiting as on the server
  await p.click('[data-act="stand"]'); await p.waitForTimeout(1500);
  await p.click('[data-deal]'); await p.waitForTimeout(120); await p.click('[data-back]'); await p.waitForTimeout(600);
  await p.goto(BASE + '/#/table/blackjack?solo'); await p.waitForTimeout(1600);
  const sv = (await T('state', {}, tok)).bj, onScreen = await p.locator('.bj-hands .pcf').count();
  ok(onScreen === sv.hands.reduce((a, h) => a + h.cards.length, 0), 'Back during the deal animation: on return the table shows the server’s hand', `${onScreen}`);
  // the last frame of the deal and flip: every card at rest (no transform left)
  const moving = await p.evaluate(() => [...document.querySelectorAll('.bj .pcf')].filter(e => e.getAnimations().length || getComputedStyle(e).opacity !== '1').length);
  ok(moving === 0, 'no card left mid-animation or half transparent');
  await p.context().close();
}

// ================= Roulette =================
say('\n=== ROULETTE (Chrome, iPhone 13 profile, 360 px and 390 px) ===');
{
  const tok = await reg('url' + tag); await post('/api/play', { a: 'profile', lang: 'ro' }, tok);
  let r, b0, n = 0;
  for (;;) { b0 = await bal(tok); r = await T('rlSpin', { bets: [{ k: 'red', c: 500 }, { k: 'n:17', c: 100 }], k: 'x' + n++ }, tok); if (r.round.n === 17) break; if (await bal(tok) < 10000) await topUp(tok); }
  say(`Example 17 (spin ${n}): balance before ${E(b0)} · stake red 5 € + 17 1 € = ${E(r.round.staked)} · ball 17 · returned ${E(r.round.back)} · net ${E(r.round.back - r.round.staked)} · balance after ${E(r.demo)}`);
  const p = await phone(tok, 390);
  await p.goto(BASE + '/#/table/roulette'); await p.waitForTimeout(1800); await shot(p, 'rl1-17-outside');
  await p.click('[data-v="race"]'); await p.waitForTimeout(400); await shot(p, 'rl2-17-racetrack'); await p.click('[data-v="table"]');   // r36.11: Table / Racetrack
  const resTxt = await p.textContent('[data-resc]');
  ok(/17/.test(resTxt) && /36/.test(resTxt) && /30/.test(resTxt), 'screen shows 17, 36 € returned, net +30 €', resTxt);
  // the ball rests in pocket 17 (computed from the drawn wheel, not from text)
  const pocketNum = () => p.evaluate(() => {
    const W = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
    const ang = el => { const m = /rotate\(([-\d.]+)\)/.exec(el.getAttribute('transform') || ''); return m ? +m[1] : 0; };
    const rel = (((+document.querySelector('[data-bx]').dataset.b) - ang(document.querySelector('[data-rot]'))) % 360 + 360) % 360;
    const idx = Math.round(rel / (360 / 37)) % 37, off = Math.abs(rel - idx * 360 / 37);
    return { n: W[idx], off, r: -(-(+document.querySelector('[data-bx]').dataset.r + 13) + 13) };
  });
  let pk = await pocketNum(); ok(pk.n === 17 && pk.off < 0.01 && Math.abs(pk.r - 217) < .01, 'drawn ball sits exactly in pocket 17', JSON.stringify(pk));
  // a live spin on screen: the animation ends in the pocket the server chose, and the history agrees
  for (let k = 0; k < 2; k++) {
    if (await p.locator('[data-again]').isVisible()) await p.click('[data-again]');
    await p.click('[data-n="0"]');
    await p.click('[data-spin]'); await p.waitForTimeout(2600); if (k === 0) await shot(p, 'rl3-spinning');
    await p.waitForTimeout(6000);
    const st = await T('state', { game: 'roulette' }, tok); pk = await pocketNum();
    ok(pk.n === st.rl.n && pk.off < 0.01 && st.hist[0].detail.n === st.rl.n, `live spin ${k + 1}: ball stops in pocket ${st.rl.n} = server result = history`, JSON.stringify({ pk, n: st.rl.n }));
  }
  await shot(p, 'rl4-after-live-spin');
  // zero
  let z = 0;
  for (;;) { b0 = await bal(tok); r = await T('rlSpin', { bets: [{ k: 'red', c: 500 }, { k: 'even', c: 500 }, { k: 'd:1', c: 500 }, { k: 'n:0', c: 100 }], k: 'z' + z++ }, tok); if (r.round.n === 0) break; if (await bal(tok) < 10000) await topUp(tok); }
  say(`Zero (spin ${z}): balance before ${E(b0)} · stake red 5 € + even 5 € + 1st 12 5 € + 0 1 € = ${E(r.round.staked)} · ball 0 · returned ${E(r.round.back)} · net ${E(r.round.back - r.round.staked)} · balance after ${E(r.demo)}`);
  await p.reload(); await p.waitForTimeout(1800); await shot(p, 'rl5-zero');
  pk = await pocketNum(); ok(pk.n === 0, 'zero: ball drawn in the green pocket', JSON.stringify(pk));
  // Back during the spin, then return: the ball rests in the pocket of the result already decided
  await p.click('[data-spin]'); await p.waitForTimeout(900); await p.click('[data-back]'); await p.waitForTimeout(500);
  await p.goto(BASE + '/#/table/roulette'); await p.waitForTimeout(1600);
  const st2 = await T('state', { game: 'roulette' }, tok); pk = await pocketNum();
  ok(pk.n === st2.rl.n && st2.hist[0].id === st2.rl.id, 'Back during the spin: on return the ball rests in the server’s pocket and the round is in history', JSON.stringify({ pk, n: st2.rl.n }));
  await p.context().close();
  // 360 px: chips, Undo and Spin fit; a number can be tapped
  const p3 = await phone(tok, 360); await p3.goto(BASE + '/#/table/roulette'); await p3.waitForTimeout(1500);
  await p3.click('[data-n="23"]'); await p3.click('[data-n="24"]');
  const fits = await p3.evaluate(() => { const b = document.querySelector('.rl-bar').getBoundingClientRect(); return [...document.querySelectorAll('.rl-bar button')].every(x => { const r = x.getBoundingClientRect(); return r.right <= innerWidth + .5 && r.left >= -.5 && x.scrollWidth <= x.clientWidth + 1; }) && b.bottom <= innerHeight; });
  ok(fits, '360 px: chips, Undo and Spin fit, labels not cut');
  const tot = await p3.textContent('[data-total]'); await p3.click('[data-v="race"]'); await p3.click('[data-v="table"]'); const tot2 = await p3.textContent('[data-total]');
  const marks = await p3.locator('.bchip').count();
  ok(tot === tot2 && marks > 0, 'switching Table ↔ Racetrack keeps the chips and the total', `${tot} / ${tot2}`);
  await p3.evaluate(() => document.querySelector('[data-stage]').scrollTo(0, 0)); await shot(p3, 'rl6-360');
  await p3.context().close();
}

// ================= Poker =================
say('\n=== POKER (three independent sessions: Chrome iPhone 13 profile at 390 px, 360 px, 390 px) ===');
{
  const names = ['Ana' + tag % 1000, 'Bogdan' + tag % 1000, 'Cris' + tag % 1000], tok = [], pages = [];
  for (let i = 0; i < 3; i++) { tok[i] = await reg(names[i]); await post('/api/play', { a: 'profile', avatar: [2, 3, 6][i], portrait: true, lang: 'ro' }, tok[i]); }
  const TBL = 'p1', buy = [2000, 10000, 10000];
  let start = 0; for (let i = 0; i < 3; i++) start += await bal(tok[i]);   // r36.14: the account balances (signup Cash + Bonus)
  for (let i = 0; i < 3; i++) {
    const p = await phone(tok[i], i === 1 ? 360 : 390); pages.push(p);
    await p.goto(BASE + '/#/table/poker?t=' + TBL); await p.waitForTimeout(1500);
    await p.click(`[data-sit]`); await p.waitForTimeout(400);
    await p.evaluate(v => { const r = document.querySelector('[data-br]'); r.value = v; r.dispatchEvent(new Event('input')); }, buy[i]);
    await p.click('[data-a="join"]'); await p.waitForTimeout(600);
  }
  const w0 = []; for (let i = 0; i < 3; i++) w0[i] = await bal(tok[i]);
  say(`Buy-ins: ${names.map((n, i) => `${n} ${E(buy[i])} (wallet now ${E(w0[i])})`).join(' · ')}`);
  await pages[0].waitForTimeout(5500);
  for (let i = 0; i < 3; i++) await shot(pages[i], `pk${i + 1}-start-${names[i]}`);
  // privacy on screen: each phone shows its own two cards face up and the others face down
  const faces = []; for (let i = 0; i < 3; i++) faces[i] = await pages[i].evaluate(() => ({ mine: [...document.querySelectorAll('.pk-seat.me .pk-cards .pc')].map(e => e.getAttribute('aria-label')), backs: document.querySelectorAll('.pk-seat:not(.me) .pk-cards .pc.pcback').length, others: [...document.querySelectorAll('.pk-seat:not(.me) .pk-cards .pc:not(.pcback)')].length }));
  ok(faces.every(f => f.mine.length === 2 && f.mine.every(Boolean) && f.others === 0 && f.backs === 4), 'each phone: own 2 cards face up, both opponents face down', JSON.stringify(faces));
  // play: Ana all-in, Bogdan raises to 50 €, Cris calls, then check down
  const act = async () => {
    for (let k = 0; k < 40; k++) {
      for (let i = 0; i < 3; i++) {
        const v = (await T('pkState', { table: TBL }, tok[i])).table, h = v.hand;
        if (!h || h.ended) return v;
        if (h.toAct !== v.me || !v.options) continue;
        const o = v.options, page = pages[i];
        await page.waitForTimeout(1300);
        if (i === 0 && o.raise) { await page.click('[data-a="open"]'); await page.click(`[data-pre="${o.raise.max}"]`); if (k < 3) await shot(page, 'pk4-allin-raise-panel'); await page.click('[data-a="raise"]'); }
        else if (i === 1 && h.street === 'preflop' && o.raise && h.curBet < 5000) { await page.click('[data-a="open"]'); await page.evaluate(v => { const r = document.querySelector('[data-rng]'); r.value = v; r.dispatchEvent(new Event('input')); }, Math.max(5000, o.raise.min)); await page.click('[data-a="raise"]'); }
        else await page.click(o.check ? '[data-a="check"]' : '[data-a="call"]');
        // reconnection: Cris reloads the page in the middle of the hand
        if (i === 2 && h.street === 'flop' && !act.rec) { act.rec = true; const before = v.hand.mine; await pages[2].reload(); await pages[2].waitForTimeout(1800); const after = (await T('pkState', { table: TBL }, tok[2])).table; const cards = await pages[2].evaluate(() => [...document.querySelectorAll('.pk-seat.me .pk-cards .pc')].map(e => e.getAttribute('aria-label'))); await shot(pages[2], 'pk5-after-reconnect'); ok(JSON.stringify(after.hand.mine) === JSON.stringify(before) && cards.length === 2 && after.me === v.me, 'reconnection (page reload mid-hand): same seat and same two cards on screen', JSON.stringify({ before, after: after.hand.mine, cards })); }
        await page.waitForTimeout(500);
      }
    }
  };
  const vEnd = await act();
  await pages[0].waitForTimeout(1500);
  for (let i = 0; i < 3; i++) await shot(pages[i], `pk6-showdown-${names[i]}`);
  const res = vEnd.hand.result;
  res.pots.forEach((p, i) => say(`  pot ${i + 1}: ${E(p.amount)} · eligible ${p.eligible.map(x => vEnd.seats[x]?.name || 'seat ' + (x + 1)).join(', ')} · won by ${p.winners.map(w => (vEnd.seats[w.seat]?.name || 'seat ' + (w.seat + 1)) + ' ' + E(w.amount)).join(', ')}${p.hand ? ' (' + p.hand + ')' : ''}`));
  say(`  board ${vEnd.hand.board.join(' ')} · hands shown: ${vEnd.seats.map(s => s && s.cards ? s.name + ' ' + s.cards.join(' ') : null).filter(Boolean).join(' · ')}`);
  ok(res.pots.length === 2 && res.pots[1].eligible.length === 2, 'all-in with a side pot on screen and on the server');
  // leave: stacks back to the wallets once
  for (let i = 0; i < 3; i++) {
    const v = (await T('pkState', { table: TBL }, tok[i])).table, stack = v.me >= 0 ? v.seats[v.me].stack : 0, b = await bal(tok[i]);
    if (v.me >= 0) { await T('pkLeave', { table: TBL }, tok[i]); await T('pkLeave', { table: TBL }, tok[i]); }
    const a = await bal(tok[i]);
    say(`  ${names[i]}: buy-in ${E(buy[i])} · stack at the end ${E(stack)} · wallet after leaving ${E(a)}`);
    ok(a === b + stack, `${names[i]}: stack returned once`);
  }
  let total = 0; for (let i = 0; i < 3; i++) total += await bal(tok[i]);
  ok(total === start, `chips conserved: the three accounts add up to the ${E(start)} they started with`, E(total));
  for (const p of pages) await p.context().close();
}
ok(!errs.length, 'no page errors', errs.join(' | '));
await br.close();
say(`\n${pass} passed, ${fail} failed`);
fs.writeFileSync(OUT + '/tables-ui.txt', log.join('\n') + '\n');
process.exit(fail ? 1 : 0);
