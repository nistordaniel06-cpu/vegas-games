// r36.59: the reactions (emoji) button of the live tables covers nothing: on a phone (398×770, 375×600) and a computer
// (1100×760), on Roulette, Blackjack, Game show, Lightning Baccarat and Casino Hold'em, nothing clickable lies under it
// and its tray opens on screen (Chrome emulation).
import { chromium } from 'playwright-core'; import './age-patch.mjs';
const BASE = 'http://localhost:8765';
const post = async (b, t) => (await fetch(BASE + '/api/play', { method: 'POST', headers: { 'content-type': 'application/json', ...(t ? { authorization: 'Bearer ' + t } : {}) }, body: JSON.stringify(b) })).json();
const tok = (await post({ a: 'register', username: 'rx' + Date.now() % 1e7, email: 'rx' + Date.now() % 1e7 + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' })).token;
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' }); const errs = [];
for (const vp of [{ width: 398, height: 770 }, { width: 375, height: 600 }, { width: 1100, height: 760 }]) {
  const ctx = await br.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: vp.width < 800, hasTouch: vp.width < 800 });
  await ctx.addInitScript(t => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ token: t, settings: { sound: false, lang: 'en', motionV: 2 }, tut: 1 })); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); }, tok);
  const P = await ctx.newPage(); P.on('pageerror', e => errs.push(e.message));
  for (const [g, id] of [['roulette', 'rl2'], ['blackjack', 'bj1'], ['wheel', 'wh1'], ['baccarat', 'ba3'], ['holdem', 'ch1']]) {
    await P.goto(`${BASE}/#/table/${g}?live=${id}`); await P.waitForSelector('.lv-rx-btn'); await P.waitForTimeout(1800);
    const r = await P.evaluate(() => {
      const b = document.querySelector('.lv-rx-btn'), br = b.getBoundingClientRect(), cx = br.left + br.width / 2, cy = br.top + br.height / 2;
      // anything interactive or text under the button's corners/centre (other than the players row and the button itself)?
      const hits = [];
      for (const [x, y] of [[cx, cy], [br.left + 3, br.top + 3], [br.right - 3, br.bottom - 3], [br.left + 3, br.bottom - 3], [br.right - 3, br.top + 3]]) {
        b.parentElement.style.visibility = 'hidden'; const el = document.elementFromPoint(x, y); b.parentElement.style.visibility = '';
        if (el && !el.closest('.lv-pl,.rl-seats') && el.closest('button,a,[data-spot],input,.lx-spot,.pc,.lv-bar,.lb-strip,.wh-slot,.rb-n,.rl-tot')) hits.push(el.className || el.tagName);
      }
      return { top: b.closest('.lv-rx').classList.contains('rx-at'), hits };
    });
    ok(r.top && !r.hits.length, `${vp.width}x${vp.height} ${g}: the button sits beside the players / under the name bar, over nothing`, JSON.stringify(r));
    await P.click('.lv-rx-btn'); await P.waitForTimeout(200);
    const t = await P.evaluate(() => { const r = document.querySelector('.lv-rx-tray').getBoundingClientRect(); return r.top >= 0 && r.right <= innerWidth + 1 && r.left >= 0; });
    ok(t, `${vp.width}x${vp.height} ${g}: the tray opens on screen`);
  }
  await ctx.close();
}
ok(!errs.length, 'no page errors', errs.join(' | ')); await br.close(); console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
