// r36.3: the quick-stake row under the reels holds every stake of the slot and scrolls left/right with a swipe.
// Chrome emulation only (Pixel 7 + a wide 720 px phone profile); a finger swipe is sent as CDP touch events.
import { chromium, devices } from 'playwright-core'; import './age-patch.mjs';
const BASE = process.argv[2] || 'http://localhost:8765';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const profiles = [['Pixel 7', devices['Pixel 7']], ['wide phone 720', { ...devices['Pixel 7'], viewport: { width: 720, height: 1560 }, deviceScaleFactor: 1.5 }]];
for (const [name, dev] of profiles) {
  for (const startBet of ['0.2', '50']) {
    const ctx = await br.newContext(dev); const errs = [];
    await ctx.addInitScript(b => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ settings: { sound: false, lang: 'en', motionV: 2 }, tut: 1 })); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); localStorage.setItem('vg-bet', b); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); }, startBet);
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.goto(BASE + '/#/game/blazing-sevens'); await p.waitForSelector('[data-qbets] button', { timeout: 20000 }); await p.waitForTimeout(1200);
    const T = `${name}, start €${startBet}:`;
    const m = () => p.evaluate(() => { const r = document.querySelector('[data-qbets]'), rr = r.getBoundingClientRect(); const bs = [...r.querySelectorAll('button')];
      const vis = bs.filter(b => { const x = b.getBoundingClientRect(); return x.left >= rr.left - 1 && x.right <= rr.right + 1; }).map(b => +b.dataset.stake);
      const sel = r.querySelector('[aria-pressed=true]'), sr = sel.getBoundingClientRect();
      return { n: bs.length, sl: Math.round(r.scrollLeft), max: r.scrollWidth - r.clientWidth, vis, sel: +sel.dataset.stake, selIn: sr.left >= rr.left - 1 && sr.right <= rr.right + 1, cls: r.className, h: Math.round(bs[0].getBoundingClientRect().height), bw: Math.round(bs[0].getBoundingClientRect().width), rw: Math.round(rr.width), docW: document.documentElement.scrollWidth, vw: innerWidth }; });
    let s = await m();
    ok(s.n === 10, `${T} the row holds every stake of the slot (€0.20–€100)`, s.n);
    ok(s.vis.length === 5, `${T} five stakes fully visible at a time`, JSON.stringify(s.vis));
    ok(s.max > 0, `${T} the row can scroll sideways`, s.max);
    ok(s.selIn && s.sel === +startBet, `${T} the chosen stake is in view`, JSON.stringify(s));
    ok(s.docW <= s.vw, `${T} the page itself does not scroll sideways`, `${s.docW} > ${s.vw}`);
    ok(s.h >= 40, `${T} buttons keep their height`, s.h);
    if (startBet === '0.2') ok(s.sl === 0 && /more-r/.test(s.cls) && !/more-l/.test(s.cls), `${T} starts at the left with a hint on the right`, JSON.stringify(s));
    // a real swipe to the left (finger moves right→left) through CDP
    const box = await p.locator('[data-qbets]').boundingBox(); const cdp = await ctx.newCDPSession(p);
    const swipe = async (x0, dx) => { const y = Math.round(box.y + box.height / 2), n = 14;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y }] });
      for (let i = 1; i <= n; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: Math.round(x0 + dx * i / n), y }] }); await p.waitForTimeout(16); }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
    await swipe(Math.round(box.x + box.width * 0.85), -Math.round(box.width * 0.7));
    await p.waitForTimeout(900);
    const s2 = await m();
    if (startBet === '0.2') ok(s2.sl > s.sl + 40 && s2.vis.some(v => v >= 10), `${T} a swipe shows the higher stakes`, JSON.stringify(s2));
    ok(s2.sl % 1 === 0 && s2.vis.length === 5, `${T} after the swipe it snaps to whole buttons`, JSON.stringify(s2.vis));
    // the row is not pulled back by the jackpot refresh (render every 5 s)
    await p.waitForTimeout(6000); const s3 = await m();
    ok(Math.abs(s3.sl - s2.sl) <= 2, `${T} the scroll position stays while nothing is chosen`, `${s2.sl} → ${s3.sl}`);
    // tap the highest visible stake → it becomes the stake and moves to the middle
    const pick = Math.max(...s3.vis); await p.tap(`[data-qbets] [data-stake="${pick}"]`); await p.waitForTimeout(900);
    const s4 = await m(); const stored = await p.evaluate(() => localStorage.getItem('vg-bet'));
    ok(s4.sel === pick && +stored === pick && s4.selIn, `${T} tapping €${pick} picks it and keeps it in view`, JSON.stringify(s4) + ' ' + stored);
    // swipe back to the start
    for (let k = 0; k < 6 && (await m()).sl > 0; k++) { await swipe(Math.round(box.x + box.width * 0.1), Math.round(box.width * 0.6)); await p.waitForTimeout(600); }   // stop at the start: desktop Chrome emulation turns an overscroll into 'back'
    await p.waitForTimeout(600); const s5 = await m();
    ok(s5.sl === 0 && s5.vis.includes(0.2), `${T} swiping back reaches €0.20`, JSON.stringify(s5));
    // the stake window still works and centres its choice in the row
    await p.tap('[data-qbets] [data-stake="0.2"]'); await p.waitForTimeout(400);
    await p.screenshot({ path: `/tmp/stake-scroll-${name.replace(/\W+/g, '')}-${startBet}.png` });
    ok(!errs.length, `${T} no page errors`, errs.join('|'));
    await ctx.close();
  }
}
await br.close();
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
