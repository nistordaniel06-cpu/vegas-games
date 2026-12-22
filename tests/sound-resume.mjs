// r36.5: sound comes back after the player leaves the app (home screen, another app, screen off) and returns.
// Chrome emulation (Pixel 7) with autoplay allowed; leaving the app is simulated by switching document.hidden and
// firing visibilitychange. Not listened to: the checks read the audio context state, its clock and the music scheduler.
import { chromium, devices } from 'playwright-core'; import './age-patch.mjs';
const BASE = process.argv[2] || 'http://localhost:8765', KEY = 'vegas-games-demo-v2';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
async function open(sound) {
  const ctx = await br.newContext(devices['Pixel 7']);
  await ctx.addInitScript(([k, snd]) => { localStorage.setItem(k, JSON.stringify({ settings: { sound: snd, music: true, lang: 'en', motionV: 2 }, tut: 1 })); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10));
    let hid = false; Object.defineProperty(document, 'hidden', { get: () => hid, configurable: true }); Object.defineProperty(document, 'visibilityState', { get: () => hid ? 'hidden' : 'visible', configurable: true });
    window.__setHidden = h => { hid = h; document.dispatchEvent(new Event('visibilitychange')); }; }, [KEY, sound]);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE + '/#/game/blazing-sevens'); await p.waitForSelector('[data-spin]', { timeout: 20000 }); await p.waitForTimeout(1200);
  await p.tap('.g-body .status'); await p.waitForTimeout(600);
  return { ctx, p, errs };
}
const info = p => p.evaluate(async () => { const m = await import('/js/sound.js'), c = m._audioCtx(), t0 = c ? c.currentTime : 0; await new Promise(r => setTimeout(r, 400)); return { ...m.audioInfo(), ticking: c ? c.currentTime > t0 + 0.2 : false }; });
const leave = (p, h) => p.evaluate(h => window.__setHidden(h), h);
{
  const { ctx, p, errs } = await open(true);
  let i = await info(p);
  ok(i.state === 'running' && i.music && i.ticking, 'in the game: sound running, music playing', JSON.stringify(i));
  await leave(p, true); await p.waitForTimeout(500); i = await info(p);
  ok(i.state === 'suspended' && !i.music, 'leaving the app pauses sound and music', JSON.stringify(i));
  await leave(p, false); await p.waitForTimeout(700); i = await info(p);
  ok(i.state === 'running' && i.music && i.ticking, 'coming back: sound and music play again without a tap', JSON.stringify(i));
  for (let k = 0; k < 3; k++) { await leave(p, true); await p.waitForTimeout(300); await leave(p, false); await p.waitForTimeout(500); }
  i = await info(p); ok(i.state === 'running' && i.music, 'still fine after leaving and coming back 3 more times', JSON.stringify(i));
  // the phone stops audio while the app is open (a call, another app taking the sound): the next tap brings it back
  await p.evaluate(async () => (await import('/js/sound.js'))._audioCtx().suspend()); await p.waitForTimeout(300);
  i = await info(p); ok(i.state === 'suspended', '(phone stopped the sound while the app was open)', JSON.stringify(i));
  await p.tap('.g-body .status'); await p.waitForTimeout(700); i = await info(p);
  ok(i.state === 'running' && i.music && i.ticking, 'the next tap brings sound and music back', JSON.stringify(i));
  // the phone closed the audio entirely: the next tap builds a new one
  await p.evaluate(async () => (await import('/js/sound.js'))._audioCtx().close()); await p.waitForTimeout(300);
  await p.tap('.g-body .status'); await p.waitForTimeout(900); i = await info(p);
  ok(i.state === 'running' && i.music && i.ticking, 'after the phone closed the audio, a tap starts a new one with music', JSON.stringify(i));
  await p.tap('[data-spin]'); await p.waitForTimeout(3500);
  ok(!errs.length, 'a spin after all that: no page errors', errs.join('|'));
  await ctx.close();
}
{
  const { ctx, p, errs } = await open(false);
  await leave(p, true); await p.waitForTimeout(300); await leave(p, false); await p.waitForTimeout(600);
  const i = await info(p); ok(!i.music, 'with sound off, coming back does not start music', JSON.stringify(i));
  ok(!errs.length, 'sound off: no page errors', errs.join('|'));
  await ctx.close();
}
await br.close();
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
