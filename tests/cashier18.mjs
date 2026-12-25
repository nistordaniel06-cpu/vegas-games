// Deposits by transfer, decisions, payout factor versions and languages, end to end.
// node tests/cashier18.mjs <casinoBase> <adminOrigin> <ownerUser> <ownerPass> [outDir]
//   local:   node tests/cashier18.mjs http://localhost:8765 http://localhost:8766 e2eowner Owner123x
//   preview: node tests/cashier18.mjs https://vegas-games-demo-git-r18-cashier-4-men.vercel.app https://vegas-games-admin-git-r18-cashier-4-men.vercel.app <owner> <pass>
// Uses test data only. Creates its own players and staff accounts (admin x2, support).
import { chromium, devices } from 'playwright-core';
import fs from 'node:fs';
const [BASE, AORIGIN, OWNER, OWNERPW, OUT = '/tmp/cashier18'] = process.argv.slice(2);
fs.mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0; const log = [];
const ok = (name, cond, info = '') => { (cond ? pass++ : fail++); const l = `${cond ? 'PASS' : 'FAIL'} ${name}${info ? ' — ' + info : ''}`; log.push(l); console.log(l); };
async function post(path, body, tok, origin) { const r = await fetch(BASE + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}), ...(origin ? { Origin: origin } : {}) }, body: JSON.stringify(body) }); let j = {}; try { j = await r.json(); } catch {} return { s: r.status, j }; }
const play = (a, args = {}, tok) => post('/api/play', { a, ...args }, tok);
const adm = (a, args = {}, tok) => post('/api/admin', { a, ...args }, tok, AORIGIN);
const tag = Date.now().toString(36).slice(-6);
async function newPlayer(name) { const pw = 'Test1234x'; const r = await play('register', { username: name, email: name + '@example.test', password: pw, confirm: pw, adult: true, dob: '1990-01-01' }); if (r.s !== 200) throw new Error('register ' + JSON.stringify(r.j)); return r.j.token; }
async function staff(owner, username, role) {
  const pw = 'Staff1234x', next = 'Staff1234y';
  let r = await adm('login', { username, password: next });
  if (r.s === 200) return r.j.token;
  await adm('saveAdmin', { username, role, password: pw }, owner);
  r = await adm('login', { username, password: pw }); if (r.s !== 200) throw new Error('staff login ' + JSON.stringify(r.j));
  await adm('password', { current: pw, next }, r.j.token);
  r = await adm('login', { username, password: next }); return r.j.token;
}
const cash = async tok => (await play('me', {}, tok)).j.account.cash;

const owner = (await adm('login', { username: OWNER, password: OWNERPW })).j.token;
if (!owner) throw new Error('owner login failed');
const admin1 = await staff(owner, 'e2e_admin1', 'admin'), admin2 = await staff(owner, 'e2e_admin2', 'admin'), support = await staff(owner, 'e2e_support', 'support');
const cfg = (await adm('cashier', {}, owner)).j;
ok('preview cashier uses TEST details', cfg.config?.test === true && cfg.methods?.length === 2, JSON.stringify(cfg.methods));

// ---------- 1. simple approval, 10 EUR ----------
const pA = await newPlayer('e2ea' + tag), pB = await newPlayer('e2eb' + tag);
const cashA0 = await cash(pA);
let r = await play('dep', { step: 'create', cents: 1000, method: 'bank', idem: 'idem-a1-' + tag }, pA);
const d1 = r.j.dep; ok('create: request in "awaiting", 10.00 EUR saved in cents', r.s === 200 && d1?.status === 'awaiting' && d1.cents === 1000 && d1.currency === 'EUR', d1?.id);
ok('create: terms saved at creation (beneficiary, IBAN, limits)', !!(d1.terms?.beneficiary && d1.terms?.iban && d1.terms.minCents && d1.terms.maxCents));
r = await play('dep', {}, pA); ok('after refresh the same request comes back', r.j.open?.id === d1.id && r.j.open?.status === 'awaiting');
r = await play('dep', { step: 'create', cents: 1000, method: 'bank', idem: 'idem-a1-' + tag }, pA); ok('repeated create (same key) returns the same request', r.j.dep?.id === d1.id && r.j.existing === true);
r = await play('dep', { step: 'create', cents: 2000, method: 'revolut', idem: 'idem-a2-' + tag }, pA); ok('second request while one is open returns the open one', r.j.dep?.id === d1.id);
ok('balance unchanged before approval', await cash(pA) === cashA0, `${cashA0}`);
r = await adm('depDecide', { id: d1.id, action: 'approve', payRef: 'X-' + tag }, admin1); ok('cannot approve before the player says it was sent', r.s === 409 && r.j.code === 'not_sent', r.j.error);
r = await play('dep', { step: 'sent', id: d1.id, note: 'sent from bank app' }, pA); ok('player says sent: "awaiting" → "review"', r.j.dep?.status === 'review');
r = await play('dep', { step: 'sent', id: d1.id }, pA); ok('repeated "sent" changes nothing', r.s === 200 && r.j.dep?.status === 'review' && r.j.dep.history.length === 2);
r = await adm('depCount', {}, admin1); ok('admin counter shows requests in review', r.j.review >= 1, String(r.j.review));
r = await adm('depDecide', { id: d1.id, action: 'approve', payRef: '' }, admin1); ok('approve needs the payment record', r.s === 400);
r = await adm('depDecide', { id: d1.id, action: 'approve', payRef: 'BANK-' + tag + '-1' }, admin1);
const cashA1 = await cash(pA);
ok('approve: Cash credited once with 10.00', r.s === 200 && Math.round((cashA1 - cashA0) * 100) === 1000, `${cashA0} → ${cashA1}`);
r = await play('dep', {}, pA); ok('player sees "approved"', r.j.recent?.find(x => x.id === d1.id)?.status === 'approved' && !r.j.open);
r = await adm('deposit', { id: d1.id }, admin1); ok('audit row: operator, previous and new state', r.j.audit?.some(a => a.action === 'deposit_approve' && a.admin === 'e2e_admin1' && a.detail.from === 'review' && a.detail.to === 'approved'));
r = await play('history', { kind: 'tx' }, pA); ok('one deposit event in the player history', r.j.rows.filter(e => e.kind === 'deposit' && e.meta?.dep === d1.id).length === 1);
r = await play('me', {}, pA); ok('player inbox note about the approval', r.j.account.notes?.[0]?.k === 'n.approved');

// ---------- 2. two operators approve at the same time ----------
r = await play('dep', { step: 'create', cents: 1500, method: 'bank', idem: 'idem-a3-' + tag }, pA); const d2 = r.j.dep;
await play('dep', { step: 'sent', id: d2.id }, pA);
const c0 = await cash(pA);
const both = await Promise.all([adm('depDecide', { id: d2.id, action: 'approve', payRef: 'BANK-' + tag + '-2a' }, admin1), adm('depDecide', { id: d2.id, action: 'approve', payRef: 'BANK-' + tag + '-2b' }, admin2)]);
const c1 = await cash(pA);
ok('simultaneous approvals: exactly one succeeds', both.filter(x => x.s === 200).length === 1 && both.filter(x => x.s === 409).length === 1, both.map(x => x.s + ' ' + (x.j.error || x.j.dep?.status)).join(' | '));
ok('simultaneous approvals: Cash credited once (15.00)', Math.round((c1 - c0) * 100) === 1500, `${c0} → ${c1}`);
r = await play('history', { kind: 'tx' }, pA); ok('simultaneous approvals: one deposit event', r.j.rows.filter(e => e.kind === 'deposit' && e.meta?.dep === d2.id).length === 1);

// ---------- 3. the same payment can't settle two requests ----------
r = await play('dep', { step: 'create', cents: 1000, method: 'bank', idem: 'idem-b1-' + tag }, pB); const d3 = r.j.dep;
await play('dep', { step: 'sent', id: d3.id }, pB);
r = await adm('depDecide', { id: d3.id, action: 'approve', payRef: 'bank-' + tag + '-1' }, admin2);
ok('payment record already used is refused (case-insensitive)', r.s === 409 && r.j.code === 'pay_ref_used', r.j.error);
r = await play('dep', {}, pB); ok('refused approval leaves the request in review', r.j.open?.status === 'review');

// ---------- 4. clarification ----------
r = await adm('depDecide', { id: d3.id, action: 'clarify', note: '' }, admin1); ok('clarify needs a question', r.s === 400);
r = await adm('depDecide', { id: d3.id, action: 'clarify', note: 'Which bank did you send from?' }, admin1); ok('clarify: "review" → "clarify"', r.j.dep?.status === 'clarify');
r = await play('dep', {}, pB); ok('player sees the question', r.j.open?.status === 'clarify' && r.j.open?.question === 'Which bank did you send from?');
r = await play('dep', { step: 'sent', id: d3.id, note: '' }, pB); ok('answer is required', r.s === 400 && r.j.code === 'reply_needed');
r = await play('dep', { step: 'sent', id: d3.id, note: 'From Test Bank, today 10:05' }, pB); ok('player answers: "clarify" → "review"', r.j.dep?.status === 'review');
const cb0 = await cash(pB);
r = await adm('depDecide', { id: d3.id, action: 'approve', payRef: 'BANK-' + tag + '-3' }, admin1); const cb1 = await cash(pB);
ok('approval after clarification credits 10.00', r.s === 200 && Math.round((cb1 - cb0) * 100) === 1000, `${cb0} → ${cb1}`);

// ---------- 5. rejection ----------
r = await play('dep', { step: 'create', cents: 2000, method: 'revolut', idem: 'idem-b2-' + tag }, pB); const d4 = r.j.dep;
ok('Revolut request saves the link', d4.method === 'revolut' && /^https:\/\/revolut\.me\//.test(d4.terms.link));
await play('dep', { step: 'sent', id: d4.id }, pB);
r = await adm('depDecide', { id: d4.id, action: 'reject', note: '' }, admin1); ok('reject needs a reason', r.s === 400);
const cr0 = await cash(pB);
r = await adm('depDecide', { id: d4.id, action: 'reject', note: 'No payment with this reference arrived.' }, admin1);
ok('reject: no Cash change', r.j.dep?.status === 'rejected' && await cash(pB) === cr0);
r = await play('dep', {}, pB); const rej = r.j.recent.find(x => x.id === d4.id);
ok('player sees "rejected" with the reason, and can open a new request', rej?.status === 'rejected' && rej.reason === 'No payment with this reference arrived.' && !r.j.open);
r = await adm('depDecide', { id: d4.id, action: 'approve', payRef: 'LATE-' + tag }, admin2); ok('a rejected request can\'t be approved later', r.s === 409);

// ---------- 6. access ----------
r = await play('dep', { step: 'sent', id: d1.id }, pB); ok('player B can\'t act on player A\'s request', r.s === 404);
r = await play('dep', { step: 'cancel', id: d1.id }, pB); ok('player B can\'t cancel player A\'s request', r.s === 404);
r = await play('dep', {}, pB); ok('player B only lists own requests', r.j.recent.every(x => x.username === 'e2eb' + tag));
r = await play('dep', {}, null); ok('no session, no requests', r.s === 401);
r = await adm('deposits', { status: 'review' }, support); ok('support can view deposits', r.s === 200);
r = await play('dep', { step: 'create', cents: 1200, method: 'bank', idem: 'idem-b3-' + tag }, pB); const d5 = r.j.dep; await play('dep', { step: 'sent', id: d5.id }, pB);
r = await adm('depDecide', { id: d5.id, action: 'approve', payRef: 'SUP-' + tag }, support); ok('support can\'t decide', r.s === 403);
r = await adm('cashierSave', { config: cfg.config }, admin1); ok('only the owner changes payment settings', r.s === 403);
r = await post('/api/admin', { a: 'deposits' }, admin1, 'https://evil.example'); ok('admin API refuses other origins', r.s === 403);
r = await adm('depDecide', { id: d5.id, action: 'reject', note: 'test cleanup' }, admin1);
r = await play('dep', { step: 'create', cents: 1100, method: 'bank', idem: 'idem-b4-' + tag }, pB); const d6 = r.j.dep;
r = await play('dep', { step: 'cancel', id: d6.id }, pB); ok('player can cancel before sending', r.j.dep?.status === 'cancelled' && !r.j.open);

// ---------- 7. validations ----------
for (const [args, code] of [[{ cents: 5, method: 'bank' }, 'below_min'], [{ cents: 99999999, method: 'bank' }, 'above_max'], [{ cents: 10.5, method: 'bank' }, 'bad_amount'], [{ cents: 1000, method: 'paypal' }, 'no_method']]) {
  r = await play('dep', { step: 'create', ...args }, pB); ok(`invalid request refused: ${code}`, r.s === 400 && r.j.code === code, r.j.error);
}

// ---------- 8. payout factor: two versions, same combination, back to the start ----------
const G = 'royal-crown-40';
const st0 = (await adm('settings', {}, owner)).j; const from = st0.settings.games[G].payout;
const games = l => Object.fromEntries(Object.entries(st0.settings.games).map(([id, c]) => [id, { ...c, payout: id === G ? l : c.payout }]));
r = await adm('saveSettings', { section: 'games', value: games(90) }, admin1); ok('payout change needs confirmation', r.s === 409 && r.j.code === 'confirm_payout' && r.j.changes?.[0]?.to === 90);
r = await adm('payoutPreview', { game: G, stake: 1, pcts: [from, 90, 110] }, admin1);
const pv = Object.fromEntries((r.j.rows || []).map(x => [x.pct, x.total]));
ok('preview: same known combination at 90% / 100% / 110%', pv[90] != null && pv[110] != null && pv[90] < pv[100] && pv[110] > pv[100], JSON.stringify(pv));
r = await adm('saveSettings', { section: 'games', value: games(90), confirmPayout: true }, admin1); const rev90 = r.j.changes?.[0]?.rev;
ok('payout 90% saved as a new version', r.s === 200 && rev90 >= 1, 'rev ' + rev90);
const spin = async (tok) => { for (let i = 0; i < 3; i++) { const x = await play('spin', { game: G, bet: 0.2, nonce: 'n' + Date.now() + Math.random().toString(36).slice(2, 8) }, tok); if (x.s === 200) return x; if (x.s !== 409) return x; await play('gamble', { step: 'collect' }, tok); } };
const s90 = await spin(pA);
r = await adm('saveSettings', { section: 'games', value: games(110), confirmPayout: true }, admin1); const rev110 = r.j.changes?.[0]?.rev;
const s110 = await spin(pA);
r = await play('history', { kind: 'spins' }, pA); const spins = r.j.rows.filter(e => e.game === G).slice(0, 2);
ok('round 1 recorded with factor 90% (its version)', spins[1]?.meta?.pf === 90 && spins[1]?.meta?.prv === rev90, JSON.stringify(spins[1]?.meta && { pf: spins[1].meta.pf, prv: spins[1].meta.prv }));
ok('round 2 recorded with factor 110% (next version)', spins[0]?.meta?.pf === 110 && spins[0]?.meta?.prv === rev110, JSON.stringify(spins[0]?.meta && { pf: spins[0].meta.pf, prv: spins[0].meta.prv }));
void s90; void s110;
r = await adm('saveSettings', { section: 'games', value: games(from), confirmPayout: true }, admin1);
const back = (await adm('settings', {}, owner)).j.settings.games[G].payout;
ok('payout back to the initial value', back === from, `${from}% (version ${r.j.changes?.[0]?.rev})`);
r = await adm('audit', { target: G }, owner); ok('payout changes in the audit log', r.j.rows.filter(a => a.action === 'payout_change').length >= 3);

// ---------- 9. browser: refresh, lost connection, languages ----------
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const pC = await newPlayer('e2ec' + tag);
const ctx = await b.newContext({ ...devices['iPhone 13'] });
await ctx.addInitScript(tok => { if (!localStorage.getItem('vegas-games-demo-v2')) localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ token: tok, settings: { motionV: 2, sound: false }, tut: 1 })); localStorage.setItem('vg-tut', '1'); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); }, pC);
const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.goto(BASE + '/#/wallet'); await page.waitForSelector('[data-wtab=transfer]:not([hidden])', { state: 'attached' }); await page.waitForTimeout(800);
await page.click('[data-wtab=transfer]'); await page.fill('#damt', '10');
await ctx.setOffline(true); await page.click('[data-dcreate]'); await page.waitForTimeout(400);
const offMsg = await page.textContent('[data-derr]');
ok('lost connection: clear message, nothing created', /no connection/i.test(offMsg) && !(await play('dep', {}, pC)).j.open, offMsg);
await ctx.setOffline(false); await page.click('[data-dcreate]'); await page.waitForSelector('[data-dreq]');
const ref = await page.getAttribute('[data-dreq]', 'data-dreq');
ok('retry after the connection is back creates one request', (await play('dep', {}, pC)).j.recent.length === 1, ref);
await page.screenshot({ path: OUT + '/p1-request.png', fullPage: true });
await page.reload(); await page.waitForSelector('[data-dreq]');
ok('refresh shows the same request', await page.getAttribute('[data-dreq]', 'data-dreq') === ref);
// language: Romanian, the open request keeps its data
await page.goto(BASE + '/#/account/language'); await page.click('[data-lang=ro]'); await page.waitForTimeout(800);
await page.goto(BASE + '/#/wallet'); await page.waitForSelector('[data-dreq]'); await page.click('[data-wtab=transfer]').catch(() => {});
const roState = await page.textContent('.dstate'), roAmt = await page.textContent('.damt');
ok('player language Română: state and amount formatted', roState.includes('Așteaptă transferul') && /10,00\s€/.test(roAmt), `${roState} · ${roAmt}`);
ok('language change keeps the request (same reference)', await page.getAttribute('[data-dreq]', 'data-dreq') === ref);
ok('language saved on the account', (await play('me', {}, pC)).j.account.lang === 'ro');
await page.screenshot({ path: OUT + '/p2-request-ro.png', fullPage: true });
page.once('dialog', d => d.accept());
await page.click('[data-dsent]'); await page.click('.modal [data-yes]'); await page.waitForTimeout(900);
ok('"I have sent the money" in Romanian → "În verificare"', (await page.textContent('.dstate')).includes('În verificare'));
// admin in another language (French), decides; the player sees it
const actx = await b.newContext({ viewport: { width: 1280, height: 900 } }); const ap = await actx.newPage();
await ap.goto(AORIGIN + '/'); await ap.fill('input[autocomplete=username]', 'e2e_admin2'); await ap.fill('input[type=password]', 'Staff1234y'); await ap.keyboard.press('Enter'); await ap.waitForTimeout(1500);
await ap.goto(AORIGIN + '/#/settings'); await ap.click('[data-lang=fr]'); await ap.waitForTimeout(1200);
await ap.goto(AORIGIN + '/#/deposits/' + ref); await ap.waitForSelector('[data-act=approve]');
ok('admin language Français: decision buttons translated', (await ap.textContent('[data-act=approve]')).includes('Approuver') && (await ap.textContent('[data-act=reject]')).includes('Refuser'));
await ap.screenshot({ path: OUT + '/a1-request-fr.png' });
const pc0 = await cash(pC);
await ap.click('[data-act=approve]'); await ap.fill('#pref', 'BANK-' + tag + '-ui'); await ap.screenshot({ path: OUT + '/a2-approve-fr.png' });
await ap.click('.modal [data-ok]'); await ap.waitForTimeout(1500);
ok('admin approval from the panel', (await ap.textContent('.dstate')).includes('Approuvée'));
await ap.screenshot({ path: OUT + '/a3-approved-fr.png', fullPage: true });
const pc1 = await cash(pC); ok('10 EUR test deposit: balance before and after', Math.round((pc1 - pc0) * 100) === 1000, `${pc0} → ${pc1}`);
await page.reload(); await page.waitForSelector('[data-mydeps]:not([hidden])');
const mine = await page.textContent('[data-mydeps]');
ok('player sees "Aprobată" after the decision', mine.includes('Aprobată'));
await page.screenshot({ path: OUT + '/p3-approved-ro.png', fullPage: true });
await page.goto(BASE + '/#/account/language'); await page.click('[data-lang=en]'); await page.waitForTimeout(500);
await ap.goto(AORIGIN + '/#/settings'); await ap.click('[data-lang=en]'); await ap.waitForTimeout(600);
ok('no page errors', !errs.length, errs.join(' | '));
await b.close();
fs.writeFileSync(OUT + '/result.txt', log.join('\n') + `\n${pass} passed, ${fail} failed\n`);
console.log(`${pass} passed, ${fail} failed`);
