// Deterministic fixtures for every v2 rules definition: node tests/rules-fixtures.mjs
import { RULES, kOf, stripsOf, replayRound } from '../demo-app/js/v2/index.js';
import { round2 } from '../demo-app/js/v2/core.js';
let pass = 0, fail = 0; const rows = [];
const ok = (game, name, cond, detail = '') => { cond ? pass++ : fail++; rows.push({ game, name, pass: !!cond, detail }); if (!cond) console.log('FAIL', game, name, detail); };
for (const [id, def] of Object.entries(RULES)) {
  for (const fx of def.fixtures || []) {
    for (const stake of [0.2, 1, 100]) {
      const r = replayRound(def, stake, fx, kOf(def, fx.choice)), last = r.steps[r.steps.length - 1];
      const doneOk = r.done !== false;
      const stepsOk = doneOk && r.steps.every(st => st.total === round2(st.wins.reduce((a, w) => a + w.amount, 0)));
      const totalOk = r.total === round2(r.steps.reduce((a, st) => a + st.total, 0));
      let expOk = true, detail = `steps ${r.steps.length} total €${r.total}`;
      if (Array.isArray(fx.expect)) {
        const got = last.wins.map(w => w.kind === 'line' ? `L${w.line}:${w.entry}:${w.count}` : `S:${w.sym}:${w.count}`).sort();
        const exp = fx.expect.map(e => e.scatter ? `S:${e.scatter}:${e.count}` : `L${e.line}:${e.entry}:${e.count}`).sort();
        expOk = JSON.stringify(got) === JSON.stringify(exp) && (exp.length > 0) === (r.total > 0); detail += ` got ${got.join(',') || 'none'}`;
      } else {
        const e = fx.expect;
        if ('total' in e) expOk &&= r.total === e.total;
        if ('steps' in e) expOk &&= r.steps.length === e.steps;
        if ('expanded' in e) expOk &&= JSON.stringify(last.expanded || []) === JSON.stringify(e.expanded);
        if ('held' in e) expOk &&= (last.heldCells || []).length === e.held;
        if ('linesWon' in e) expOk &&= r.steps[0].wins.length === e.linesWon;
        const holds = r.steps.filter(x => x.type === 'hold'), col = r.steps.find(x => x.type === 'collect');
        if ('holdSteps' in e) expOk &&= holds.length - (r.steps.some(x => x.start) ? 1 : 0) === e.holdSteps;
        if ('collectMult' in e) expOk &&= col?.wins[0].mult === e.collectMult && col.total === round2(e.collectMult * stake * kOf(def));
        if ('full' in e) expOk &&= col?.full === e.full;
        if ('lost' in e) expOk &&= holds.reduce((a, h) => a + (h.lost?.length || 0), 0) === e.lost;
        if ('lockedEnd' in e) expOk &&= JSON.stringify(last.expanded) === JSON.stringify(e.lockedEnd);
        if ('tumbles' in e) expOk &&= r.steps.filter(x => x.type === 'tumble').length === e.tumbles;
        if ('meter' in e) expOk &&= last.meter === e.meter && (r.steps.some(x => x.type === 'meter') ? r.total === round2(round2(r.steps.filter(x => x.type !== 'meter').reduce((a, x) => a + x.total, 0)) * e.meter) : true);
        const feats = r.steps.filter(x => x.type === 'feature');
        if ('featureSteps' in e) expOk &&= feats.length === e.featureSteps;
        if ('collectors' in e) expOk &&= JSON.stringify(Object.entries(col?.kinds || {}).filter(([, kd]) => kd === 'collector').map(([c]) => col.board[c])) === JSON.stringify(e.collectors);
        if ('featureMults' in e) expOk &&= JSON.stringify(feats.map(x => x.mult || 1)) === JSON.stringify(e.featureMults);
        if ('retriggers' in e) expOk &&= feats.reduce((a, x) => a + (x.retrigger || 0), 0) === e.retriggers;
        if ('mirrored' in e) expOk &&= feats.reduce((a, x) => a + (x.mirrored?.length || 0), 0) === e.mirrored;
        if ('catchMults' in e) expOk &&= JSON.stringify(feats.flatMap(x => x.wins).filter(w => w.kind === 'catch').map(w => w.mult)) === JSON.stringify(e.catchMults);
        if ('ways' in e) expOk &&= JSON.stringify(r.steps.flatMap(x => x.wins).filter(w => w.kind === 'ways').map(w => w.ways)) === JSON.stringify(e.ways);
        if ('pickMult' in e) expOk &&= r.done && r.steps.at(-1).wins[0]?.mult === e.pickMult && r.total === round2(round2(r.steps[0].total) + round2(e.pickMult * stake * kOf(def)));
        if ('pairColor' in e) expOk &&= r.done && r.steps.at(-1).wins[0]?.sym === e.pairColor && r.steps.filter(x => x.type === 'reveal').length === e.reveals;
        if ('tourMult' in e) expOk &&= r.steps.filter(x => x.type === 'tour').reduce((a, x) => a + x.wins[0].mult, 0) === e.tourMult && r.steps.at(-1).subtotal === round2(r.steps.filter(x => x.type === 'tour').reduce((a, x) => a + x.total, 0));
        if ('nextVine' in e) expOk &&= r.nextState?.vine === e.nextVine;
        if ('linked' in e) expOk &&= JSON.stringify(r.steps[0].linked) === JSON.stringify(e.linked) && JSON.stringify(r.steps[0].grid[e.linked[0]]) === JSON.stringify(r.steps[0].grid[e.linked[1]]);
        if ('wins' in e) { const got = r.steps.flatMap(x => x.wins).filter(w => w.kind !== 'meter').map(w => ({ anywhere: 'A', cluster: 'C', line: 'L', scatter: 'S', expand: 'E', catch: 'K', ways: 'W', tour: 'T', chest: 'P', pair: 'V' })[w.kind] + ':' + (w.sym || w.entry || w.kind) + ':' + w.count).sort(); expOk &&= JSON.stringify(got) === JSON.stringify([...e.wins].sort()); detail += ` wins ${got.join(',')}`; }
        detail += ` holds ${holds.length} collect ${col?.wins[0].mult}`;
        detail += ` expanded ${JSON.stringify(last.expanded || [])} held ${(last.heldCells || []).length} lines ${r.steps[0].wins.length}`;
      }
      ok(id, `${fx.name} @€${stake}`, expOk && stepsOk && totalOk, detail);
    }
  }
  if (def.engine5) continue;   // the five engine5 games: art and symbol coverage are checked in tests/engine5-step*.mjs
  const st = stripsOf(def);
  const fs0 = await import('node:fs');
  ok(id, 'every symbol has art', Object.keys(def.symbols).every(s => fs0.existsSync(new URL(`../demo-app/img/art/${s}.svg`, import.meta.url))), Object.keys(def.symbols).filter(s => !fs0.existsSync(new URL(`../demo-app/img/art/${s}.svg`, import.meta.url))).join(','))
  ok(id, 'strips contain every symbol of the rules sheet', Object.keys(def.symbols).filter(s => !(def.virtual || []).includes(s)).every(s => st.some(x => x.includes(s))));
}
console.log(`${pass}/${pass + fail} fixture checks passed`);
import('node:fs').then(fs => fs.writeFileSync('/tmp/fixture-results.json', JSON.stringify(rows, null, 1)));
process.exitCode = fail ? 1 : 0;
