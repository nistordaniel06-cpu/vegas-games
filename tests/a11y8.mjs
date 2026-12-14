// r31 (8): accessibility — keyboard (Space, ↑/↓, M), screen-reader announcements, symbol alt text, visible focus, high-contrast mode, and an automated axe-core audit (no serious/critical).
// The audit needs axe-core: it is installed on first run into /tmp/axe (npm i axe-core). Chrome iPhone 13 profile and 1280×800 desktop (emulation).
import { chromium, devices } from 'playwright-core';
import { spawn, execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
const root = fileURLToPath(new URL('../', import.meta.url));
let ok = 0, bad = 0; const T = (n, c, x = '') => { c ? ok++ : bad++; console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' — ' + x : '')); };
const AXE = '/tmp/axe/node_modules/axe-core/axe.min.js';
if (!fs.existsSync(AXE)) { fs.mkdirSync('/tmp/axe', { recursive: true }); execSync('npm init -y >/dev/null 2>&1; npm i axe-core >/dev/null 2>&1', { cwd: '/tmp/axe' }); }
const axeSrc = fs.readFileSync(AXE, 'utf8');
const A = await import(root + 'demo-app/js/a11y.js').catch(() => null);
const PORT = 8779; const srv = spawn('node', ['tests/serve.mjs', root + 'demo-app', String(PORT)], { cwd: root, env: { ...process.env, VGD_LOCAL_FILE: '/tmp/a11y8-db.json' }, stdio: 'ignore' });
await new Promise(r => setTimeout(r, 2500));
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const today = new Date().toISOString().slice(0, 10), U = `http://localhost:${PORT}`, KEY = 'vegas-games-demo-v2';
const mk = async (dev, settings = {}) => {
  const c = await b.newContext(dev === 'mobile' ? { ...devices['iPhone 13'] } : { viewport: { width: 1280, height: 800 } });
  await c.addInitScript(([d, s, KEY]) => { localStorage.setItem('vg-age', 'true'); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', d); if (!localStorage.getItem(KEY)) localStorage.setItem(KEY, JSON.stringify({ settings: { sound: true, lang: 'en', motion: 'reduced', motionV: 2, speed: 3, ...s }, tut: 1, guest: { demo: 5000, favorites: [] } })); }, [today, settings, KEY]);
  return c;
};
const open = async (c, path) => { const p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); await p.goto(U + '/#' + path); await p.waitForTimeout(2200); await p.evaluate(() => document.querySelectorAll('.modal [data-x], .modal .x, .modal [data-close]').forEach(x => x.click())); return p; };
const audit = async p => { await p.addScriptTag({ content: axeSrc }); return p.evaluate(async () => (await axe.run(document, { resultTypes: ['violations'], runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] } })).violations.map(v => ({ id: v.id, impact: v.impact, n: v.nodes.length, ex: v.nodes[0].target.join(' ') }))); };
const sev = v => v.filter(x => x.impact === 'serious' || x.impact === 'critical');
// 1) pure helpers
T('stake steps up and down the ladder and stops at both ends', !!A && A.stepStake([0.2, 0.4, 1, 2], 0.4, 1) === 1 && A.stepStake([0.2, 0.4, 1, 2], 0.4, -1) === 0.2 && A.stepStake([0.2, 0.4, 1, 2], 0.2, -1) === 0.2 && A.stepStake([0.2, 0.4, 1, 2], 2, 1) === 2);
// 2) pinch-zoom is allowed (WCAG 1.4.4)
const html = fs.readFileSync(root + 'demo-app/index.html', 'utf8'); const vp = html.match(/name="viewport" content="([^"]*)"/)[1];
T('the viewport allows zooming (no user-scalable=no, no maximum-scale)', !/user-scalable\s*=\s*no|maximum-scale/i.test(vp), vp);
// 3) keyboard in a game (desktop)
let c = await mk('desktop'); let p = await open(c, '/game/golden-book?demo');
const live = () => p.locator('[data-live]').innerText(), stake = () => p.evaluate(() => localStorage.getItem('vg-bet'));
await p.evaluate(() => { localStorage.setItem('vg-bet', '0.4'); }); await p.reload(); await p.waitForTimeout(2000); await p.evaluate(() => document.querySelectorAll('.modal [data-x], .modal .x, .modal [data-close]').forEach(x => x.click()));
await p.keyboard.press('ArrowUp'); await p.waitForTimeout(300);
T('↑ raises the stake one step and announces it', (await stake()) !== '0.4' && Number(await stake()) > 0.4 && /Stake/.test(await live()), `${await stake()} · ${await live()}`);
await p.keyboard.press('ArrowDown'); await p.waitForTimeout(300);
T('↓ lowers it again', (await stake()) === '0.4');
for (let i = 0; i < 40; i++) await p.keyboard.press('ArrowDown'); await p.waitForTimeout(300);
const low = Number(await stake()); await p.keyboard.press('ArrowDown'); await p.waitForTimeout(300);
T('at the lowest stake ↓ stays there and says so', Number(await stake()) === low && /lowest/.test(await live()), `${low} · ${await live()}`);
const snd0 = await p.evaluate(KEY => JSON.parse(localStorage.getItem(KEY)).settings.sound, KEY); await p.keyboard.press('KeyM'); await p.waitForTimeout(300);
const snd1 = await p.evaluate(KEY => JSON.parse(localStorage.getItem(KEY)).settings.sound, KEY);
T('M toggles the sound and announces it', snd0 !== snd1 && /Sound (on|off)/.test(await live()), `${snd0} → ${snd1} · ${await live()}`);
await p.keyboard.press('KeyM'); await p.waitForTimeout(200);
const r0 = await p.evaluate(KEY => (JSON.parse(localStorage.getItem(KEY)).guest.rounds || []).length, KEY); await p.keyboard.press('Space'); await p.waitForTimeout(4500);
const r1 = await p.evaluate(KEY => (JSON.parse(localStorage.getItem(KEY)).guest.rounds || []).length, KEY);
T('Space spins', r1 === r0 + 1, `${r0} → ${r1}`);
await p.locator('[data-settings]').click(); await p.waitForTimeout(500); const b0 = await stake(); await p.keyboard.press('ArrowUp'); await p.waitForTimeout(200);
T('keys are ignored while a panel is open', (await stake()) === b0); await p.keyboard.press('Escape');
// 4) alt text on the symbols; wild and scatter are named
await p.evaluate(() => document.querySelectorAll('.modal [data-x], .modal .x, .modal [data-close]').forEach(x => x.click()));
await p.evaluate(async () => { const m = await import('/js/v2/index.js'), def = m.RULES['golden-book'], k = m.kOf(def); let rd = null; for (let i = 0; i < 30000 && !rd; i++) { const r = m.playRound('golden-book', 0.2, Math.random, { k, paid: true }); if (r.steps[0].grid.flat().includes('book') && !r.steps[0].trigger) rd = r; } window.__vgRound = { 'golden-book': rd }; });
await p.locator('[data-spin]').first().click(); await p.waitForTimeout(4500);
const alts = await p.evaluate(() => [...document.querySelectorAll('.sym img')].map(i => i.alt));
T('every symbol picture has alt text', alts.length > 10 && alts.every(a => a.trim().length > 0), `${alts.length} images`);
T('the Golden Book is described as wild and scatter', alts.some(a => /Golden Book \(wild, scatter\)/.test(a)), [...new Set(alts)].join(' | '));
// 5) focus is visible while tabbing through the lobby and the game
const focusRun = async (page, n) => { const bad = []; for (let i = 0; i < n; i++) { await page.keyboard.press('Tab'); const f = await page.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return null; const cs = getComputedStyle(e); const ring = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2; const sh = cs.boxShadow && cs.boxShadow !== 'none'; const r = e.getBoundingClientRect(); return { ok: ring || sh, dbg: cs.outlineStyle + ' ' + cs.outlineWidth + ' id=' + e.id + ' fv=' + e.matches(':focus-visible'), who: (e.getAttribute('type') || '') + ' ' + (e.getAttribute('aria-label') || e.textContent || e.tagName).trim().slice(0, 30) + ' <' + e.tagName.toLowerCase() + (e.className ? '.' + String(e.className).split(' ')[0] : '') + '>', vis: r.width > 0 && r.height > 0 }; }); if (f && f.vis && !f.ok) bad.push(f.who + ' [' + f.dbg + ']'); } return bad; };
await c.close(); c = await mk('desktop'); p = await open(c, '/');
let bf = await focusRun(p, 30); T('lobby: every control reached by Tab shows a focus ring', bf.length === 0, bf.slice(0, 5).join(' ; '));
p = await open(c, '/game/golden-book?demo'); bf = await focusRun(p, 18); T('game: every control reached by Tab shows a focus ring', bf.length === 0, bf.slice(0, 5).join(' ; '));
await c.close();
// 6) high contrast: setting, persistence, effect
c = await mk('mobile'); p = await open(c, '/menu');
await p.click('[data-contrast="high"]'); await p.waitForTimeout(300);
const hc1 = await p.evaluate(KEY => ({ cls: document.documentElement.classList.contains('hc'), saved: JSON.parse(localStorage.getItem(KEY)).settings.contrast }), KEY);
T('High contrast switches on from the menu and is saved', hc1.cls && hc1.saved === 'high', JSON.stringify(hc1));
await p.reload(); await p.waitForTimeout(1500);
T('it is still on after a reload', await p.evaluate(() => document.documentElement.classList.contains('hc')));
const lum = c => { const [r, g, b] = c.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
const cr = await p.evaluate(() => { const m = document.querySelector('.muted'), card = document.querySelector('.card'); return m && card ? [getComputedStyle(m).color, getComputedStyle(card).backgroundColor] : null; });
const ratio = cr && (Math.max(lum(cr[0]), lum(cr[1])) + .05) / (Math.min(lum(cr[0]), lum(cr[1])) + .05);
T('in high contrast the secondary text on a card is at least 7:1', ratio >= 7, ratio && ratio.toFixed(1));
const sk = (await audit(p)); T('audit with high contrast on (menu): no serious/critical issues', sev(sk).length === 0, JSON.stringify(sev(sk)));
const hs = await open(c, '/vip'); T('audit with high contrast on (VIP): no serious/critical issues', sev(await audit(hs)).length === 0);
await c.close();
// 7) automated audit across the app, mobile and desktop, normal contrast
for (const dev of ['mobile', 'desktop']) {
  c = await mk(dev); const bad = [];
  for (const path of ['/', '/slots', '/vip', '/daily', '/menu', '/auth', '/jackpots', '/wheel', '/missions', '/rounds', '/tournaments', '/game/golden-book?demo']) { const pg = await open(c, path); const v = sev(await audit(pg)); if (v.length) bad.push(path + ': ' + v.map(x => x.id + ' x' + x.n + ' ' + x.ex).join('; ')); await pg.close(); }
  T(`audit (${dev}): 12 pages, no serious or critical issues`, bad.length === 0, bad.join(' | ').slice(0, 400));
  const g = await open(c, '/game/golden-book?demo'); await g.locator('[data-settings]').click(); await g.waitForTimeout(600); const v1 = sev(await audit(g));
  T(`audit (${dev}): game settings panel open`, v1.length === 0, JSON.stringify(v1).slice(0, 300)); await g.keyboard.press('Escape'); await g.evaluate(() => document.querySelectorAll('.modal [data-x], .modal .x, .modal [data-close]').forEach(x => x.click()));
  await g.click('[data-auto]'); await g.waitForTimeout(600); const v2 = sev(await audit(g)); T(`audit (${dev}): autoplay panel open`, v2.length === 0, JSON.stringify(v2).slice(0, 300));
  await c.close();
}
await b.close(); srv.kill(); console.log(`\n${ok} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
