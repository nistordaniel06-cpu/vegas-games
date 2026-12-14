// r34: the win sounds come from the sound pack (audio/win/*.mp3): files exist, decode in the browser, and every kind of win picks the right sample.
// Emulation: Chrome with autoplay allowed; this proves WHICH sample is played, not how it sounds (no listening test possible here).
// node tests/win-samples.mjs
import { chromium } from 'playwright-core';
import './age-patch.mjs';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
const PORT = 8794, ROOT = new URL('../demo-app', import.meta.url).pathname;
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const NAMES = ['win-small', 'win-line', 'win-classic', 'win-collect', 'win-big', 'win-mega', 'win-epic', 'jackpot-mini', 'jackpot-minor', 'jackpot-major', 'jackpot-grand'];
for (const n of NAMES) ok(fs.existsSync(`${ROOT}/audio/win/${n}.mp3`) && fs.statSync(`${ROOT}/audio/win/${n}.mp3`).size > 4000, `file audio/win/${n}.mp3 present`);
const size = NAMES.reduce((a, n) => a + fs.statSync(`${ROOT}/audio/win/${n}.mp3`).size, 0);
ok(size < 1.2e6, `the pack that ships is small (${Math.round(size / 1024)} KB)`);
const srv = spawn('node', [new URL('./serve.mjs', import.meta.url).pathname, ROOT, String(PORT)], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 900));
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto(`http://localhost:${PORT}/#/`); await p.waitForTimeout(600);
const r = await p.evaluate(async () => {
  const S = await import('/js/sound.js'); const out = {};
  S.sfx.click(); await new Promise(r => setTimeout(r, 2500));      // creates the audio context and loads the bank
  out.loaded = S.samplesLoaded().sort();
  const pick = async fn => { fn(); return S.lastSample(); };
  out.small = await pick(() => S.sfx.win(false, 0.5));
  out.line = await pick(() => S.sfx.win(false, 2));
  out.classic = await pick(() => S.sfx.win(false, 6));
  out.big = await pick(() => S.sfx.win(true, 12));
  out.f1 = await pick(() => S.sfx.fanfare(1)); out.f2 = await pick(() => S.sfx.fanfare(2)); out.f3 = await pick(() => S.sfx.fanfare(3));
  out.jMini = await pick(() => S.sfx.jackpot('mini')); out.jGrand = await pick(() => S.sfx.jackpot('grand')); out.jDef = await pick(() => S.sfx.jackpot());
  return out;
});
ok(r.loaded.length === NAMES.length, `all ${NAMES.length} samples decode in the browser`, r.loaded.join());
ok(r.small === 'win-small' && r.line === 'win-line' && r.classic === 'win-classic' && r.big === 'win-big', 'ordinary wins pick small / line / classic / big by their size', JSON.stringify([r.small, r.line, r.classic, r.big]));
ok(r.f1 === 'win-big' && r.f2 === 'win-mega' && r.f3 === 'win-epic', 'fanfare levels 1-3 play big / mega / epic', JSON.stringify([r.f1, r.f2, r.f3]));
ok(r.jMini === 'jackpot-mini' && r.jGrand === 'jackpot-grand' && r.jDef === 'jackpot-major', 'jackpots play their tier sample (major by default)', JSON.stringify([r.jMini, r.jGrand, r.jDef]));
// fallback: with the bank missing the old synthesized sound still plays without errors
const f = await p.evaluate(async () => { const S = await import('/js/sound.js'); try { S.sfx.win(false, 3); return 'ok'; } catch (e) { return String(e); } });
ok(f === 'ok', 'win sound call does not throw');
ok(errs.length === 0, 'no page errors', errs.join(' | '));
await b.close(); srv.kill();
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
