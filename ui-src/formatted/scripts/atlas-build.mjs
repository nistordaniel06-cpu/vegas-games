import { readFileSync as b, writeFileSync as g, mkdirSync as w, copyFileSync as S } from "node:fs";
import { atlas as A } from "../public/atlas.js";
const C = JSON.parse(b("node_modules/@iconify-json/game-icons/icons.json", "utf8")).icons, L = b("scripts/night.html", "utf8"), G = ["#e9bf77", "#b2b9ff", "#ffac90", "#97d6b5", "#bcd8ff", "#deb1ef", "#eed38e"], M = (t) => [1, 3, 5].map((o) => parseInt(t.slice(o, o + 2), 16)), a = (t, o, s) => "#" + M(t).map((i, p) => Math.round(i + (M(o)[p] - i) * s).toString(16).padStart(2, "0")).join(""), B = (t) => {
  let o = 2166136261;
  for (const s of t) o = Math.imul(o ^ s.charCodeAt(0), 16777619);
  return () => (o = Math.imul(o ^ o >>> 15, 2246822507), o = Math.imul(o ^ o >>> 13, 3266489909), ((o ^= o >>> 16) >>> 0) / 4294967296);
}, N = (t) => {
  const o = C[t]?.body;
  if (!o) throw Error("Missing icon " + t);
  return o;
}, e = (t) => Math.round(t * 10) / 10, v = (t, o) => '<filter id="' + t + 'b" x="-25%" y="-25%" width="150%" height="150%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="5" result="blur"/><feSpecularLighting in="blur" surfaceScale="6" specularConstant=".9" specularExponent="22" lighting-color="#fff4dc" result="spec"><fePointLight x="120" y="-60" z="260"/></feSpecularLighting><feComposite in="spec" in2="SourceAlpha" operator="in" result="spec"/><feComposite in="SourceGraphic" in2="spec" operator="arithmetic" k1="0" k2="1" k3=".75" k4="0" result="lit"/><feGaussianBlur in="SourceAlpha" stdDeviation="14" result="g"/><feFlood flood-color="' + o + '" flood-opacity=".75"/><feComposite in2="g" operator="in" result="glow"/><feOffset in="SourceAlpha" dy="10" result="o"/><feGaussianBlur in="o" stdDeviation="9" result="o"/><feFlood flood-color="#000" flood-opacity=".6"/><feComposite in2="o" operator="in" result="shadow"/><feMerge><feMergeNode in="glow"/><feMergeNode in="shadow"/><feMergeNode in="lit"/></feMerge></filter><filter id="' + t + 's" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3"/></filter><filter id="' + t + 'k" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter>', h = (t, o) => '<linearGradient id="' + t + '" x1="0" y1="0" x2=".55" y2="1"><stop stop-color="' + a(o, "#ffffff", 0.85) + '"/><stop offset=".38" stop-color="' + a(o, "#ffffff", 0.25) + '"/><stop offset=".62" stop-color="' + o + '"/><stop offset=".8" stop-color="' + a(o, "#ffffff", 0.55) + '"/><stop offset="1" stop-color="' + a(o, "#000000", 0.35) + '"/></linearGradient>', u = (t, o, s, i, p, n = "") => '<g transform="translate(' + e(s) + " " + e(i) + ") scale(" + e(p / 512 * 1e3) / 1e3 + ')"' + n + ">" + N(t).replaceAll("currentColor", o) + "</g>";
function I(t) {
  const o = B(t.slug), s = t.accent, i = a(s, "#06050a", 0.82), p = a(s, "#06050a", 0.5), n = a(s, "#ffffff", 0.55), k = "#f0c970";
  let y = "";
  for (let l = 0; l < 18; l++) {
    const f = l / 18 * Math.PI * 2 + o() * 0.1, r = 0.05 + o() * 0.05;
    y += '<path d="M360 210L' + e(360 + Math.cos(f - r) * 620) + " " + e(210 + Math.sin(f - r) * 620) + "L" + e(360 + Math.cos(f + r) * 620) + " " + e(210 + Math.sin(f + r) * 620) + 'Z"/>';
  }
  let m = "";
  for (let l = 0; l < 26; l++) {
    const f = o() * 720, r = o() * 460, c = 2 + o() * 9;
    m += '<circle cx="' + e(f) + '" cy="' + e(r) + '" r="' + e(c) + '" opacity="' + e(0.15 + o() * 0.45) + '"/>';
  }
  let x = "";
  for (let l = 0; l < 7; l++) {
    const f = 80 + o() * 560, r = 40 + o() * 330, c = 6 + o() * 10;
    x += '<path transform="translate(' + e(f) + " " + e(r) + ')" d="M0 ' + -c + "Q1.5 -1.5 " + c + " 0Q1.5 1.5 0 " + c + "Q-1.5 1.5 " + -c + " 0Q-1.5 -1.5 0 " + -c + 'Z"/>';
  }
  const d = (l, f, r, c) => '<g transform="translate(' + l + " " + f + ") rotate(" + c + ') scale(1 .82)"><circle r="' + r + '" fill="url(#cg)"/><circle r="' + e(r * 0.72) + '" fill="none" stroke="#8a5a14" stroke-width="' + e(r * 0.09) + '" opacity=".55"/><path d="M' + e(-r * 0.25) + " " + e(-r * 0.3) + "L" + e(r * 0.25) + " " + e(r * 0.3) + "M" + e(r * 0.25) + " " + e(-r * 0.3) + "L" + e(-r * 0.25) + " " + e(r * 0.3) + '" stroke="#8a5a14" stroke-width="' + e(r * 0.12) + '" stroke-linecap="round" opacity=".6"/></g>';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 460"><defs><radialGradient id="bg" cx=".5" cy=".42" r=".75"><stop stop-color="' + p + '"/><stop offset=".55" stop-color="' + i + '"/><stop offset="1" stop-color="#050408"/></radialGradient><radialGradient id="spot" cx=".5" cy=".45" r=".5"><stop stop-color="' + n + '" stop-opacity=".75"/><stop offset=".45" stop-color="' + s + '" stop-opacity=".35"/><stop offset="1" stop-color="' + s + '" stop-opacity="0"/></radialGradient><radialGradient id="floor" cx=".5" cy=".5" r=".5"><stop stop-color="' + n + '" stop-opacity=".55"/><stop offset="1" stop-color="' + s + '" stop-opacity="0"/></radialGradient><radialGradient id="vig" cx=".5" cy=".45" r=".72"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".7"/></radialGradient><radialGradient id="cg" cx=".35" cy=".3" r=".8"><stop stop-color="#fff6cf"/><stop offset=".45" stop-color="' + k + '"/><stop offset="1" stop-color="#9a6418"/></radialGradient><linearGradient id="ring" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fbe7a6"/><stop offset=".5" stop-color="#b9852f"/><stop offset="1" stop-color="#fbe7a6"/></linearGradient>' + h("hero", a(s, "#f3d9a0", 0.45)) + h("side", s) + v("f", s) + '</defs><rect width="720" height="460" fill="url(#bg)"/><g fill="' + n + '" opacity=".07">' + y + '</g><ellipse cx="360" cy="200" rx="330" ry="240" fill="url(#spot)"/><g fill="' + n + '" filter="url(#fk)">' + m + '</g><g opacity=".55" filter="url(#fs)">' + u(t.symbols[1], "url(#side)", 18, 120, 230, " ") + u(t.symbols[2], "url(#side)", 472, 120, 230, " ") + '</g><circle cx="360" cy="190" r="184" fill="none" stroke="url(#ring)" stroke-width="3" opacity=".55"/><circle cx="360" cy="190" r="169" fill="none" stroke="' + n + '" stroke-width="1.5" stroke-dasharray="1 9" opacity=".5"/><ellipse cx="360" cy="400" rx="250" ry="38" fill="url(#floor)"/><g filter="url(#fb)">' + u(t.symbols[0], "url(#hero)", 195, 22, 330) + "</g>" + d(110, 388, 30, -18) + d(158, 412, 22, 14) + d(612, 392, 28, 22) + d(570, 420, 18, -8) + '<g fill="#fff6d8">' + x + '</g><rect width="720" height="460" fill="url(#vig)"/></svg>';
}
function D(t, o, s) {
  const i = G[s % G.length];
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs>' + h("m", i) + v("s", i) + '</defs><g filter="url(#sb)">' + u(o, "url(#m)", 56, 56, 400) + "</g></svg>";
}
for (const t of A) {
  const o = "public/atlas-art/" + t.slug;
  w(o, { recursive: true }), w("public/play/" + t.slug, { recursive: true });
  for (const [s, i] of [...t.symbols, "star-shuriken"].entries()) g(o + "/" + s + ".svg", D(t, i, s));
  g(o + "/cover.svg", I(t)), g("public/play/" + t.slug + "/index.html", L.replaceAll("GAME_TITLE", t.title).replace("CRX CASINO · NIGHTS", "CRX CASINO · ATLAS"));
}
for (const t of ["atlas-notice.txt", "atlas-art.txt"]) S("scripts/" + t, "public/credits/" + t);
{
  const p = "public/app.js", s = b(p, "utf8"), n = s.replace(/("#foot"\)\.innerHTML=)[^]*?(\}function )/, `$1'<p><img class="footLogo" src="/brand/mono.webp" alt="" width="160" height="59" loading="lazy"><b>CrX Casino</b> · <a href="/licente.html">Licențe</a></p>'$2`);
  n !== s && g(p, n);
}
