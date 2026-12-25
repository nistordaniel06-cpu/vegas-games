// r33 lot 1: free spins on Lucky Lemons, Ruby Classic 15 and Super Hot 20 (bonus.js).
// Rules level (no server needed) + server level (needs the dev server on 8765 for the part marked SERVER).
// node tests/mech-lot1.mjs [baseUrl]
import { RULES, playRound, replayRound, kOf } from '../demo-app/js/v2/index.js';
import { CAL } from '../demo-app/js/v2/cal.js';
import { playFreeSpins } from '../demo-app/js/v2/bonus.js';
import { stripsOf } from '../demo-app/js/v2/index.js';
const BASE = process.argv[2] || 'http://localhost:8765';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const IDS = ['lucky-lemons', 'ruby-classic-15', 'super-hot-20'];
const rng = seed => { let a = seed >>> 0 || 1; return () => (a = (a * 1664525 + 1013904223) >>> 0) / 4294967296; };
const cents = x => Math.round(x * 100) === x * 100 || Math.abs(Math.round(x * 100) / 100 - x) < 1e-9;

for (const id of IDS) {
  const def = RULES[id];
  ok(!!def.fs && def.features.freeSpinsRound && def.features.gambleAfterFeature, `${id}: free-spins config and flags present`);
  ok(CAL[id]?.kOff > 0 && CAL[id]?.k > 0 && CAL[id].k !== CAL[id].kOff, `${id}: calibrated pay factors for feature on and off`, JSON.stringify([CAL[id]?.k, CAL[id]?.kOff]));
  ok(CAL[id].featureEvery >= 80 && CAL[id].featureEvery <= 300, `${id}: bonus about every ${CAL[id].featureEvery} rounds (target 100-250)`);
  ok(Math.abs(CAL[id].simRtp - 0.955) < 0.02, `${id}: calibrated simulation near the target return`, CAL[id].simRtp);
  // simulate: totals are sums of steps, cents are whole, feature rounds respect the spin limit and the cap
  for (const stake of [0.2, 1, 100]) {
    const r = rng(7 + stake * 10); let bad = 0, feat = 0, maxSteps = 0, over = 0, noGamble = 0;
    for (let i = 0; i < 60000; i++) {
      const x = playRound(id, stake, r, { k: kOf(def) });
      const sum = Math.round(x.steps.reduce((a, s) => a + s.total, 0) * 100) / 100;
      if (sum !== x.total || !cents(x.total) || x.done !== true) bad++;
      if (x.total > stake * 5000 + 1e-6) over++;
      if (x.feature) { feat++; maxSteps = Math.max(maxSteps, x.steps.length - 1); if (x.steps[0].trigger !== true) noGamble++; }
      else if (x.steps.length !== 1) bad++;
    }
    ok(bad === 0, `${id} @€${stake}: 60k rounds, totals add up, whole cents, one-step rounds without feature`, 'bad ' + bad);
    ok(over === 0, `${id} @€${stake}: no round above 5000× the stake`);
    ok(feat > 0 && maxSteps <= def.fs.maxSpins, `${id} @€${stake}: ${feat} feature rounds, longest ${maxSteps} spins (limit ${def.fs.maxSpins})`);
    ok(noGamble === 0, `${id} @€${stake}: every feature round is flagged on its first step`);
  }
  // switched off: scatters still pay but no feature ever starts
  const r2 = rng(99); let started = 0, scatterPaid = 0;
  for (let i = 0; i < 40000; i++) { const x = playRound(id, 1, r2, { k: kOf(def, undefined, true), noFeature: true }); if (x.feature || x.steps.length > 1) started++; if (x.steps[0].wins.some(w => w.kind === 'scatter')) scatterPaid++; }
  ok(started === 0 && scatterPaid > 0, `${id}: feature switched off — no free spins, scatters still pay (${scatterPaid} scatter wins)`);
  // win cap: a tiny cap ends the feature at once and never pays more than the cap
  const tiny = { ...def, fs: { ...def.fs, capX: 3 } }; const r3 = rng(5); let capped = 0, worst = 0;
  for (let i = 0; i < 30000; i++) { const x = playFreeSpins(tiny, { stake: 1, rand: r3, strips: stripsOf(tiny), k: kOf(def) }); worst = Math.max(worst, x.total - Math.max(3, x.steps[0].total)); if (x.steps.some(s => s.capped)) capped++; }
  ok(worst <= 1e-9 && capped > 0, `${id}: win cap respected (the feature never pays beyond the cap; ${capped} rounds capped)`);
}
// fixtures: the multiplier ladder of Ruby Spins grows by 1 after each winning spin and stops at 5
{
  const def = RULES['ruby-classic-15'], f = def.fixtures.find(x => /multiplier grows/.test(x.name));
  const r = replayRound(def, 1, f, kOf(def)); const m = r.steps.filter(s => s.type === 'feature').map(s => s.mult);
  ok(m.slice(0, 3).join() === '1,2,3', 'Ruby Spins multiplier: x1, x2, x3 after two winning spins', m.join());
}
{
  const def = RULES['super-hot-20'], f = def.fixtures.find(x => /pay double/.test(x.name));
  const r = replayRound(def, 1, f, kOf(def)); const fs = r.steps.filter(s => s.type === 'feature');
  const lemon = fs[0].wins.find(w => w.entry === 'lemon');
  ok(fs.every(s => s.mult === 2) && lemon?.x === 2, 'Star Spins: every win in the feature pays x2', fs.map(s => s.mult).join());
}
{
  const def = RULES['lucky-lemons'], f = def.fixtures.find(x => /triple/.test(x.name));
  const r = replayRound(def, 1, f, kOf(def)); const w = r.steps.filter(s => s.type === 'feature')[0].wins.find(w => w.entry === 'lemon');
  const plain = replayRound(def, 1, { grid: f.fx.spins[0] }, kOf(def));
  ok(w && w.boost === 3, 'Lemon Spins: lemon awards are tripled');
}
// SERVER: play through the real API
let up = true; try { await fetch(BASE + '/api/status'); } catch { up = false; }
if (!up) console.log('SKIP server checks (no dev server on ' + BASE + ')');
else {
  const post = async (path, body, tok) => (await fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json', origin: 'http://localhost:8766', ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify(body) })).json();
  const u = 'ml' + Date.now().toString(36).slice(-6);
  const tok = (await post('/api/play', { a: 'register', username: u, email: u + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' })).token;
  const at = (await post('/api/admin', { a: 'login', username: 'e2eowner', password: 'Owner123x' })).token;
  await post('/api/admin', { a: 'adjust', id: u, field: 'cash', delta: 5000, reason: 'mech lot 1 test' }, at);
  const bal = async () => (await post('/api/play', { a: 'me' }, tok)).account?.cash;
  let start = await bal(); ok(start >= 5000, 'server: test account funded', String(start));
  const spin = async (game, i) => post('/api/play', { a: 'spin', game, bet: 0.2, useFree: false, nonce: 'm' + i + Math.random().toString(36).slice(2, 8) }, tok);
  let found = null, before = start;
  for (let i = 0; i < 1500 && !found; i++) {
    const r = await spin('lucky-lemons', i); const after = await bal();
    const rd = r.round;
    if (rd?.feature) found = { r, delta: Math.round((after - before) * 100) / 100 };
    else if (rd && Math.round((after - before + 0.2) * 100) / 100 !== rd.total && Math.abs(Math.round((after - before + 0.2 - rd.total) * 100) / 100 - 250) > 0.011 /* the welcome bonus (250) is released into cash after enough wagering: not a round payment */) { ok(false, 'server: balance matches round total', JSON.stringify([before, after, rd.total])); break; }
    before = after;
  }
  ok(!!found, 'server: a free-spins round came through the API');
  if (found) {
    const rd = found.r.round;
    ok(rd.steps.filter(s => s.type === 'feature').length > 0 && rd.done === true, 'server: the whole feature arrives in one round');
    ok(Math.abs(found.delta - (rd.total - 0.2)) < 0.011, 'server: balance changed by total minus stake once (no double payment)', JSON.stringify([found.delta, rd.total]));
  }
  // admin switch: with it off, no round carries a feature
  const off = await post('/api/admin', { a: 'saveSettings', section: 'mechOff', value: { 'lucky-lemons': true } }, at);
  ok(!off.error && off.settings?.mechOff?.['lucky-lemons'] === true, 'server: admin can switch the bonus off', JSON.stringify(off).slice(0, 160));
  await new Promise(s => setTimeout(s, 200));
  let feats = 0, n = 0;
  for (let i = 0; i < 600; i++) { const r = await spin('lucky-lemons', 5000 + i); if (r.round) { n++; if (r.round.feature || r.round.steps.length > 1) feats++; } }
  ok(n > 300 && feats === 0, `server: switched off — ${n} rounds, ${feats} features`);
  await post('/api/admin', { a: 'saveSettings', section: 'mechOff', value: {} }, at);
}
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
