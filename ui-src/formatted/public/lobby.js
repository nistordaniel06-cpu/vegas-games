import { atlas as c } from "./atlas.js";
import { games as g, slugs as o, originalCount as x } from "./catalog.js";
import { nights as d, nightHelp as h } from "./nights.js";
import { arcade as p } from "./arcade.js";
import { esc as w } from "./ui.js";
const A = ["Toate", "Originals", "Nights", "Arcade", "Atlas"], v = ["#824115", "#874b20", "#115a5e", "#176179", "#7c4b24", "#573747", "#713d75", "#254d70", "#4d3b75", "#41367d", "#8e3944", "#754128"], m = ["WOLF", "ANUBIS", "JELLYFISH", "DRAGON", "COBRA", "GALLEON", "UNICORN", "TRACTOR", "PINEAPPLE", "BELL", "X", "MELON"], b = { "papyrus-mirror": { grid: "5×3", lines: 10, text: "Papirusul este wild și scatter. Trei papirusuri pornesc 10 rotiri gratuite cu un simbol care se extinde pe role.", bonus: ["Mirror", 2, "simbolurile din colțurile de sus coincid"] }, "harvest-cross": { grid: "5×3", lines: 25, text: "Simbolurile câștigătoare dispar și altele cad în locul lor cât timp tabla plătește. Trei tractoare deschid scara de premii a hambarului.", bonus: ["Cross", 2, "simbolurile din capetele diagonalei coincid"] }, "island-triad": { grid: "5×3", lines: 9, text: "Banana este wild și dublează câștigurile pe care le completează. Trei valize plătesc oriunde și pornesc 45 de rotiri gratuite.", bonus: ["Triad", 3, "primele trei role au același simbol pe diagonală"] }, "coral-crown": { grid: "5×3", lines: 10, text: "Țestoasa este wild și dublează câștigurile pe care le completează. Trei scoici pornesc 15 rotiri gratuite în care fiecare câștig se triplează.", bonus: ["Crown", 2, "simbolurile din colțurile de jos coincid"] }, "solar-twins": { grid: "5×3", lines: 10, text: "Discul solar este wild și scatter. Trei discuri pornesc 10 rotiri gratuite în care cea mai bună combinație se extinde pe toate liniile.", bonus: ["Twins", 2, "capetele rândului central coincid"] }, "ronin-seal": { grid: "5×3", lines: 20, text: "Samuraiul este wild și simbolul de top. Trei gonguri pornesc 10 rotiri gratuite în care un samurai transformă întreaga rolă în wild.", bonus: ["Seal", 2, "colțurile diagonalei inverse coincid"] }, "enchanted-echo": { grid: "5×3", lines: 10, text: "Vrăjitoarea este wild și simbolul de top. Trei felinare pornesc 10 rotiri gratuite în care un simbol acoperă primele două sau trei role.", bonus: ["Echo", 3, "simbolurile din colțurile de sus coincid"] }, "ocean-compass": { grid: "5×3", lines: 10, text: "Căpitanul este wild și simbolul de top. Trei galioane pornesc 10 rotiri gratuite în care și galionul devine wild.", bonus: ["Compass", 3, "simbolurile din capetele diagonalei coincid"] }, "jade-triad": { grid: "5×3", lines: 20, text: "Monarhul este wild și dublează câștigurile pe care le completează. Doi moștenitori pornesc între 25 și 45 de rotiri gratuite.", bonus: ["Triad", 4, "primele trei role au același simbol pe diagonală"] }, "nova-sevens": { grid: "3×3", lines: 5, text: "Fruct clasic pe trei role, fără wild și fără rotiri gratuite. Plătesc doar trei simboluri identice, iar șeptarul este simbolul de top.", bonus: ["Nova", 3, "simbolurile din colțurile de jos coincid"] }, "nitro-pulse": { grid: "3×3", lines: 5, text: "Plătesc doar trei simboluri identice. Un ecran plin de prune, portocale, lămâi sau cireșe dublează fiecare linie.", bonus: ["Pulse", 3, "capetele rândului central coincid"] }, "ember-crown": { grid: "5×3", lines: 5, text: "Fruct clasic, fără wild și fără rotiri gratuite. Șeptarul este simbolul de top, iar cireșele plătesc de la două. Trei sau mai multe stele oriunde plătesc miza totală, pe lângă linii.", bonus: null } };
function f(r) {
  const e = o[r], i = c.find((t) => t.slug === e);
  if (i) return { type: "Atlas", detail: i.tag, tone: i.accent, kind: "atlas", cover: "/atlas-art/" + e + "/cover.svg", art: "/atlas-art/" + e + "/cover.svg" };
  const s = p.find((t) => t.slug === e);
  if (s) {
    const t = e === "prism-vault";
    return { type: "Arcade", detail: s.tag, tone: t ? "#5c429a" : "#9b5935", kind: t ? "prism" : "karma", cover: "/arcade-art/" + e + "/" + (t ? 4 : 10) + ".webp", art: "/arcade-art/" + e + "/" + (t ? 4 : 10) + ".webp" };
  }
  const a = d.find((t) => t.slug === e);
  if (a) {
    const t = d.indexOf(a), n = "/play/" + a.art + "/assets/art/";
    return { type: "Nights", detail: a.lines + " linii · Hold & Win", tone: a.accent, kind: "nights", cover: n + "symbols/" + m[t] + ".webp", scene: n + "bg.webp", art: n + "symbols/" + m[t] + ".webp" };
  }
  const l = b[e];
  return { type: "Originals", detail: l.grid.startsWith("3") ? "3 role · " + l.lines + " linii" : "5 role · " + l.lines + " linii", tone: v[r] || "#754128", kind: "original", cover: "/tiles/" + e + ".webp", scene: "/play/" + e + "/assets/art/bg.webp", art: "/tiles/" + e + ".webp" };
}
function N(r) {
  const e = o[r], i = c.find((n) => n.slug === e), s = p.find((n) => n.slug === e), a = d.find((n) => n.slug === e);
  if (i) return { chips: [i.cols + " role", i.tag.split(" · ")[0]], text: u(i.help) };
  if (s) return { chips: [s.cols + " role", s.tag.split(" · ").pop()], text: u(s.help) };
  if (a) return { chips: ["5 role", a.lines + " linii"], text: u(h(a)) };
  const l = b[e], t = [l.text];
  return l.bonus && t.push("Bonus " + l.bonus[0] + " ×" + l.bonus[1] + ": câștigul rundei se multiplică atunci când " + l.bonus[2] + "."), { chips: [l.grid[0] + " role", l.lines + " linii"], text: u(t.join(" ")) };
}
function u(r) {
  return r.split(/(?<=\.)\s+/).filter(Boolean);
}
function T(r, { eager: e = false } = {}) {
  const i = f(r), s = i.kind === "nights" ? '<img class="scene" alt="" src="' + i.scene + '" loading="' + (e ? "eager" : "lazy") + '" decoding="async">' : "";
  return '<span class="cover ' + i.kind + '" style="--tone:' + i.tone + '">' + s + '<img class="art" alt="" src="' + i.cover + '" loading="' + (e ? "eager" : "lazy") + '" decoding="async"></span>';
}
function C(r, { fav: e = false, eager: i = false } = {}) {
  const s = f(r);
  return '<a class="card" href="#/joc/' + o[r] + '" data-game="' + r + '">' + T(r, { eager: i }) + '<span class="cardText"><small>' + s.type + "</small><b>" + w(g[r]) + "</b></span>" + (e ? '<span class="favMark" title="În favorite"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3.2 2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 17l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z"/></svg><span class="sr">În favorite</span></span>' : "") + "</a>";
}
function P(r) {
  return [c[0], c[1], ...p, ...d].map((i) => o.indexOf(i.slug)).find((i) => i >= 0 && !r.hidden.includes(i) && i !== r.featured) ?? null;
}
export { C as cardHTML, A as collections, T as coverHTML, f as edition, g as games, x as originalCount, b as originalRules, N as rules, P as secondaryPick, o as slugs };
