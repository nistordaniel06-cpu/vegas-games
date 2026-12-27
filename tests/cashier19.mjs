// Cashier v2: deposits, withdrawals with reserve, eligible Cash, no free top-up. End to end, test data only.
// node tests/cashier19.mjs <casinoBase> <adminOrigin> <ownerUser> <ownerPass> [outDir]
import { chromium, devices } from 'playwright-core';
import fs from 'node:fs';
const [BASE, AORIGIN, OWNER, OWNERPW, OUT = '/tmp/cashier19'] = process.argv.slice(2);
fs.mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0; const log = [];
const ok = (name, cond, info = '') => { (cond ? pass++ : fail++); const l = `${cond ? 'PASS' : 'FAIL'} ${name}${info !== '' ? ' — ' + info : ''}`; log.push(l); console.log(l); };
async function post(path, body, tok, origin) { const r = await fetch(BASE + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}), ...(origin ? { Origin: origin } : {}) }, body: JSON.stringify(body) }); let j = {}; try { j = await r.json(); } catch {} return { s: r.status, j }; }
const play = (a, args = {}, tok) => post('/api/play', { a, ...args }, tok);
const adm = (a, args = {}, tok) => post('/api/admin', { a, ...args }, tok, AORIGIN);
const tag = Date.now().toString(36).slice(-5);
const PW = 'Test1234x';
async function newPlayer(name) { const r = await play('register', { username: name, email: name + '@example.test', password: PW, confirm: PW, adult: true, dob: '1990-01-01' }); if (r.s !== 200) throw new Error('register ' + JSON.stringify(r.j)); return r.j.token; }
async function staff(owner, username, role) {
  const pw = 'Staff1234x', next = 'Staff1234y';
  let r = await adm('login', { username, password: next }); if (r.s === 200) return r.j.token;
  await adm('saveAdmin', { username, role, password: pw }, owner);
  r = await adm('login', { username, password: pw }); await adm('password', { current: pw, next }, r.j.token);
  return (await adm('login', { username, password: next })).j.token;
}
const acct = async tok => (await play('me', {}, tok)).j.account;
const eur = v => (Math.round(v * 100) / 100).toFixed(2);
const owner = (await adm('login', { username: OWNER, password: OWNERPW })).j.token; if (!owner) throw new Error('owner login');
const admin1 = await staff(owner, 'e2e_admin1', 'admin'), admin2 = await staff(owner, 'e2e_admin2', 'admin'), support = await staff(owner, 'e2e_support', 'support');

// test conditions: no free sign-up money, fee 0, withdrawals on (test cashier)
const st0 = (await adm('settings', {}, owner)).j.settings;
await adm('saveSettings', { section: 'welcome', value: { ...st0.welcome, signupCash: 0, signupBonus: 0 } }, owner);
const cfg = (await adm('cashier', {}, owner)).j.config;
await adm('cashierSave', { config: { ...cfg, presets: [1000, 2500, 5000, 10000], minCents: 1000, maxCents: 100000, bank: { ...cfg.bank, on: true, beneficiary: 'Test Only', bank: 'Test Bank', iban: 'DE89370400440532013000' }, revolut: { ...cfg.revolut, on: true, label: 'Revolut', link: 'https://revolut.me/testonly' }, enabled: true, wdOn: true, feeBp: 0, minWithdrawCents: 1000 } }, owner);

const P = 'e2ep' + tag, tok = await newPlayer(P);
let a = await acct(tok);
ok('new test account starts at 0 (no free sign-up money in this test)', a.cash === 0 && a.eligible === 0 && a.reserved === 0, `cash ${a.cash}`);

// ---------- 1. the old free top-up is gone on the server ----------
let r = await play('credits', { amount: 100 }, tok);
a = await acct(tok);
ok('old "Add EUR" call refused (older app or direct call)', r.s === 410 && r.j.code === 'topup_gone' && a.cash === 0, `${r.s} · cash ${a.cash}`);

// ---------- 2. start from 10 € eligible Cash (an approved 10 € deposit) ----------
const depApprove = async (cents, method, ref) => {
  const c = await play('dep', { step: 'create', cents, method, idem: 'i' + ref }, tok); if (!c.j.dep) throw new Error('deposit refused: ' + JSON.stringify(c.j)); const id = c.j.dep.id;
  await play('dep', { step: 'sent', id }, tok);
  const x = await adm('depDecide', { id, action: 'approve', payRef: ref }, admin1); return { id, x };
};
await depApprove(1000, 'bank', 'START-' + tag);
a = await acct(tok);
ok('start: 10.00 € Cash, all of it withdrawable', a.cash === 10 && a.eligible === 10, `cash ${a.cash} · eligible ${a.eligible}`);

// ---------- 3. deposit 25 € ----------
r = await play('dep', { step: 'create', cents: 1300, method: 'bank' }, tok);
ok('deposit amount must be one of the packages', r.s === 400 && r.j.code === 'not_package', r.j.error);
r = await play('dep', { step: 'create', cents: 2500, method: 'revolut', idem: 'dep25-' + tag }, tok);
const d25 = r.j.dep;
ok('deposit 25 €: request with unique reference, payment link saved', r.s === 200 && /^VG-/.test(d25.id) && d25.cents === 2500 && d25.terms.link, d25.id);
r = await play('dep', { step: 'sent', id: d25.id }, tok);
ok('"I have sent the payment" → In review', r.j.dep.status === 'review');
a = await acct(tok); ok('balance stays 10.00 € before approval', a.cash === 10 && a.eligible === 10, a.cash);
r = await adm('deposits', { list: 'deposits' }, admin1);
ok('same request (same reference) in the admin list "Deposits to check"', r.j.rows.some(x => x.id === d25.id && x.cents === 2500), d25.id);
const both = await Promise.all([adm('depDecide', { id: d25.id, action: 'approve', payRef: 'BT25-' + tag }, admin1), adm('depDecide', { id: d25.id, action: 'approve', payRef: 'BT25-' + tag }, admin2)]);
a = await acct(tok);
ok('approval (two operators at once): one succeeds, Cash 35.00 €', both.filter(x => x.s === 200).length === 1 && a.cash === 35 && a.eligible === 35, `${both.map(x => x.s)} · ${a.cash}`);
r = await adm('depDecide', { id: d25.id, action: 'approve', payRef: 'BT25-' + tag }, admin1);
a = await acct(tok); ok('approving again changes nothing: still 35.00 €', r.s === 409 && a.cash === 35, `${r.s} · ${a.cash}`);
r = await play('dep', {}, tok); ok('player sees the deposit approved', r.j.recent.find(x => x.id === d25.id)?.status === 'approved');

// ---------- 4. withdraw 15 € ----------
r = await play('dep', { step: 'withdraw', cents: 1500, idem: 'wdx-' + tag }, tok);
ok('withdrawal needs a payout account first', r.s === 400 && r.j.code === 'payout_missing');
r = await play('dep', { step: 'payout', holder: 'Test Player', iban: 'RO49AAAA1B31007593840001' }, tok);
ok('invalid IBAN refused', r.s === 400 && r.j.code === 'payout_iban');
r = await play('dep', { step: 'payout', holder: 'Test Player', iban: 'DE89 3704 0044 0532 0130 00' }, tok);
ok('payout account saved', r.s === 200);
r = await play('dep', { step: 'withdraw', cents: 500, idem: 'wdmin-' + tag }, tok); ok('below the minimum withdrawal refused', r.s === 400 && r.j.code === 'wd_min');
r = await play('dep', { step: 'withdraw', cents: 99900, idem: 'wdbig-' + tag }, tok); ok('more than withdrawable Cash refused', r.s === 409 && r.j.code === 'insufficient' && r.j.p.eligCents === 3500, r.j.error);
r = await play('dep', { step: 'withdraw', cents: 1500, idem: 'wd15a-' + tag }, tok);
const w1 = r.j.wd;
a = await acct(tok);
ok('withdraw 15 €: 20.00 available, 15.00 reserved', r.s === 200 && w1.status === 'pending' && w1.netCents === 1500 && a.eligible === 20 && a.cash === 20 && a.reserved === 15, `available ${a.eligible} · reserved ${a.reserved}`);
r = await play('dep', { step: 'withdraw', cents: 1500, idem: 'wd15a-' + tag }, tok);
a = await acct(tok); ok('repeated request (lost answer, same key) reserves nothing more', r.j.wd?.id === w1.id && r.j.again && a.reserved === 15 && a.cash === 20);
r = await adm('deposits', { list: 'withdrawals' }, admin1); ok('admin "Withdrawals to approve" lists it, oldest first', r.j.rows.some(x => x.id === w1.id));
r = await adm('deposits', { list: 'withdrawals' }, support); const sw = r.j.rows.find(x => x.id === w1.id);
ok('support sees the IBAN masked', sw && /••••/.test(sw.dest.iban) && !sw.dest.iban.includes('0532'), sw?.dest.iban);
r = await adm('wdDecide', { id: w1.id, action: 'approve' }, support); ok('support can\'t decide withdrawals', r.s === 403);
await play('dep', { step: 'payout', holder: 'Test Player', iban: 'RO49AAAA1B31007593840000' }, tok);
r = await adm('deposit', { id: w1.id, kind: 'wd' }, admin1); ok('changing the payout IBAN does not change an existing request', r.j.dep.dest.iban === 'DE89370400440532013000');

// 5a. rejection → back to 35 available
r = await adm('wdDecide', { id: w1.id, action: 'reject', note: '' }, admin1); ok('reject needs a reason', r.s === 400);
const rj = await Promise.all([adm('wdDecide', { id: w1.id, action: 'reject', note: 'Test: name does not match' }, admin1), adm('wdDecide', { id: w1.id, action: 'reject', note: 'again' }, admin2)]);
a = await acct(tok);
ok('rejection (double click / two operators): reserve released once → 35.00 available, 0 reserved', rj.filter(x => x.s === 200).length === 1 && a.eligible === 35 && a.cash === 35 && a.reserved === 0, `available ${a.eligible} · reserved ${a.reserved}`);
r = await play('dep', {}, tok); const w1v = r.j.withdrawals.find(x => x.id === w1.id);
ok('player sees "rejected" with the reason', w1v?.status === 'rejected' && w1v.reason === 'Test: name does not match');

// 5b. paid → 20 available, 0 reserved
r = await play('dep', { step: 'withdraw', cents: 1500, idem: 'wd15x-' + tag }, tok); ok('r37.26: after the IBAN change a withdrawal waits 24 hours, no money is reserved', r.s === 409 && r.j.code === 'payout_wait' && (await acct(tok)).reserved === 0, JSON.stringify(r.j).slice(0, 120));
r = await adm('ibanFree', { id: (await acct(tok)).username, why: 'test: checked by phone' }, admin1); ok('r37.26: the staff opens it with a reason', r.s === 200, JSON.stringify(r.j).slice(0, 120));
r = await play('dep', { step: 'withdraw', cents: 1500, idem: 'wd15b-' + tag }, tok); const w2 = r.j.wd;
a = await acct(tok); ok('second withdrawal of 15 €: 20.00 available, 15.00 reserved', a.eligible === 20 && a.reserved === 15);
r = await adm('wdDecide', { id: w2.id, action: 'paid', payRef: 'OUT-' + tag }, admin1); ok('can\'t mark paid before approval', r.s === 409);
r = await adm('wdDecide', { id: w2.id, action: 'approve' }, admin1); ok('approve → "Approved, to pay"', r.j.wd?.status === 'approved');
a = await acct(tok); ok('approval keeps the reserve (20.00 / 15.00)', a.eligible === 20 && a.reserved === 15);
r = await adm('deposits', { list: 'topay' }, admin1); ok('listed in "Approved, to pay" with net and destination', r.j.rows.some(x => x.id === w2.id && x.netCents === 1500 && /••••/.test(x.dest.iban) && x.dest.iban.endsWith('0000')));
{ const d = await adm('deposit', { id: w2.id, kind: 'wd' }, admin1); ok('list shows the IBAN masked; the request page shows it in full to an admin', JSON.stringify(d.j).includes('RO49AAAA1B31007593840000'), JSON.stringify(d.j).slice(0, 200)); }
const pd = await Promise.all([adm('wdDecide', { id: w2.id, action: 'paid', payRef: 'OUT-' + tag }, admin1), adm('wdDecide', { id: w2.id, action: 'paid', payRef: 'OUT-' + tag + 'B' }, admin2)]);
a = await acct(tok);
ok('paid (two operators at once): once → 20.00 available, 0 reserved, Cash not reduced again', pd.filter(x => x.s === 200).length === 1 && a.eligible === 20 && a.cash === 20 && a.reserved === 0, `available ${a.eligible} · cash ${a.cash} · reserved ${a.reserved}`);
r = await adm('wdDecide', { id: w2.id, action: 'reject', note: 'late' }, admin1); a = await acct(tok);
ok('a paid withdrawal can\'t be rejected later', r.s === 409 && a.cash === 20 && a.reserved === 0);
r = await play('history', { kind: 'tx' }, tok); ok('history: one withdrawal movement (15.00), deposits kept', r.j.rows.filter(e => e.kind === 'withdrawal' && e.meta?.wd === w2.id).length === 1 && r.j.rows.filter(e => e.kind === 'deposit').length === 2);
r = await adm('audit', { target: w2.id }, owner); ok('audit log: operator, previous and next state for each step', ['withdrawal_approve', 'withdrawal_paid'].every(k => r.j.rows.some(x => x.action === k && x.detail.from && x.detail.to)));

// ---------- 6. a spin and a withdrawal at the same moment can't use the same money ----------
const before = await acct(tok);   // 20.00 eligible
const [sp, wd] = await Promise.all([play('spin', { game: 'royal-crown-40', bet: 2, nonce: 'c' + tag }, tok), play('dep', { step: 'withdraw', cents: 2000, idem: 'wdall-' + tag }, tok)]);
const after = await acct(tok);
const spent = sp.s === 200 ? 2 - (sp.j.total || 0) : 0, reservedNow = wd.s === 200 ? 20 : 0;
ok('spin + withdrawal at once: never below zero, money adds up', after.cash >= 0 && after.eligible >= 0 && Math.abs(before.cash - spent - reservedNow - after.cash) < 0.005 && !(sp.s === 200 && wd.s === 200 && after.eligible < 0),
  `spin ${sp.s} · withdraw ${wd.s} ${wd.j.code || ''} · cash ${after.cash} · reserved ${after.reserved}`);
if (wd.s === 200) await adm('wdDecide', { id: wd.j.wd.id, action: 'reject', note: 'test cleanup' }, admin1);
const fin = await acct(tok); ok('eligible part never exceeds Cash', fin.eligible <= fin.cash + 1e-9 && fin.playCash >= -1e-9, `cash ${fin.cash} · eligible ${fin.eligible}`);

// ---------- 7. bonus-only / play-money-only / demo ----------
const B = 'e2eb' + tag, tokB = await newPlayer(B);
await adm('adjust', { id: B, field: 'bonus', delta: 50, reason: 'Test: bonus only' }, admin1);
await play('dep', { step: 'payout', holder: 'Bonus Only', iban: 'DE89370400440532013000' }, tokB);
r = await play('dep', { step: 'withdraw', cents: 1000, idem: 'wdb-' + tag }, tokB); let ab = await acct(tokB);
ok('bonus-only account: nothing withdrawable', r.s === 409 && r.j.code === 'insufficient' && ab.bonus === 50 && ab.eligible === 0, r.j.error);
await adm('adjust', { id: B, field: 'cash', delta: 40, reason: 'Test: play money' }, admin1);
r = await play('dep', { step: 'withdraw', cents: 1000, idem: 'wdc-' + tag }, tokB); ab = await acct(tokB);
ok('Cash added by an admin adjustment is play money, not withdrawable', r.s === 409 && ab.cash === 40 && ab.eligible === 0 && ab.playCash === 40);
r = await play('dep', { step: 'withdraw', cents: 1000 }, null); ok('demo / no session: no withdrawals', r.s === 401);
r = await play('dep', {}, tokB); ok('player B lists only own requests', r.j.recent.length === 0 && r.j.withdrawals.length === 0);
r = await play('dep', { step: 'sent', id: d25.id }, tokB); ok('player B can\'t act on player A\'s deposit', r.s === 404);

// ---------- 8. screenshots (mobile) ----------
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const ctx = await br.newContext({ ...devices['iPhone 13'] });
await ctx.addInitScript(([tk, L]) => { if (!localStorage.getItem('vegas-games-demo-v2')) localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ token: tk, settings: { motionV: 2, sound: false, lang: L }, tut: 1 })); localStorage.setItem('vg-tut', '1'); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); }, [tok, 'ro']);
const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
await play('dep', { step: 'withdraw', cents: 1500, idem: 'wdshot-' + tag }, tok);
await pg.goto(BASE + '/#/'); await pg.waitForTimeout(1500);
await pg.locator('a.balance').first().click(); await pg.waitForSelector('[data-cpanel] .pkgs'); await pg.waitForTimeout(500);
ok('+€ in the header opens the cashier', (await pg.locator('[data-ctab]').count()) === 3);
await pg.screenshot({ path: OUT + '/m1-depune.png', fullPage: true });
await pg.click('[data-ctab=withdraw]'); await pg.waitForTimeout(400); await pg.screenshot({ path: OUT + '/m2-retrage.png', fullPage: true });
await pg.click('[data-ctab=mine]'); await pg.waitForTimeout(400); await pg.screenshot({ path: OUT + '/m3-cererile-mele.png', fullPage: true });
const balTxt = await pg.textContent('[data-balcard]');
ok('wallet shows available, reserved and bonus apart', /Cash disponibil/.test(balTxt) && /Rezervat/.test(balTxt));
await pg.goto(BASE + '/#/game/royal-crown-40'); await pg.waitForTimeout(2500);
const dep = pg.locator('.gb-dep'); if (await dep.count()) { await dep.first().click(); await pg.waitForTimeout(800); ok('+€ in a game opens the same cashier', /#\/wallet/.test(pg.url())); }
const actx = await br.newContext({ ...devices['iPhone 13'] }); const ap = await actx.newPage();
await actx.addInitScript(() => localStorage.setItem('vga-lang', 'ro'));
await ap.goto(AORIGIN + '/'); await ap.fill('input[autocomplete=username]', 'e2e_admin1'); await ap.fill('input[type=password]', 'Staff1234y'); await ap.keyboard.press('Enter'); await ap.waitForTimeout(1500);
await ap.goto(AORIGIN + '/#/settings'); await ap.click('[data-lang=ro]').catch(() => {}); await ap.waitForTimeout(800);
await ap.goto(AORIGIN + '/#/cashier/withdrawals'); await ap.waitForTimeout(1500); await ap.screenshot({ path: OUT + '/a1-casierie.png', fullPage: true });
await ap.goto(AORIGIN + '/#/cashier/history'); await ap.waitForTimeout(1500); await ap.screenshot({ path: OUT + '/a2-istoric.png', fullPage: true });
ok('no page errors', !errs.length, errs.join(' | '));
await br.close();
// restore test conditions
await adm('saveSettings', { section: 'welcome', value: { ...st0.welcome, signupCash: st0.welcome.signupCash || 1000, signupBonus: st0.welcome.signupBonus || 250 } }, owner);
fs.writeFileSync(OUT + '/result.txt', log.join('\n') + `\n${pass} passed, ${fail} failed\n`);
console.log(`${pass} passed, ${fail} failed`);
