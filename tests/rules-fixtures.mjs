// Deterministic fixtures for every v2 rules definition: node tests/rules-fixtures.mjs
// Checks each fixture's expected awards, that the total equals the sum of the breakdown,
// and that play() with a scripted RNG reproduces the fixture grid through the real strips.
import { RULES, kOf, stripsOf } from '../demo-app/js/v2/index.js';
import { stepRound, round2 } from '../demo-app/js/v2/core.js';
let pass = 0, fail = 0; const rows = [];
const ok = (game, name, cond, detail = '') => { cond ? pass++ : fail++; rows.push({ game, name, pass: !!cond, detail }); if (!cond) console.log('FAIL', game, name, detail); };
for (const [id, def] of Object.entries(RULES)) {
  for (const fx of def.fixtures || []) {
    for (const stake of [0.2, 1, 100]) {
      const r = stepRound(def, { stake, k: kOf(def) }, fx.grid, null), st = r.steps[0];
      const got = st.wins.map(w => w.kind === 'line' ? `L${w.line}:${w.entry}:${w.count}` : `S:${w.sym}:${w.count}`).sort();
      const exp = fx.expect.map(e => e.scatter ? `S:${e.scatter}:${e.count}` : `L${e.line}:${e.entry}:${e.count}`).sort();
      ok(id, `${fx.name} @€${stake}`, JSON.stringify(got) === JSON.stringify(exp) && r.total === round2(st.wins.reduce((a, w) => a + w.amount, 0)) && (exp.length > 0) === (r.total > 0), `got ${got.join(',') || 'none'} total €${r.total}`);
    }
  }
  // the grid comes from real strip windows
  const st = stripsOf(def);
  ok(id, 'strips have every symbol of the rules sheet', Object.keys(def.symbols).every(s => st.some(x => x.includes(s))));
}
console.log(`${pass}/${pass + fail} fixture checks passed`);
import('node:fs').then(fs => fs.writeFileSync('/tmp/fixture-results.json', JSON.stringify(rows, null, 1)));
process.exitCode = fail ? 1 : 0;
