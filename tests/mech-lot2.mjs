// r33 lot 2: free spins on the tumbling-grid slots (Candy Cascade, Thunder Peak, Fruit Fiesta) — grids.js playGridFS.
// Rules level (no server) + a server-level part (dev server on 8765) for balance accounting and the admin switch.
// node tests/mech-lot2.mjs [baseUrl]
import { RULES, playRound, replayRound, kOf, stripsOf } from '../demo-app/js/v2/index.js';
import { CAL } from '../demo-app/js/v2/cal.js';
import { playGridFS } from '../demo-app/js/v2/grids.js';
const BASE = process.argv[2] || 'http://localhost:8765';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const IDS = ['candy-cascade', 'thunder-peak', 'fruit-fiesta'];
const rng = seed => { let a = seed >>> 0 || 1; return () => (a = (a * 1664525 + 1013904223) >>> 0) / 4294967296; };
const whole = x => Math.abs(Math.round(x * 100) / 100 - x) < 1e-9;
for (const id of IDS) {
  const def = RULES[id];
  ok(!!def.gfs && def.features.freeSpinsRound && def.features.gambleAfterFeature, `${id}: grid free-spins config and flags present`);
  ok(CAL[id]?.kOff > 0 && CAL[id]?.k > 0 && CAL[id].k !== CAL[id].kOff, `${id}: calibrated pay factors for feature on and off`, JSON.stringify([CAL[id]?.k, CAL[id]?.kOff]));
  ok(CAL[id].featureEvery >= 80 && CAL[id].featureEvery <= 300, `${id}: bonus about every ${CAL[id].featureEvery} rounds (target 100-250)`);
  ok(Math.abs(CAL[id].simRtp - 0.955) < 0.025, `${id}: calibrated simulation near the target return`, CAL[id].simRtp);
  for (const stake of [0.2, 1, 100]) {
    const r = rng(11 + stake * 10); let bad = 0, feat = 0, maxFS = 0, over = 0, unflagged = 0;
    for (let i = 0; i < 20000; i++) {
      const x = playRound(id, stake, r, { k: kOf(def) });
      const sum = Math.round(x.steps.reduce((a, s) => a + s.total, 0) * 100) / 100;
      if (sum !== x.total || !whole(x.total) || x.done !== true) bad++;
      if (x.total > stake * 5000 + 1e-6) over++;
      const fs = x.steps.filter(s => s.type === 'feature');
      if (fs.length) { feat++; maxFS = Math.max(maxFS, fs.length); if (x.steps[0].trigger !== true || !x.feature) unflagged++; if (fs.some((s, j) => s.n !== j + 1)) bad++; }
    }
    ok(bad === 0, `${id} @€${stake}: 20k rounds, totals add up, whole cents, free spins numbered in order`, 'bad ' + bad);
    ok(over === 0, `${id} @€${stake}: no round above 5000× the stake`);
    ok(maxFS <= def.gfs.maxSpins, `${id} @€${stake}: ${feat} feature rounds, longest ${maxFS} spins (limit ${def.gfs.maxSpins})`);
    ok(unflagged === 0, `${id} @€${stake}: every feature round is flagged on its first step`);
  }
  // switched off: stars never start free spins
  const r2 = rng(99); let started = 0;
  for (let i = 0; i < 30000; i++) { const x = playRound(id, 1, r2, { k: kOf(def, undefined, true), noFeature: true }); if (x.steps.some(s => s.type === 'feature' || s.trigger)) started++; }
  ok(started === 0, `${id}: feature switched off — no free spins in 30000 rounds`);
  // cap: tiny cap — the feature never pays more than the cap and trims the last wins
  const tiny = { ...def, gfs: { ...def.gfs, capX: 4 } }, r3 = rng(5); let capped = 0, worst = 0;
  for (let i = 0; i < 20000; i++) {
    const x = playGridFS(tiny, { stake: 1, rand: r3, strips: stripsOf(tiny), k: kOf(def) });
    if (!x.steps.some(s => s.type === 'feature')) continue;       // (thunder-peak marks every orb round as 'feature' for its meter)
    const baseTotal = x.steps.filter((s, j) => j < x.steps.findIndex(t => t.type === 'feature')).reduce((a, s) => a + s.total, 0);
    worst = Math.max(worst, x.total - Math.max(4, baseTotal)); if (x.capped) capped++;
    const sum = Math.round(x.steps.reduce((a, s) => a + s.total, 0) * 100) / 100, inner = Math.round(x.steps.reduce((a, s) => a + s.wins.reduce((b, w) => b + w.amount, 0), 0) * 100) / 100;
    if (sum !== x.total) ok(false, `${id}: capped totals add up`, String([sum, x.total]));
    if (Math.abs(inner - x.total) > 0.011 && x.capped) ok(false, `${id}: capped win amounts add up to the step totals`, String([inner, x.total]));
  }
  ok(worst <= 1e-9 && capped > 0, `${id}: win cap respected (${capped} capped rounds)`);
}
// multiplier rules on the scripted fixtures
{
  const def = RULES['candy-cascade'], f = def.fixtures.find(x => /Sugar Spins/.test(x.name)), r = replayRound(def, 1, f, 1);
  const m = r.steps.filter(s => s.type !== 'spin' && s.mult).slice(0, 3).map(s => s.mult);
  ok(m.join() === '1,2,3', 'Sugar Spins: multiplier x1, then x2 after a winning screen, then x3', m.join());
  const fs = r.steps.filter(s => s.type === 'feature'); ok(fs.length === 10 && fs[1].mult === 3, 'Sugar Spins: the multiplier is kept from spin to spin (spin 2 starts at x3)', fs.map(s => s.mult).join());
}
{
  const def = RULES['thunder-peak'], f = def.fixtures.find(x => /Storm Spins/.test(x.name)), r = replayRound(def, 1, f, 1);
  const meters = r.steps.filter(s => s.type === 'meter').map(s => s.meter);
  ok(meters.join() === '10,16', 'Storm Spins: the orb meter is carried from spin to spin (x10, then x16)', meters.join());
  const bar = r.steps.filter(s => s.type === 'feature')[1].bar; ok(/METER x10/.test(bar), 'Storm Spins: the bar shows the meter carried into the spin', bar);
}
{
  const def = RULES['fruit-fiesta'], f = def.fixtures.find(x => /ladder/.test(x.name)), r = replayRound(def, 1, f, 1);
  const m = r.steps.filter(s => s.wins?.length && s.mult != null && s.type !== 'spin').map(s => s.mult);
  ok(m.join() === '1,2', 'Fiesta Spins: ladder pays x1 on the first winning screen, x2 on the next', m.join());
  const fs = r.steps.filter(s => s.type === 'feature'); ok(fs[1].mult === 1, 'Fiesta Spins: the ladder starts over with every spin', fs.map(s => s.mult).join());
}
// SERVER
let up = true; try { await fetch(BASE + '/api/status'); } catch { up = false; }
if (!up) console.log('SKIP server checks (no dev server on ' + BASE + ')');
else {
  const post = async (path, body, tok) => (await fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json', origin: 'http://localhost:8766', ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify(body) })).json();
  const u = 'mg' + Date.now().toString(36).slice(-6);
  const tok = (await post('/api/play', { a: 'register', username: u, email: u + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' })).token;
  const at = (await post('/api/admin', { a: 'login', username: 'e2eowner', password: 'Owner123x' })).token;
  await post('/api/admin', { a: 'adjust', id: u, field: 'cash', delta: 20000, reason: 'mech lot 2 test' }, at);
  const bal = async () => (await post('/api/play', { a: 'me' }, tok)).account?.cash;
  const spin = (game, i) => post('/api/play', { a: 'spin', game, bet: 0.2, useFree: false, nonce: 'g' + i + Math.random().toString(36).slice(2, 8) }, tok);
  for (const game of IDS) {
    let found = null, before = await bal();
    for (let i = 0; i < 2500 && !found; i++) {
      const r = await spin(game, i); const after = await bal(), rd = r.round;
      if (rd?.steps?.some(s => s.type === 'feature')) found = { rd, delta: Math.round((after - before) * 100) / 100 };
      before = after;
    }
    ok(!!found, `server: ${game} free-spins round came through the API`);
    if (found) ok(Math.abs(found.delta - (found.rd.total - 0.2)) < 0.011 && found.rd.done === true, `server: ${game} balance changed by total minus stake once`, JSON.stringify([found.delta, found.rd.total]));
  }
  const off = await post('/api/admin', { a: 'saveSettings', section: 'mechOff', value: { 'candy-cascade': true } }, at);
  ok(!off.error && off.settings?.mechOff?.['candy-cascade'] === true, 'server: admin can switch a grid bonus off', JSON.stringify(off).slice(0, 140));
  let feats = 0, n = 0;
  for (let i = 0; i < 700; i++) { const r = await spin('candy-cascade', 9000 + i); if (r.round) { n++; if (r.round.steps.some(s => s.type === 'feature')) feats++; } }
  ok(n > 300 && feats === 0, `server: candy-cascade switched off — ${n} rounds, ${feats} features`);
  await post('/api/admin', { a: 'saveSettings', section: 'mechOff', value: {} }, at);
}
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
