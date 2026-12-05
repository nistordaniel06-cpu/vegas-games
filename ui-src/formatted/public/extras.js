import { esc as d, credit as x, count as b, when as k, icon as C } from "./ui.js";
import { sound as z } from "./sound.js";
import { bonusOffer as Qb } from "./push.js";
const u = (a, e = document) => e.querySelector(a), P = ["#c98a4b", "#c9d1dc", "#f0c970", "#9fe3e0", "#b9a6ff"];
let s;
export function initExtras(a) {
  s = a, document.addEventListener("click", (e) => {
    const t = e.target;
    if (t.closest("[data-bonus]")) {
      e.preventDefault(), B();
      return;
    }
    if (t.closest("[data-cashback]")) {
      T(t.closest("[data-cashback]"));
      return;
    }
    const i = t.closest("[data-exclude]");
    if (i) {
      S(+i.dataset.exclude, i);
      return;
    }
  }), document.addEventListener("submit", (e) => {
    e.target.matches("#limitForm") && (e.preventDefault(), F(e.target));
  });
}
export function bonusButton(a) {
  return !a || !a.bonusReady || a.excludedUntil ? "" : '<button type="button" class="btn gold small bonusBtn" data-bonus>🎁<span>Bonus zilnic</span></button>';
}
export function boardHTML(a) {
  return '<section class="board" aria-labelledby="boardTitle"><div class="browseHead"><h2 id="boardTitle">Clasament săptămânal</h2><small>Cele mai mari câștiguri de luni încoace</small></div>' + (a?.length ? '<ol class="boardList">' + a.map((e, t) => '<li><span class="rank r' + (t + 1) + '">' + (t + 1) + "</span><div><b>" + d(e.name) + "</b><small>" + d(e.game) + " · ×" + String(e.mult).replace(".", ",") + '</small></div><strong class="num">' + x(e.amount) + "</strong></li>").join("") + "</ol>" : '<p class="hint">Încă niciun câștig săptămâna aceasta. Primul câștig intră în clasament.</p>') + "</section>";
}
export function vipHTML(a, e) {
  const t = a.vip;
  if (!t) return "";
  const i = t.next, n = i ? Math.min(100, Math.round(t.wagered / i.at * 100)) : 100;
  return '<section class="vipCard" style="--vip:' + P[t.level] + '" aria-labelledby="vipTitle"><div class="vipHead"><span class="vipGem" aria-hidden="true">◆</span><div><small>Nivel VIP</small><h2 id="vipTitle">' + d(t.name) + '</h2></div></div><ul class="vipPerks"><li><b>' + t.cashback + "%</b><small>cashback săptămânal din pierderi</small></li><li><b>×" + String(t.bonus).replace(".", ",") + "</b><small>bonus zilnic</small></li></ul>" + (i ? '<div class="vipProgress"><div class="bar"><i style="width:' + n + '%"></i></div><small>' + b(Math.floor(t.wagered)) + " / " + b(i.at) + " credite jucate până la " + d(i.name) + "</small></div>" : '<p class="hint">Ai atins cel mai înalt nivel.</p>') + (a.cashbackOwed > 0 ? '<button type="button" class="btn gold wide" data-cashback>Încasează cashback ' + x(a.cashbackOwed) + "</button>" : '<p class="fine">Cashback-ul se calculează luni pentru săptămâna trecută, din pierderea netă la rotiri.</p>') + '<details class="vipAll"><summary>Toate nivelurile</summary><ol>' + (e || []).map((l) => "<li><b>" + d(l.name) + "</b> · de la " + b(l.at) + " credite jucate · cashback " + l.cashback + "% · bonus ×" + String(l.bonus).replace(".", ",") + "</li>").join("") + "</ol></details></section>";
}
async function T(a) {
  a.disabled = true;
  try {
    const e = await s.api({ action: "cashback" });
    s.state().user = e, z.sent(), s.render(), s.toast("Cashback-ul a intrat în sold.");
  } catch (e) {
    a.disabled = false, s.toast(e.message);
  }
}
function L(a, e) {
  const t = a.length, i = 140, n = ["#3a1218", "#2a2316", "#1d2a2a", "#2a1f36", "#3a1218", "#2a2316", "#1d2a2a", "#2a1f36"];
  let l = "";
  for (let c = 0; c < t; c++) {
    const r = c / t * 2 * Math.PI - Math.PI / 2 - Math.PI / t, o = r + 2 * Math.PI / t, p = (w) => [150 + i * Math.cos(w), 150 + i * Math.sin(w)], [h, m] = p(r), [f, M] = p(o), v = (r + o) / 2;
    l += '<path d="M150 150L' + h.toFixed(1) + " " + m.toFixed(1) + "A" + i + " " + i + " 0 0 1 " + f.toFixed(1) + " " + M.toFixed(1) + 'Z" fill="' + n[c] + '" stroke="#f0c97055"/>';
    const y = 150 + i * 0.66 * Math.cos(v), g = 150 + i * 0.66 * Math.sin(v);
    l += '<text x="' + y.toFixed(1) + '" y="' + g.toFixed(1) + '" transform="rotate(' + (v * 180 / Math.PI + 90).toFixed(1) + " " + y.toFixed(1) + " " + g.toFixed(1) + ')" text-anchor="middle" dominant-baseline="middle">' + b(Math.round(a[c] * e)) + "</text>";
  }
  return '<svg viewBox="0 0 300 300" aria-hidden="true"><circle cx="150" cy="150" r="146" fill="#0b0a0c" stroke="#f0c970" stroke-width="4"/><g class="wheelRot">' + l + '</g><circle cx="150" cy="150" r="26" fill="#f0c970"/><text x="150" y="151" class="wheelHub" text-anchor="middle" dominant-baseline="middle">CrX</text></svg>';
}
function B() {
  const a = s.state().user;
  if (!a) return;
  const e = u("#sheet"), t = u("#sheetBody"), i = s.state().prizes || [10, 20, 30, 50, 75, 100, 200, 500], n = a.vip?.bonus || 1;
  t.innerHTML = '<div class="wheelBox"><h2 id="sheetTitle">Bonus zilnic</h2><p class="hint">Învârte roata o dată pe zi. Premiul intră direct în sold' + (n > 1 ? " (×" + String(n).replace(".", ",") + " pentru nivelul tău VIP)" : "") + '.</p><div class="wheel"><span class="wheelPin" aria-hidden="true">▼</span>' + L(i, n) + '</div><p class="wheelResult" role="status" aria-live="polite"></p><button type="button" class="btn red wide" data-wheel-spin>Învârte roata</button><button type="button" class="btn ghost wide" data-wheel-close>Închide</button></div>';
  const l = u(".wheelRot", t), c = u("[data-wheel-spin]", t), r = u(".wheelResult", t);
  u("[data-wheel-close]", t).onclick = () => e.close(), c.onclick = async () => {
    c.disabled = true, r.textContent = "";
    try {
      const o = await s.api({ action: "dailyBonus" }), p = i.length, h = 360 * 6 - o.won.index * 360 / p, m = matchMedia("(prefers-reduced-motion: reduce)").matches;
      l.style.transition = m ? "none" : "transform 3.6s cubic-bezier(.12,.67,.15,1)", l.style.transform = "rotate(" + h + "deg)", await new Promise((f) => setTimeout(f, m ? 50 : 3700)), s.state().user = o.user, z.fanfare("bronze"), r.innerHTML = 'Ai câștigat <b class="num">' + x(o.won.amount) + "</b>!", c.hidden = true, s.render(), Qb(r);
    } catch (o) {
      r.textContent = o.message, c.disabled = false;
    }
  }, e.open || e.showModal();
}
export function limitsHTML(a) {
  const e = a.limits || {}, t = a.excludedUntil;
  return '<section class="page limits" aria-labelledby="pageTitle"><div class="pageHead"><a class="iconBtn" href="#/profil" aria-label="Înapoi la profil">' + C.back + '</a><h1 id="pageTitle">Joc responsabil</h1></div>' + (t ? '<p class="notice bad">Pauză de joc activă până ' + d(k(t)) + ". Până atunci nu poți juca și nu poți cumpăra credite.</p>" : "") + '<form class="panel" id="limitForm" novalidate><h2 class="panelTitle">Limită zilnică de cumpărare</h2><p class="hint">Cât poți cumpăra cel mult într-o zi. O limită mai mică se aplică imediat; una mai mare sau eliminarea ei se aplică după 24 de ore.</p><div class="formRow"><label for="dailyLimit">Limită pe zi (€)</label><input id="dailyLimit" name="daily" inputmode="numeric" placeholder="fără limită" value="' + (e.daily ?? "") + '"></div>' + (e.next ? '<p class="fine">Se schimbă în ' + (e.next.value === null ? "fără limită" : e.next.value + " €") + " la " + d(k(e.next.at)) + ".</p>" : "") + '<p class="err" id="limitErr" role="alert"></p><button class="btn gold wide" type="submit">Salvează limita</button></form><section class="panel"><h2 class="panelTitle">Pauză de joc</h2><p class="hint">Blochează jocul și casieria pentru o perioadă. Pauza nu poate fi scurtată după ce o pornești.</p><div class="cashRow">' + [[1, "24 de ore"], [7, "7 zile"], [30, "30 de zile"]].map(([i, n]) => '<button type="button" class="btn outline small" data-exclude="' + i + '">' + n + "</button>").join("") + '</div></section><p class="fine">Jocurile sunt pentru persoane de peste 18 ani. Joacă doar cu sume pe care ți le permiți. <a href="/termeni.html">Termeni și condiții</a></p></section>';
}
async function F(a) {
  const e = u("#limitErr");
  e.textContent = "";
  const t = a.daily.value.trim().replace(/[\s.]/g, ""), i = t === "" ? null : Number(t);
  if (i !== null && (!Number.isInteger(i) || i < 5)) {
    e.textContent = "Scrie o sumă întreagă de cel puțin 5 €, sau lasă gol pentru fără limită.";
    return;
  }
  const n = a.querySelector("[type=submit]");
  n.disabled = true;
  try {
    s.state().user = await s.api({ action: "limits", daily: i }), s.render(), s.toast("Limita a fost salvată.");
  } catch (l) {
    e.textContent = l.message;
  } finally {
    n.disabled = false;
  }
}
async function S(a, e) {
  const t = { 1: "24 de ore", 7: "7 zile", 30: "30 de zile" }[a];
  if (!e.dataset.armed) {
    document.querySelectorAll("[data-exclude][data-armed]").forEach((i) => {
      delete i.dataset.armed, i.textContent = i.dataset.label;
    }), e.dataset.label = e.textContent, e.dataset.armed = "1", e.textContent = "Confirmă pauza: " + t, e.classList.add("red");
    return;
  }
  e.disabled = true;
  try {
    s.state().user = await s.api({ action: "exclude", days: a }), s.render(), s.toast("Pauza de joc a început.");
  } catch (i) {
    e.disabled = false, s.toast(i.message);
  }
}
