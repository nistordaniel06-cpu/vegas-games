// The lobby reads js/v2/meta.js instead of the rules engine; this fails when it is out of date (run tools/gen-meta.mjs).
import { RULES } from '../demo-app/js/v2/index.js';
import META from '../demo-app/js/v2/meta.js';
import { metaOf } from '../tools/meta-of.mjs';
let bad = 0;
for (const [id, d] of Object.entries(RULES)) {
  const m = META[id]; const want = metaOf(d);
  if (JSON.stringify(m) !== JSON.stringify(want)) { bad++; console.log('FAIL stale meta for', id); }
}
if (Object.keys(META).length !== Object.keys(RULES).length) { bad++; console.log('FAIL game count differs'); }
console.log(bad ? `${bad} problems` : `PASS meta matches the rules (${Object.keys(RULES).length} games)`); process.exit(bad ? 1 : 0);
