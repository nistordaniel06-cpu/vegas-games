// Step 3 integration: the five engine5 games in the real game screen (Practice mode, Chrome with an iPhone profile, emulation only).
// node tests/engine5-step3.mjs [outDir]
import { chromium, devices } from 'playwright-core';
import './age-patch.mjs';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { playRound } from '../demo-app/js/v2/index.js';
import { GAME_IDS } from '../demo-app/js/engine5/index.js';
const OUT = process.argv[2] || '/tmp/out/s3', PORT = 8792, U = `http://localhost:${PORT}`, KEY = 'vegas-games-demo-v2';
fs.mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (d ? ' — ' + d : '')); };
const srv = spawn('node', [new URL('./serve.mjs', import.meta.url).pathname, new URL('../demo-app', import.meta.url).pathname, String(PORT)], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 900));
// find rounds that show every kind of step
const HD = r => r.steps.some(s => s.type === 'hold'), FT = r => r.steps.some(s => s.type === 'feature'), want = { 'vegas-golden-bells-10': HD, 'vegas-golden-bells-6': HD, 'vegas-last-midnight': FT, 'vegas-cherry-tide': r => r.steps.some(s => s.type === 'tide'), 'vegas-jungle-slice': FT, 'vegas-neon-pulse': r => r.steps[0].pulse != null && r.total > 0, 'vegas-chilli-rush': FT, 'vegas-ruby-beat': r => r.steps[0].beat === 1, 'vegas-lemon-flare': r => r.steps.length > 1, 'vegas-plume-of-dawn': FT, 'vegas-cobalt-crater': FT, 'vegas-amethyst-court': FT, 'vegas-crimson-belfry': r => r.steps.some(s => s.type === 'strike'), 'vegas-sevens-ladder-5': r => !!r.steps[0].ladder, 'vegas-royal-fruits-20': r => !!r.steps[0].expanded, 'vegas-harbour-catch': FT, 'vegas-temple-fall': FT, 'vegas-wild-safari': FT, 'vegas-cash-vault': r => !!r.feature, 'vegas-rolling-ways': FT, 'vegas-gold-train': FT, 'vegas-night-howl': FT, 'vegas-mask-thief-20': FT, 'vegas-tower-climb-20': FT, 'vegas-mine-cart-20': r => r.steps.some(s => s.type === 'lock'), 'vegas-gold-magnet-25': r => r.steps.some(s => s.type === 'lock'), 'vegas-treasure-dig-25': r => r.steps.some(s => s.type === 'dig'), 'vegas-twin-tables-10': r => !!r.steps[0].morph, 'vegas-ring-of-sevens-5': r => r.steps.length > 1, 'vegas-sugar-trail': FT, 'vegas-honey-hive': FT, 'vegas-four-corners-20': r => !!r.steps[0].note, 'vegas-blue-diamonds-5': r => !!r.steps[0].note, 'vegas-pharaoh-gate-20': FT, 'vegas-amazon-drum-20': FT, 'vegas-giant-harvest-40': r => !!r.steps[0].giants, 'vegas-dice-sum-10': r => !!r.steps[0].sumx, 'vegas-twin-crowns-10': r => !!r.steps[0].morph, 'vegas-kings-row-20': r => !!r.steps[0].morph, 'vegas-two-way-stars-20': FT, 'vegas-lucky-hold-10': r => r.steps.some(s => s.lock), 'vegas-alley-cats-20': FT, 'vegas-gem-quake': FT, 'vegas-crown-deal-10': r => r.steps.length === 1 && !r.feature, 'vegas-hot-six-40': r => r.steps.length === 1, 'vegas-cash-ringer-20': r => r.steps.length === 1, 'vegas-streak-sevens-5': r => r.steps.length > 1, 'vegas-bonanza': FT, 'vegas-olimp-gates': FT, 'vegas-pirate-choice-20': r => r.done === false ? false : r.total > 2, 'vegas-dragon-coins-20': HD, 'vegas-joker-reels-5': r => r.steps.length > 1, 'vegas-hot-chilli-30': FT, 'vegas-desert-queen-20': FT, 'vegas-star-signs-20': FT, 'vegas-splash-fruits-20': r => !!r.steps[0].morph, 'vegas-ways-27': r => !!r.steps[0].fullx, 'vegas-lunar-pearl': FT, 'vegas-sapphire-noon': FT, 'vegas-royal-gambit': FT, 'vegas-solar-roar': FT, 'vegas-ember-codex': FT, 'vegas-dune-clock': FT, 'vegas-oath-of-steel': FT, 'vegas-clover-forge': FT, 'vegas-ruby-trio-5': r => !!r.steps[0].fullx, 'vegas-stacked-sevens-40': r => !!r.steps[0].stacked, 'vegas-royal-stacks-100': r => !!r.steps[0].stacked, 'vegas-star-return-10': r => r.steps.length > 1, 'vegas-retro-bars-1': r => r.steps.length > 1, 'vegas-lucky-dice-20': r => r.steps.length > 1, 'vegas-fortune-wheel-10': r => r.steps.length > 1, 'vegas-horseshoe-30': FT, 'vegas-rose-bazaar': FT, 'vegas-onyx-avenue': r => r.steps.length > 1, 'vegas-comet-atlas': FT, 'vegas-raven-prism': FT, 'vegas-golden-clover-20': HD, 'vegas-golden-clover-100': HD, 'vegas-final-whistle': HD, 'vegas-frost-vault': FT, 'vegas-magma-grove': FT, 'vegas-velvet-orbit': FT, 'vegas-golden-bells-20': r => r.steps.some(s => s.type === 'hold'), 'vegas-golden-bells-100': r => r.steps.some(s => s.type === 'hold'), 'vegas-golden-clover-40': r => r.steps.some(s => s.type === 'hold'), 'vegas-golden-bells-40': r => r.steps.some(s => s.type === 'hold'), 'shining-vegas-10': r => r.steps[0].expanded?.length, 'burning-hot-vegas': r => r.steps[0].expanded?.length, 'burning-vegas-20': r => r.steps[0].expanded?.length, 'burning-vegas-40': r => r.steps[0].expanded?.length, 'burning-vegas-100': r => r.steps[0].expanded?.length, 'golden-book': r => r.steps.some(s => s.type === 'feature'), 'blazing-fruits': r => r.total > 0, 'regal-crown': r => r.steps[0].expanded?.length, 'crown-bell-link-40': r => r.steps.some(s => s.type === 'collect'), 'sweet-tumble': r => r.steps.some(s => s.type === 'meter') };
const rounds = {};
for (const id of GAME_IDS) { for (let i = 0; i < 400000 && !rounds[id]; i++) { const r = playRound(id, 1, Math.random, { k: 1 }); if (want[id](r)) rounds[id] = r; } ok(!!rounds[id], `${id}: found a round with its feature`, rounds[id] ? `${rounds[id].steps.length} steps, total ${rounds[id].total}` : ''); }
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const c = await b.newContext({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 } });
await c.addInitScript(([k, r]) => { localStorage.setItem(k, JSON.stringify({ settings: { motion: 'system', motionV: 2, speed: 3, sound: true }, tut: 1, guest: { demo: 5000, favorites: [] } })); localStorage.setItem('vg-tut', '1'); window.__vgRound = r; }, [KEY, rounds]);
const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(U + '/#/slots'); await p.waitForTimeout(1500);
for (const id of GAME_IDS) { await p.evaluate(id => document.querySelector(`a[href="#/game/${id}"]`)?.scrollIntoView({ block: 'center' }), id); await p.waitForTimeout(500); }
const tiles = await p.evaluate(ids => ids.map(id => { const a = document.querySelector(`a[href="#/game/${id}"]`); const im = a?.querySelector('img'); return { id, found: !!a, img: !!im && im.complete && im.naturalWidth > 0 }; }), GAME_IDS);
for (const t of tiles) ok(t.found && t.img, `lobby: ${t.id} tile with its cover`, JSON.stringify(t));
await p.screenshot({ path: `${OUT}/lobby.png` });
for (const id of GAME_IDS) {
  await p.goto(U + `/#/game/${id}?demo`); await p.waitForTimeout(1600);
  await p.evaluate(() => document.querySelectorAll('.modal [data-x], .modal .x, .modal [data-close]').forEach(x => x.click())); await p.waitForTimeout(300);
  const art = await p.evaluate(() => [...document.querySelectorAll('.sym img')].filter(i => i.offsetParent).map(i => i.complete && i.naturalWidth > 0));
  ok(art.length > 0 && art.every(Boolean), `${id}: reel art loaded`, `${art.length} images`);
  const before = await p.evaluate(() => document.querySelector('[data-bal], .bal b')?.textContent);
  await p.click('[data-spin]');
  const shots = Math.min(5, Math.max(2, rounds[id].steps.length));
  for (let i = 0; i < shots; i++) { await p.waitForTimeout(rounds[id].steps.length > 10 ? 900 : 700); if (i === 1 || i === shots - 1) await p.screenshot({ path: `${OUT}/${id}-${i}.png` }); }
  // wait until the round is over (spin button usable again)
  await p.waitForFunction(() => { const s = document.querySelector('[data-spin]'); return s && !s.classList.contains('busy') && !document.querySelector('.holdboard'); }, null, { timeout: 60000 }).catch(() => {});
  await p.waitForTimeout(2500);
  const msg = await p.evaluate(() => document.querySelector('[data-msg]')?.textContent);
  ok(await p.evaluate(async id => (await import('/js/sound.js')).activeTheme() === id, id), `${id}: its own sound theme is active in the game screen`);
  ok(!/undefined|NaN/.test(await p.evaluate(() => document.body.innerText)), `${id}: no "undefined"/"NaN" on screen`, msg);
  await p.screenshot({ path: `${OUT}/${id}-end.png` });
  if (id === 'sweet-tumble') {
    const buy = await p.$('[data-buy]'); ok(!!buy, 'sweet-tumble: Buy Bonus button is shown');
  }
  if (id !== 'sweet-tumble') ok(!(await p.$('[data-buy]')), `${id}: no Buy Bonus button`);
}
await p.goto(U + '/#/'); await p.waitForTimeout(800);
ok(await p.evaluate(async () => (await import('/js/sound.js')).activeTheme() === null), 'leaving the game switches its sound theme off');
const bg = await p.evaluate(() => { const a = document.querySelector('.app'); return a ? getComputedStyle(a, '::before').backgroundImage : ''; });
ok(/casino-bg|hall-(m|d)\.webp/.test(bg), 'app background image is applied to the lobby (casino hall since r31)', bg.slice(-80));
await p.screenshot({ path: `${OUT}/lobby-bg.png` });
ok(errs.length === 0, 'no console or page errors', errs.slice(0, 3).join(' | '));
console.log(`${pass}/${pass + fail} passed`);
await b.close(); srv.kill(); process.exit(fail ? 1 : 0);
