// r37.13 Symbol album: the six symbols of every slot that win most often (measured), so every page can be completed.
// node tools/gen-albumset.mjs  → demo-app/js/albumset.js   (keeps the order of pages already published: masks are bit positions)
import { RULES, playRound } from '../demo-app/js/v2/index.js'; import { writeFileSync, existsSync } from 'node:fs';
const F = new URL('../demo-app/js/albumset.js', import.meta.url), old = existsSync(F) ? (await import(F)).ALBUM : {}, out = {}, low = [];
for (const id of Object.keys(RULES)) {
  if (old[id]) { out[id] = old[id]; continue; } const d = RULES[id], syms = new Set(Object.keys(d.symbols || {})), ents = (d.entries || []).filter(e => e.pays && Object.keys(e.pays).length && syms.has(e.id)), n = {};
  for (let i = 0; i < 12000; i++) for (const s of playRound(id, 1, Math.random, { k: 1, paid: true }).steps) for (const w of s.wins || []) { const v = w.entry ?? w.sym; if (v) n[v] = (n[v] || 0) + 1; }
  const top = ents.sort((a, b) => (n[b.id] || 0) - (n[a.id] || 0)).slice(0, 6); out[id] = top.map(e => [e.id, d.symbols[e.id].replace(/ \(.*/, "")]); low.push([id, top.length, n[top.at(-1).id] || 0]);
}
writeFileSync(F, `// Symbol album pages: slot → six [symbol, name] (made by tools/gen-albumset.mjs; positions are saved per player, never reorder)\nexport const ALBUM = {\n${Object.entries(out).map(([k, v]) => `  '${k}': ${JSON.stringify(v)}`).join(',\n')}\n};\n`);
low.sort((a, b) => a[2] - b[2]); console.log(Object.keys(out).length, 'pages; rarest 6th symbol (wins in 12000 rounds):', low.slice(0, 8).join(' | '), 'not six:', low.filter(x => x[1] !== 6).join(' | '));
