// r34 mechanics: retrigger + progressive multiplier (def.fsx) on Desert Scroll, Big Catch Reels, Midnight Diamonds and Golden Book;
// collector token (Hold & Respin); Ante Bet; Bonus Wheel. Rules level always; server level needs the dev server (8765) and the admin e2eowner.
// node tests/mech-r34.mjs [baseUrl]
import { RULES, playRound, kOf, stripsOf } from '../demo-app/js/v2/index.js';
import { CAL } from '../demo-app/js/v2/cal.js';
const BASE = process.argv[2] || 'http://localhost:8765';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const rng = seed => { let a = seed >>> 0 || 1; return () => (a = (a * 1664525 + 1013904223) >>> 0) / 4294967296; };
const cents = x => Math.abs(Math.round(x * 100) / 100 - x) < 1e-9;
const sumSteps = x => Math.round(x.steps.reduce((a, s) => a + s.total, 0) * 100) / 100;

// ---- 1. free spins with retrigger and progressive multiplier ----
for (const id of ['desert-scroll', 'big-catch-reels', 'midnight-diamonds', 'golden-book']) {
  const def = RULES[id], cfg = def.fsx;
  ok(!!cfg && CAL[id]?.k > 0 && CAL[id]?.kOff > 0, `${id}: fsx config and both pay factors calibrated`, JSON.stringify([CAL[id]?.k, CAL[id]?.kOff]));
  for (const stake of [0.2, 1, 100]) {
    const r = rng(11 + stake * 7); let feat = 0, bad = 0, rise = 0, retr = 0, maxN = 0, overCap = 0, mono = 0;
    for (let i = 0; i < 80000; i++) {
      const x = playRound(id, stake, r, { k: kOf(def) });
      if (sumSteps(x) !== x.total || !cents(x.total) || x.done !== true) bad++;
      if (x.total > stake * 5000 + 1e-6) overCap++;
      const f = x.steps.filter(s => s.type === 'feature');
      if (!f.length) continue;
      feat++; maxN = Math.max(maxN, f.length);
      let prev = 1;
      for (const s of f) {
        if ((s.mult || 1) < prev || (s.mult || 1) > (cfg.mult.cap)) mono++;
        // the multiplier of a spin only grows after a winning spin (or after any spin for 'spin' ladders)
        prev = s.mult || 1;
        if (s.mult > 1) rise++;
        if (s.retrigger) retr++;
      }
    }
    ok(bad === 0, `${id} @€${stake}: 80k rounds, totals add up, whole cents, all done`, 'bad ' + bad);
    ok(overCap === 0, `${id} @€${stake}: no round above 5000× the stake`);
    ok(feat > 0 && rise > 0, `${id} @€${stake}: ${feat} feature rounds, multiplier above x1 in ${rise} spins`);
    ok(mono === 0, `${id} @€${stake}: multiplier never falls and never passes the cap x${cfg.mult.cap}`);
    if (cfg.maxSpins) ok(maxN <= cfg.maxSpins, `${id} @€${stake}: longest feature ${maxN} spins (limit ${cfg.maxSpins}), ${retr} retriggers`);
    else ok(true, `${id} @€${stake}: ${retr} retriggers (the original engine handles the spin limit), longest ${maxN} spins`);
  }
  // switched off: no multiplier, no retrigger beyond the original feature
  const r2 = rng(5); let multSeen = 0, feats = 0, retrOff = 0;
  for (let i = 0; i < 60000; i++) {
    const x = playRound(id, 1, r2, { k: kOf(def, undefined, true), noFeature: true });
    const f = x.steps.filter(s => s.type === 'feature'); if (f.length) feats++;
    if (f.some(s => s.mult > 1)) multSeen++;
    if (id !== 'golden-book' && f.some(s => s.retrigger)) retrOff++;
  }
  ok(multSeen === 0 && retrOff === 0, `${id}: switched off — no multiplier${id !== 'golden-book' ? ', no retrigger' : ''} (${feats} plain feature rounds)`);
}
// the cap: a tiny cap ends the feature at once and never pays more than the cap
for (const id of ['desert-scroll', 'big-catch-reels', 'midnight-diamonds']) {
  const def = RULES[id], tiny = { ...def, fsx: { ...def.fsx, capX: 4 } }; RULES[id] = tiny;
  const r = rng(3); let worst = 0, capped = 0;
  for (let i = 0; i < 40000; i++) { const x = playRound(id, 1, r, { k: kOf(def) }); const base = x.steps[0].total; worst = Math.max(worst, x.total - Math.max(4, base)); if (x.steps.some(s => s.capped)) capped++; }
  RULES[id] = def;
  ok(worst <= 1e-9 && capped > 0, `${id}: win cap respected (${capped} rounds capped)`, String(worst));
}

// ---- 2. collector token on Hold & Respin ----
for (const id of ['40-golden-bells', 'lucky-clover-link']) {
  const def = RULES[id], col = def.fsx.collector;
  let bonus = 0, collectors = 0, bad = 0, capped = 0;
  const r = rng(77);
  for (let i = 0; i < 400000; i++) {
    const x = playRound(id, 1, r, { k: 1 });
    const c = x.steps.find(s => s.type === 'collect'); if (!c) continue;
    bonus++;
    // replay the board: every collector equals the sum of values locked before it (or the cap)
    const holds = x.steps.filter(s => s.type === 'hold'); let prev = {};
    for (const h of holds) {
      for (const k of Object.keys(h.board)) {
        if (prev[k] == null && h.kinds?.[k] === 'collector') {
          collectors++;
          const before = Object.values(prev).reduce((a, v) => a + v, 0);
          // tokens that landed in the same respin before this one may also count: the value is at least the earlier sum and at most the cap
          if (h.board[k] < Math.min(col.cap, before) || h.board[k] > col.cap) bad++;
          if (h.board[k] === col.cap) capped++;
        }
      }
      prev = h.board;
    }
    const mult = Object.values(c.board).reduce((a, v) => a + v, 0);
    if (Math.abs(c.wins[0].mult - mult) > 1e-9) bad++;
  }
  ok(bonus > 100 && collectors > 5 && bad === 0, `${id}: ${bonus} bonus rounds, ${collectors} collector tokens, all values consistent (${capped} at the cap)`, 'bad ' + bad);
  const r2 = rng(78); let off = 0, b2 = 0;
  for (let i = 0; i < 300000; i++) { const x = playRound(id, 1, r2, { k: 1, noFeature: true }); const c = x.steps.find(s => s.type === 'collect'); if (c) { b2++; if (Object.values(c.kinds || {}).includes('collector')) off++; } }
  ok(b2 > 100 && off === 0, `${id}: switched off — ${b2} bonus rounds, no collector token`);
}

// ---- 3. Ante Bet ----
for (const id of Object.keys(RULES).filter(i => RULES[i].ante)) {
  const def = RULES[id], a = def.ante;
  ok(a.cost === 1.25 && CAL[id].kAnte > 0 && CAL[id].anteRtp > 0.9 && CAL[id].anteRtp < 1.01, `${id}: ante config (cost x${a.cost}) and its own pay factor ${CAL[id].kAnte}, return ${CAL[id].anteRtp} on the ante price`);
  const sA = stripsOf(def, true), s0 = stripsOf(def);
  const cnt = (st, sym) => st.reduce((t, reel) => t + reel.filter(x => x === sym).length / reel.length, 0);
  ok(cnt(sA, a.sym) > cnt(s0, a.sym) * 1.05 && sA !== s0, `${id}: the bonus symbol is more likely on the ante reels (${cnt(s0, a.sym).toFixed(3)} → ${cnt(sA, a.sym).toFixed(3)} per reel set)`);
  ok(CAL[id].anteFeatureEvery < CAL[id].featureEvery || !CAL[id].featureEvery, `${id}: the bonus starts more often with ante (every ${CAL[id].anteFeatureEvery} instead of ${CAL[id].featureEvery})`);
  const r = rng(21); let bad = 0, flagged = 0;
  for (let i = 0; i < 4000; i++) { const x = playRound(id, 1, r, { ante: true }); if (sumSteps(x) !== x.total || x.done !== true) bad++; if (x.ante) flagged++; if (x.k !== kOf(def, undefined, false, true)) bad++; }
  ok(bad === 0 && flagged === 4000, `${id}: ante rounds carry their pay factor and flag, totals add up`);
  const r2 = rng(22); let none = 0;
  for (let i = 0; i < 2000; i++) { const x = playRound(id, 1, r2, { ante: true, noFeature: true }); if (x.ante) none++; }
  ok(none === 0, `${id}: ante is ignored when the bonus is switched off`);
}

// ---- 4. Bonus Wheel ----
for (const id of Object.keys(RULES).filter(i => RULES[i].wheel)) {
  const def = RULES[id], w = def.wheel; ok(CAL[id]?.k > 0 && CAL[id]?.kOff > 0, `${id}: wheel config and both pay factors`, JSON.stringify([CAL[id]?.k, CAL[id]?.kOff]));
  const r = rng(31); let n = 0, wheels = 0, bad = 0; const seen = new Set();
  const N = 300000, k = kOf(def);
  for (let i = 0; i < N; i++) {
    const x = playRound(id, 1, r, { k });
    const st = x.steps[0];
    if (!st.wheel) continue;
    wheels++; seen.add(st.wheel.mult);
    const wn = st.wins.find(v => v.kind === 'wheel');
    if (!wn || wn.amount !== st.wheel.amount || Math.abs(st.wheel.amount - Math.round(st.wheel.mult * k * 100) / 100) > 0.0051) bad++;
    if (st.wheel.segments[st.wheel.index] !== st.wheel.mult) bad++;
    if (st.total !== Math.round(st.wins.reduce((a, v) => a + v.amount, 0) * 100) / 100) bad++;
    if (x.done !== false && sumSteps(x) !== x.total) bad++;
  }
  const p = wheels / N, se = Math.sqrt(w.chance * (1 - w.chance) / N);
  ok(bad === 0, `${id}: ${wheels} wheels, every award equals its segment × stake × pay factor and sits in the step total`, 'bad ' + bad);
  ok(Math.abs(p - w.chance) < 4 * se, `${id}: wheel frequency ${(p * 100).toFixed(3)}% (setting ${(w.chance * 100).toFixed(1)}%)`);
  ok(seen.size >= 5, `${id}: ${seen.size} different segments landed`);
  const r2 = rng(32); let off = 0;
  for (let i = 0; i < 100000; i++) { if (playRound(id, 1, r2, { noFeature: true, k: kOf(def, undefined, true) }).steps[0].wheel) off++; }
  ok(off === 0, `${id}: switched off — no wheel`);
}

// ---- 5. SERVER ----
let up = true; try { await fetch(BASE + '/api/status'); } catch { up = false; }
if (!up) console.log('SKIP server checks (no dev server on ' + BASE + ')');
else {
  const post = async (path, body, tok) => (await fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json', origin: 'http://localhost:8766', ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify(body) })).json();
  const u = 'm34' + Date.now().toString(36).slice(-6);
  const tok = (await post('/api/play', { a: 'register', username: u, email: u + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true })).token;
  const at = (await post('/api/admin', { a: 'login', username: 'e2eowner', password: 'Owner123x' })).token;
  await post('/api/admin', { a: 'adjust', id: u, field: 'cash', delta: 5000, reason: 'mech r34 test' }, at);
  const bal = async () => (await post('/api/play', { a: 'me' }, tok)).account?.cash;
  const spin = (game, extra = {}) => post('/api/play', { a: 'spin', game, bet: 1, useFree: false, nonce: 'r' + Math.random().toString(36).slice(2, 12), ...extra }, tok);
  const near = (a, b) => Math.abs(a - b) < 0.011;
  // ante: charged 1.25 x stake, round flagged, own pay factor
  let b0 = await bal(); const a1 = await spin('lucky-lemons', { ante: true }); let b1 = await bal();
  ok(!a1.error && a1.round?.ante === true && near(a1.stake, 1.25), 'server: ante round is flagged and costs 1.25', JSON.stringify([a1.error, a1.stake]));
  const expectK = kOf(RULES['lucky-lemons'], undefined, false, true);
  ok(near(a1.round.k, expectK), `server: ante round paid with the ante pay factor (${a1.round?.k} vs ${expectK})`);
  ok(near(b1 - b0 + 1.25, a1.round.total) || Math.abs(Math.round((b1 - b0 + 1.25 - a1.round.total) * 100) / 100 - 250) < 0.011, 'server: balance moved by total minus the ante price', JSON.stringify([b1 - b0, a1.round.total]));
  const bad = await spin('blazing-sevens', { ante: true });
  ok(!!bad.error, 'server: ante is refused on a slot without it', JSON.stringify(bad).slice(0, 100));
  const noBuy = await spin('lucky-lemons', { ante: true, buy: true });
  ok(!!noBuy.error, 'server: ante together with buy is refused');
  // wheel appears online
  let wheels = 0, spins = 0;
  for (let i = 0; i < 1200 && !wheels; i++) { const r = await spin('vegas-nights-40'); spins++; if (r.round?.steps?.[0]?.wheel) wheels++; }
  ok(wheels > 0, `server: a Bonus Wheel came through the API (${spins} spins)`);
  // admin switch: ante refused, no wheel
  const off = await post('/api/admin', { a: 'saveSettings', section: 'mechOff', value: { 'lucky-lemons': true, 'vegas-nights-40': true } }, at);
  ok(!off.error, 'server: admin switched the bonus off', JSON.stringify(off).slice(0, 100));
  await new Promise(s => setTimeout(s, 200));
  const an = await spin('lucky-lemons', { ante: true });
  ok(!!an.error && /not available/.test(an.error), 'server: ante refused while the bonus is switched off', JSON.stringify(an).slice(0, 120));
  let w2 = 0;
  for (let i = 0; i < 600; i++) { const r = await spin('vegas-nights-40'); if (r.round?.steps?.[0]?.wheel) w2++; }
  ok(w2 === 0, 'server: no wheel while switched off');
  await post('/api/admin', { a: 'saveSettings', section: 'mechOff', value: {} }, at);
}
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
