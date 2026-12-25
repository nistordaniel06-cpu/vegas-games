// Round 13: exit from Real, Demo/Real stop timing per speed, stage stability on win/x2, control alignment,
// stake text fit. node tests/round13.mjs [outdir]   (Chrome with the iPhone 13 profile; no WebKit here)
import { chromium, devices } from 'playwright-core'; import fs from 'node:fs';
const U = 'http://localhost:8765', OUT = process.argv[2] || '/tmp/shots13', KEY = 'vegas-games-demo-v2';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (d ? ' — ' + d : '')); };
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const post = async (p, body, t) => (await (await fetch(U + p, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: 'Bearer ' + t } : {}), Origin: 'http://localhost:8766' }, body: JSON.stringify(body) })).json());
const sfx = Date.now().toString(36).slice(-5);
const reg = async u => (await post('/api/play', { a: 'register', username: u, email: u + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' })).token;
const at = (await post('/api/admin', { a: 'login', username: 'e2eowner', password: 'Owner123x' })).token;
const IPH = devices['iPhone 13'];
const init = (c, extra = {}) => c.addInitScript(([k, ex]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify({ settings: { motionV: 2, sound: false, speed: 1, ...ex.settings }, tut: 1, guest: { demo: 5000, favorites: [] }, ...(ex.token ? { token: ex.token } : {}) })); localStorage.setItem('vg-tut', '1'); localStorage.setItem('vg-daily-seen', new Date().toDateString()); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); if (ex.bet) localStorage.setItem('vg-bet', ex.bet); }, [KEY, extra]);
const closeModals = p => p.evaluate(() => document.querySelectorAll('.modal [data-x], .modal .x').forEach(x => x.click()));
const idle = async (p, ms = 20000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await p.evaluate(() => document.querySelector('[data-spin]')?.dataset.art === 'spin')) return true; await p.waitForTimeout(40); } return false; };

// ---------- 1. exit from Real: signed-out player → Real → sign in → back in the game, then leave
console.log('\n# 1. Exit from Real');
for (const [how, sel] of [['Back arrow', '.g-bar [data-home]'], ['Home', '.util2 [data-home]'], ['Menu → Lobby', '[data-settings]']]) for (const state of ['idle', 'spinning', 'x2', 'autoplay']) {
  const u = 'x' + how[0] + state.slice(0, 2) + sfx; await reg(u);
  const c = await b.newContext(IPH); await init(c); const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(U + '/#/'); await p.waitForTimeout(900); await closeModals(p);
  await p.locator('a[href="#/game/royal-crown-40"]').first().click(); await p.waitForTimeout(900);
  await p.tap('[data-mode=real]'); await p.waitForURL(/#\/auth/);
  await p.fill('input[name=username], #lu, input[autocomplete=username]', u); await p.fill('input[type=password]', 'Secret123');
  await p.locator('form [type=submit]').click(); await p.waitForURL(/#\/game\/royal-crown-40/); await p.waitForTimeout(1200); await closeModals(p);
  if (await p.evaluate(() => document.querySelector('.mode').dataset.m) !== 'real') await p.tap('[data-mode=real]');
  const h0 = (await post('/api/play', { a: 'history', kind: 'spins' }, (await p.evaluate(k => JSON.parse(localStorage.getItem(k)).token, KEY)))).rows?.length || 0;
  const tok = await p.evaluate(k => JSON.parse(localStorage.getItem(k)).token, KEY);
  if (state === 'spinning') { await p.route('**/api/play', async r => { if (r.request().postDataJSON()?.a === 'spin') await new Promise(z => setTimeout(z, 1800)); return r.continue(); }); await p.tap('[data-spin]'); await p.waitForTimeout(300); }
  if (state === 'x2') { for (let i = 0; i < 40 && await p.evaluate(() => document.querySelector('[data-right]').dataset.art) !== 'x2'; i++) { await p.tap('[data-spin]'); await idle(p); await p.waitForTimeout(250); for (let k = 0; k < 10 && await p.locator('.bigwin2').isVisible().catch(() => false); k++) { await p.mouse.click(10, 300); await p.waitForTimeout(300); } } }
  if (state === 'autoplay') { await p.tap('[data-auto]'); await p.waitForTimeout(300); await p.locator('.vopt[data-n="10"]').click(); await p.waitForTimeout(700); }
  const before = await p.evaluate(() => ({ hash: location.hash, x2: document.querySelector('[data-right]')?.dataset.art }));
  await p.tap(sel);
  if (how.startsWith('Menu')) { await p.waitForSelector('.setbox [data-s-go="#/"]', { timeout: 3000 }); await p.locator('.setbox [data-s-go="#/"]').click(); }
  await p.waitForTimeout(3500);                         // long enough for a late spin answer to arrive
  const after = await p.evaluate(() => ({ hash: location.hash, game: !!document.querySelector('section.game') }));
  const h1 = (await post('/api/play', { a: 'history', kind: 'spins' }, tok)).rows?.length || 0;
  const acc = (await post('/api/play', { a: 'me' }, tok)).account;
  const shown = await p.evaluate(() => document.querySelector('[data-topbal]')?.textContent);
  const eur = n => '€' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const okExit = !after.game && after.hash === '#/';
  ok(okExit, `${how}, Real, ${state}: leaves to the lobby and stays there`, `${before.hash} → ${after.hash}${state === 'x2' ? ` (x2 was ${before.x2})` : ''}`);
  if (state === 'spinning') ok(h1 === h0 + 1 && shown === eur(acc.total), `${how}, spinning: the accepted round settled once, lobby balance = server`, `${h0}→${h1} rounds, ${shown} vs ${eur(acc.total)}`);
  if (state === 'autoplay') { const n1 = h1; await p.waitForTimeout(2500); const n2 = (await post('/api/play', { a: 'history', kind: 'spins' }, tok)).rows?.length || 0; ok(n2 === n1, `${how}, autoplay: no spins after leaving`, `${n1} → ${n2}`); }
  if (how === 'Back arrow' && state === 'idle') {
    await p.locator('a[href="#/game/royal-crown-40"]').first().click(); await p.waitForTimeout(1200);
    ok(await p.evaluate(() => !!document.querySelector('section.game')), 'coming back from the lobby opens the game again');
    await p.tap('.g-bar [data-home]'); await p.waitForTimeout(800);
    ok(await p.evaluate(() => location.hash === '#/' && !document.querySelector('section.game')), 'and it can be left again');
    await p.goBack(); await p.waitForTimeout(800);
    ok(!/#\/auth/.test(await p.evaluate(() => location.hash)), 'system Back never lands on the sign-in page that forwards into the game', await p.evaluate(() => location.hash));
  }
  if (errs.length) ok(false, 'page errors', errs.join('; '));
  await c.close();
}
// Menu opens at the first tap and offers destinations
{
  const c = await b.newContext(IPH); await init(c); const p = await c.newPage(); await p.goto(U + '/#/game/royal-crown-40?demo'); await p.waitForTimeout(1200); await closeModals(p);
  await p.tap('[data-settings]'); await p.waitForTimeout(400);
  const d = await p.$$eval('.setbox [data-s-go]', bs => bs.map(x => x.textContent));
  ok(d.length === 5, 'Menu opens at the first tap and lists destinations', d.join(', '));
  await p.screenshot({ path: `${OUT}/menu-destinations.png` }); await c.close();
}

// ---------- 2. Demo vs Real stop profile per speed
console.log('\n# 2. Stop timing');
const tReal = await reg('tm' + sfx); await post('/api/admin', { a: 'adjust', id: 'tm' + sfx, field: 'freeSpins', delta: 40, reason: 't' }, at);
const rows = [];
async function timing(mode, speed, useFree, n = 4) {
  const c = await b.newContext(IPH); await init(c, { token: mode === 'real' ? tReal : null, settings: { speed, useFree } }); const p = await c.newPage();
  await p.goto(U + `/#/game/royal-crown-40${mode === 'demo' ? '?demo' : ''}`); await p.waitForTimeout(1300); await closeModals(p);
  if (mode === 'real') await p.tap('[data-mode=real]');
  const out = [];
  for (let i = 0; i < n; i++) {
    await p.evaluate(() => { window.__reelLog.length = 0; window.__press = performance.now(); window.__first = null; const s0 = [...document.querySelectorAll('[data-strip]')].map(s => s.style.transform); (function f() { if (window.__first) return; const s1 = [...document.querySelectorAll('[data-strip]')].map(s => s.style.transform); if (s1.some((v, i) => v !== s0[i])) window.__first = performance.now(); else requestAnimationFrame(f); })(); });
    let tSent = 0, tGot = 0; const onReq = r => { if (r.url().endsWith('/api/play') && r.postDataJSON()?.a === 'spin') tSent = Date.now(); }, onRes = r => { if (r.url().endsWith('/api/play') && r.request().postDataJSON()?.a === 'spin') tGot = Date.now(); };
    p.on('request', onReq); p.on('response', onRes);
    await p.tap('[data-spin]'); await idle(p); await p.waitForTimeout(150);
    p.off('request', onReq); p.off('response', onRes);
    const L = await p.evaluate(() => ({ log: window.__reelLog, press: window.__press, first: window.__first }));
    const st = L.log.find(e => e.type === 'start'), res = L.log.find(e => e.type === 'result'), brakes = L.log.filter(e => e.type === 'brake'), stops = L.log.filter(e => e.type === 'stop');
    out.push({ first: Math.round(L.first - L.press), result: Math.round(res.t - L.press), brake1: Math.round(brakes[0].t - L.press), lastStop: Math.round(stops.at(-1).t - L.press), gaps: stops.slice(1).map((s, k) => Math.round(s.t - stops[k].t)), net: mode === 'real' ? tGot - tSent : 0 });
    for (let k = 0; k < 10 && await p.locator('.bigwin2').isVisible().catch(() => false); k++) { await p.mouse.click(10, 300); await p.waitForTimeout(250); }
    await p.waitForTimeout(200);
  }
  await c.close(); return out;
}
const med = a => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
for (const speed of [1, 2, 3]) {
  const d = await timing('demo', speed, false), r = await timing('real', speed, false), f = await timing('real', speed, true, 3);
  for (const [lab, x] of [['Demo', d], ['Real paid', r], ['Real free spins', f]]) rows.push({ speed: ['', '>', '>>', '>>>'][speed], run: lab, first: med(x.map(y => y.first)), result: med(x.map(y => y.result)), brake1: med(x.map(y => y.brake1)), lastStop: med(x.map(y => y.lastStop)), gaps: x[0].gaps.join('/'), net: med(x.map(y => y.net)) });
  const ls = run => rows.find(z => z.speed === ['', '>', '>>', '>>>'][speed] && z.run === run).lastStop;
  ok(Math.abs(ls('Real paid') - ls('Demo')) <= 60 && Math.abs(ls('Real free spins') - ls('Demo')) <= 60, `${['', '>', '>>', '>>>'][speed]}: last reel stops at the Demo time in Real (paid and free spins)`, `Demo ${ls('Demo')} ms, Real ${ls('Real paid')} ms, Real FS ${ls('Real free spins')} ms`);
}
console.table(rows); fs.writeFileSync(`${OUT}/timing.json`, JSON.stringify(rows, null, 1));
// late answer (1.5 s): reels keep moving, first brake right after the answer, same gaps as Demo
{
  const c = await b.newContext(IPH); await init(c, { token: tReal, settings: { speed: 1, useFree: false } }); const p = await c.newPage();
  await p.goto(U + '/#/game/royal-crown-40'); await p.waitForTimeout(1200); await closeModals(p); await p.tap('[data-mode=real]');
  await p.route('**/api/play', async r => { if (r.request().postDataJSON()?.a === 'spin') await new Promise(z => setTimeout(z, 1500)); return r.continue(); });
  await p.evaluate(() => { window.__reelLog.length = 0; window.__press = performance.now(); }); await p.tap('[data-spin]'); await idle(p);
  const L = await p.evaluate(() => ({ log: window.__reelLog, press: window.__press }));
  const res = L.log.find(e => e.type === 'result'), br = L.log.filter(e => e.type === 'brake'), sp = L.log.filter(e => e.type === 'stop');
  ok(br[0].t - res.t < 60 && sp.at(-1).t - res.t < 1100, 'late answer (1.5 s): first reel brakes right after the answer, all stopped within the Normal stagger', `answer ${Math.round(res.t - L.press)} ms, first brake +${Math.round(br[0].t - res.t)} ms, last stop +${Math.round(sp.at(-1).t - res.t)} ms`);
  await c.close();
}

// ---------- 3. stage stability: idle refreshes, win line cycling, x2 in and out
console.log('\n# 3. Stage stability');
for (const w of [360, 390, 430]) {
  const c = await b.newContext({ ...IPH, viewport: { width: w, height: Math.round(w * 2.165) } }); await init(c); const p = await c.newPage();
  await p.goto(U + '/#/game/royal-crown-40?demo'); await p.waitForTimeout(1400); await closeModals(p);
  await p.evaluate(async () => { const m = await import('/js/v2/index.js'); window.__vgFixture = { 'royal-crown-40': m.RULES['royal-crown-40'].fixtures.find(x => /adds lines/.test(x.name)) }; });
  const probe = () => p.evaluate(() => { const r = s => { const b = document.querySelector(s)?.getBoundingClientRect(); return b ? [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)].join(',') : '-'; }; return { logo: r('.g-logo img'), frame: r('.machine'), spin: r('[data-spin]'), speed: r('[data-speedbtn]') }; });
  const base = await probe();
  await p.tap('[data-spin]'); await idle(p); for (let k = 0; k < 10 && await p.locator('.bigwin2').isVisible().catch(() => false); k++) { await p.mouse.click(10, 300); await p.waitForTimeout(250); }
  const mut = await p.evaluate(async () => { const n = { rebuilt: 0 }; const mo = new MutationObserver(ms => ms.forEach(m => { if (m.type === 'childList' && m.target.closest('[data-qbets],[data-auto],[data-sound],[data-right],[data-spin],.machine .reel')) n.rebuilt++; })); mo.observe(document.querySelector('section.game'), { childList: true, subtree: true }); const pos = []; for (let i = 0; i < 60; i++) { const r = s => { const b = document.querySelector(s).getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)].join(','); }; pos.push(r('.g-logo img') + '|' + r('.machine') + '|' + r('[data-spin]') + '|' + r('[data-speedbtn]')); await new Promise(z => setTimeout(z, 100)); } mo.disconnect(); return { n: n.rebuilt, distinct: new Set(pos).size, msgs: document.querySelector('[data-msg]').textContent }; });
  const win = await probe();
  ok(mut.distinct === 1 && JSON.stringify(win) === JSON.stringify(base), `${w}: logo, frame, Spin and speed hold still through 6 s of win lines`, `${mut.distinct} layout(s); ${JSON.stringify(win)}`);
  ok(mut.n === 0, `${w}: no control or reel is rebuilt while the win lines cycle`, `${mut.n} rebuilds`);
  ok(await p.evaluate(() => document.querySelectorAll('.sym.win').length > 0 && !!document.querySelector('[data-lines] *')), `${w}: winning symbols and the line stay visible`);
  await p.screenshot({ path: `${OUT}/${w}-win-x2.png` });
  await p.tap('[data-right]'); await p.waitForSelector('.gamble .gamts'); await p.waitForTimeout(400);
  await p.screenshot({ path: `${OUT}/${w}-gamble.png` });
  await p.locator('[data-take]').click(); await p.waitForTimeout(900);
  const back = await probe();
  ok(JSON.stringify(back) === JSON.stringify(base), `${w}: same positions after the gamble screen closes`, JSON.stringify(back));
  await c.close();
}

// ---------- 4. alignment and stake text
console.log('\n# 4. Alignment');
for (const w of [360, 390, 430]) for (const bet of ['100', '50', '2', '0.5']) {
  const c = await b.newContext({ ...IPH, viewport: { width: w, height: Math.round(w * 2.165) } }); await init(c, { bet }); const p = await c.newPage();
  await p.goto(U + '/#/game/royal-crown-40?demo'); await p.waitForTimeout(1300); await closeModals(p);
  const g = await p.evaluate(() => {
    const cx = e => { const b = e.getBoundingClientRect(); return b.left + b.width / 2; };
    const axis = cx(document.querySelector('[data-spin]'));
    const off = s => Math.round((cx(document.querySelector(s)) - axis) * 10) / 10;
    const stakes = [...document.querySelectorAll('[data-stake]')].map(bt => { const r = bt.getBoundingClientRect(), tb = bt.querySelector('b').getBoundingClientRect(), ts = bt.querySelector('small').getBoundingClientRect(); return { v: bt.dataset.stake, sel: bt.getAttribute('aria-pressed') === 'true', inside: tb.left >= r.left + 1 && tb.right <= r.right - 1 && ts.left >= r.left + 1 && ts.right <= r.right - 1, centred: Math.abs((tb.left + tb.right) / 2 - (r.left + r.right) / 2) < 1.5, twoLines: ts.top >= tb.bottom - 1 }; });
    return { logo: off('.g-logo img'), frame: off('.machine'), mode: off('.mode'), speedBtn: off('[data-speedbtn]'), speedArt: off('[data-speedbtn] img'), stakes };
  });
  const sel = g.stakes.find(s => s.sel);
  if (bet === '100') ok([g.logo, g.frame, g.mode, g.speedBtn, g.speedArt].every(v => Math.abs(v) <= 1), `${w}: logo, frame, Demo/Real and speed (button and art) on the Spin axis`, JSON.stringify({ logo: g.logo, frame: g.frame, mode: g.mode, speedBtn: g.speedBtn, speedArt: g.speedArt }));
  ok(g.stakes.every(s => s.inside && s.centred && s.twoLines), `${w}: stake ${bet} selected — every amount and "STAKE €" centred on two lines inside its frame`, g.stakes.map(s => s.v + (s.sel ? '✓' : '') + (s.inside && s.centred ? '' : '✗')).join(' '));
  if (bet === '100' || bet === '50') await p.screenshot({ path: `${OUT}/${w}-stake-${bet}.png` });
  // speed: same width and centre in > >> >>>, and coins → x2 does not move Spin or speed
  if (bet === '100') {
    const ws = []; for (let i = 0; i < 3; i++) { ws.push(await p.evaluate(() => { const b = document.querySelector('[data-speedbtn]').getBoundingClientRect(), im = document.querySelector('[data-speedbtn] img').getBoundingClientRect(); return [Math.round(b.width), Math.round(b.left + b.width / 2), Math.round(im.left + im.width / 2)].join('/'); })); await p.tap('[data-speedbtn]'); await p.waitForTimeout(100); }
    ok(new Set(ws).size === 1, `${w}: > >> >>> keep width and centre`, ws.join(' '));
  }
  await c.close();
}
console.log(`\n${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
