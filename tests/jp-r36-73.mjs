// r36.73 two jackpots (Vegas Jackpot · Vegas Golden Bell): the three old groups merged without losing any amount,
// each slot feeds the jackpot the owner chose (or none), and meters can be reset. Runs its own server on :8772.
import fs from 'node:fs'; import { spawn, execFileSync } from 'node:child_process';
const FILE = '/tmp/jp-r36-73-' + Date.now() + '.json'; process.env.VGD_LOCAL_FILE = FILE;
const root = new URL('..', import.meta.url).pathname, BASE = 'http://localhost:8772';
let pass = 0, fail = 0; const ok = (c, m, x = '') => { c ? pass++ : fail++; console.log((c ? 'ok   ' : 'FAIL ') + m + (c ? '' : ' — ' + x)); };
const core = await import('../demo-app/api/_core.js');
// the production shape before r36.73: three groups, meters grown, Lucky Clover switched off by the admin
const def = core.defaultSettings(); const old = { ...def, jackpots: { clover: { name: 'Lucky Clover Jackpot', enabled: false, seed: { grand: 150000, major: 25000, minor: 2500, mini: 250 } }, bells: { name: 'Golden Bells Jackpot', enabled: true, seed: { grand: 90000, major: 12000, minor: 1500, mini: 150 } }, cards: { name: 'Crown Cards Jackpot', enabled: true, seed: { grand: 200000, major: 30000, minor: 3000, mini: 300 } } } };
for (const g of Object.values(old.games)) delete g.jackpot;
await core.putDoc('cfg', 'settings', old);
await core.putDoc('cfg', 'pools', { clover: { grand: 150459.11, major: 25344.36, minor: 2729.5, mini: 263 }, bells: { grand: 90670.08, major: 12690.06, minor: 1581.04, mini: 161.5 }, cards: { grand: 203668, major: 34243.38, minor: 3123.45, mini: 310.1 } });
execFileSync('node', [root + 'tests/mkadmin.mjs'], { env: { ...process.env, VGD_LOCAL_FILE: FILE } });
const srv = spawn('node', [root + 'tests/serve.mjs', root + 'demo-app', '8772'], { stdio: 'ignore', env: { ...process.env, VGD_LOCAL_FILE: FILE } });
await new Promise(r => setTimeout(r, 1500));
const post = async (u, b, t) => (await fetch(BASE + u, { method: 'POST', headers: { 'content-type': 'application/json', ...(t ? { authorization: 'Bearer ' + t } : {}) }, body: JSON.stringify(b) })).json();
try {
  const pub = await post('/api/play', { a: 'pub' });
  ok(JSON.stringify(Object.keys(pub.jackpots)) === '["vegas","bell"]' && pub.jackpots.vegas.name === 'Vegas Jackpot' && pub.jackpots.bell.name === 'Vegas Golden Bell', 'two jackpots: Vegas Jackpot and Vegas Golden Bell', JSON.stringify(Object.keys(pub.jackpots)));
  ok(pub.jackpots.vegas.enabled === true && pub.jackpots.bell.enabled === true, 'switched on (Crown Cards was on)');
  ok(Object.entries(pub.games).every(([k, g]) => g.jackpot === (/^vegas-golden-bells-/.test(k) ? 'bell' : 'vegas')), 'every slot starts in Vegas Jackpot (r36.78: Vegas Golden Bells 40 in Vegas Golden Bell)');
  const P = (await post('/api/play', { a: 'pools' })).pools;
  ok(P.vegas.grand === 354127.11 && P.vegas.major === 59587.74 && P.vegas.minor === 5852.95 && P.vegas.mini === 573.1, 'Vegas Jackpot = Lucky Clover + Crown Cards, tier by tier, to the cent', JSON.stringify(P.vegas));
  ok(P.bell.grand === 90670.08 && P.bell.mini === 161.5, 'Vegas Golden Bell = Golden Bells', JSON.stringify(P.bell));
  const raw = JSON.parse(fs.readFileSync(FILE, 'utf8')).docs['cfg\u0000pools'].data;
  ok(!('clover' in raw) && !('cards' in raw) && !('bells' in raw), 'the stored meters were merged once (old groups gone)', Object.keys(raw).join());
  const before = Object.values(P).flatMap(x => Object.values(x)).reduce((a, b) => a + b, 0), was = 150459.11 + 25344.36 + 2729.5 + 263 + 90670.08 + 12690.06 + 1581.04 + 161.5 + 203668 + 34243.38 + 3123.45 + 310.1;
  ok(Math.abs(before - was) < 0.005, 'nothing lost: €' + was.toFixed(2) + ' before and after', before.toFixed(2));
  // admin: move one slot to Golden Bell and one to none
  const at = (await post('/api/admin', { a: 'login', username: 'e2eowner', password: 'Owner123x' })).token;
  const ids = Object.keys(pub.games), gB = ids[0], gN = ids[1], gV = ids[2];
  let r = await post('/api/admin', { a: 'setJpGames', map: { [gB]: 'bell', [gN]: 'none' } }, at);
  ok(r.settings?.games[gB].jackpot === 'bell' && r.settings.games[gN].jackpot === 'none' && r.settings.games[gV].jackpot === 'vegas', 'admin: slots moved between jackpots', JSON.stringify(r.error || ''));
  r = await post('/api/admin', { a: 'setJpGames', map: { [gB]: 'gold' } }, at); ok(!!r.error, 'admin: an unknown jackpot is refused');
  const pub2 = await post('/api/play', { a: 'pub' }); ok(pub2.games[gB].jackpot === 'bell' && pub2.games[gN].jackpot === 'none', 'the app is told each slot\'s jackpot');
  // paid spins: Golden Bell grows from gB only, Vegas from gV only, none from gN
  const n = 'jp' + Date.now() % 1e7, tok = (await post('/api/play', { a: 'register', username: n, email: n + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' })).token;
  const spin = async id => { const x = await post('/api/play', { a: 'spin', game: id, bet: 10, nonce: 'n' + Math.random() }, tok); if (x.error) console.log('   spin', id, x.error); else if (process.env.DBG) console.log('   spin', id, x.kind, x.stake, x.total); return x; };
  const sum = p => Object.values(p).reduce((a, b) => a + b, 0);
  let p0 = (await post('/api/play', { a: 'pools' })).pools; for (let i = 0; i < 3; i++) await spin(gB); let p1 = (await post('/api/play', { a: 'pools' })).pools;
  ok(sum(p1.bell) > sum(p0.bell) && Math.abs(sum(p1.vegas) - sum(p0.vegas)) < 1e-9, 'a Golden Bell slot grows only Vegas Golden Bell', `${(sum(p1.bell) - sum(p0.bell)).toFixed(4)} / ${(sum(p1.vegas) - sum(p0.vegas)).toFixed(4)}`);
  p0 = p1; for (let i = 0; i < 3; i++) await spin(gV); p1 = (await post('/api/play', { a: 'pools' })).pools;
  ok(sum(p1.vegas) > sum(p0.vegas) && Math.abs(sum(p1.bell) - sum(p0.bell)) < 1e-9, 'a Vegas Jackpot slot grows only Vegas Jackpot');
  p0 = p1; for (let i = 0; i < 3; i++) await spin(gN); p1 = (await post('/api/play', { a: 'pools' })).pools;
  ok(Math.abs(sum(p1.vegas) - sum(p0.vegas)) < 1e-9 && Math.abs(sum(p1.bell) - sum(p0.bell)) < 1e-9, 'a slot with "None" grows neither');
  // resets
  r = await post('/api/admin', { a: 'resetPool', group: 'bell', tier: 'grand' }, at);
  ok(r.pools?.bell.grand === 90000 && r.pools.bell.major !== 12000, 'reset one meter: GRAND of Golden Bell back to €90,000 (the others stay)', JSON.stringify(r.pools?.bell || r.error));
  r = await post('/api/admin', { a: 'resetPool', group: 'vegas' }, at);
  ok(JSON.stringify(r.pools?.vegas) === JSON.stringify({ grand: 200000, major: 30000, minor: 3000, mini: 300 }), 'reset all 4 meters of Vegas Jackpot', JSON.stringify(r.pools?.vegas));
  const aud = JSON.parse(fs.readFileSync(FILE, 'utf8')).audit || [];
  ok(aud.some(a => a.action === 'reset_pool' && a.target === 'vegas') && aud.some(a => a.action === 'jackpot_games'), 'resets and moves are in the audit log', aud.slice(-3).map(a => a.action).join());
  r = await post('/api/admin', { a: 'resetPool', group: 'clover' }, at); ok(!!r.error, 'an old group name is refused');
} finally { srv.kill(); try { fs.unlinkSync(FILE); } catch {} }
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
