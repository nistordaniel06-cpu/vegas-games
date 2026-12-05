import { readFileSync as p, writeFileSync as m } from "node:fs";
import { editions as u } from "./editions.mjs";
const s = (o) => p(o, "utf8"), n = "scripts/build.mjs", a = s(n).replace("mkdirSync('public/credits'", `prepare(root,slugs);
mkdirSync('public/credits'`);
if (a === s(n)) throw Error("Missing build hook");
m("scripts/compile.mjs", `import {prepare} from './prepare.mjs';
` + a), await import("./compile.mjs"), await import("./night-build.mjs"), await import("./atlas-build.mjs");
const { slugs: e } = await import("../public/catalog.js"), { engines: c } = await import("../lib/engines.js");
if (e.length !== 50 || c.length !== e.length) throw Error("Incomplete catalog");
const { atlas: l } = await import("../public/atlas.js"), f = JSON.parse(s("scripts/atlas-data.json"));
for (const o of [e, l.map((r) => r.source), l.map((r) => r.symbols[0]), f.map((r) => JSON.stringify(r.strips))]) if (new Set(o).size !== o.length) throw Error("Duplicate catalog entry, source, cover or reel set");
for (const [o, r] of e.entries()) {
  for (let i = 0; i < 120; i++) {
    const t = c[o]({ next: Math.random });
    if (!Number.isFinite(t.totalWin) || t.totalWin < 0) throw Error("Invalid game " + r);
  }
  if (!s("public/play/" + r + "/index.html").includes("CrX Casino")) throw Error("Missing brand " + r);
}
const { originalRules: d } = await import("../public/lobby.js");
for (const [o, , r, , , i] of u) {
  const t = d[o];
  if (!t || (r ? t.bonus?.[0] !== r || t.bonus?.[1] !== i : t.bonus !== null)) throw Error("Lobby rules out of date for " + o);
}
console.log("Verified 50 CrX Casino games.");
await import("./icons.mjs");
