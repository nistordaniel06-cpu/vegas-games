import { games as T, slugs as v, collections as ie, edition as M, rules as je, coverHTML as oe, cardHTML as Ae, secondaryPick as Ce } from "./lobby.js";
import { profileHTML as Ee, lookHTML as xe, creditsHTML as qe, favoritesHTML as Me, portrait as He, cashierHTML as ze, pendingCash as Ie } from "./member.js";
import { bandHTML as ce, animate as le, openGame as De } from "./jackpot.js";
import { sound as ue } from "./sound.js";
import { initExtras as Fe, bonusButton as Pe, boardHTML as Je, limitsHTML as Ne } from "./extras.js";
import "./member-style.js";
import { initPush as Qp, refresh as Qr } from "./push.js";
import { esc as y, fold as P, credit as G, amount as Be, icon as f, count as Z } from "./ui.js";
const o = (e, t = document) => t.querySelector(e), x = (e, t = document) => [...t.querySelectorAll(e)], L = o("#view"), d = o("#player"), I = o("#gameFrame"), R = o("#toast"), O = location.pathname.replace(/\/$/, "") === "/admin", de = matchMedia("(prefers-reduced-motion: reduce)");
let s = { config: { headline: T[0], hidden: [], featured: 0, maintenance: false }, user: null, admin: false, jackpot: null }, H = false, K = false, V = false, pe = 0, Q = /* @__PURE__ */ new Set();
const D = (() => {
  try {
    return JSON.parse(sessionStorage.getItem("cg-browse") || "{}");
  } catch {
    return {};
  }
})(), c = { filter: ie.includes(D.filter) ? D.filter : "Toate", query: typeof D.query == "string" ? D.query : "", scroll: D.scroll || {}, origin: D.origin || "#/" };
function q() {
  try {
    sessionStorage.setItem("cg-browse", JSON.stringify(c));
  } catch {
  }
}
async function j(e) {
  let t;
  try {
    t = await fetch("/api/club", e ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(e) } : { cache: "no-store" });
  } catch {
    throw Error("Conexiune indisponibilă. Verifică internetul și încearcă din nou.");
  }
  const a = await t.json().catch(() => ({}));
  if (!t.ok) throw Object.assign(Error(a.error || "Serviciul nu a răspuns. Încearcă din nou."), { status: t.status });
  return a;
}
async function S() {
  const e = await j(), t = K && !e.user && !V;
  return s = e, H = true, K = !!e.user, V = false, t && l("Sesiunea a expirat. Intră din nou în cont."), e;
}
function l(e) {
  R.textContent = "", requestAnimationFrame(() => {
    R.textContent = e, R.classList.add("show");
  }), clearTimeout(l.t), l.t = setTimeout(() => R.classList.remove("show"), 4200);
}
function k() {
  const e = location.hash.replace(/^#/, "") || "/", [t, a = ""] = e.split("?"), n = t.split("/").filter(Boolean);
  return { name: n[0] || "lobby", arg: n[1] || "", params: new URLSearchParams(a), key: "#" + t };
}
const W = ["lobby", "catalog", "favorite"];
function g(e, { replace: t = false } = {}) {
  if (location.hash === e || !location.hash && e === "#/") return h();
  t ? history.replaceState(null, "", e) : history.pushState(null, "", e), h();
}
addEventListener("popstate", () => h());
let E = null;
function ee() {
  E && W.includes(E.name) && (c.scroll[E.key] = scrollY, q());
}
const Re = [["#/", "Lobby", "lobby", f.home], ["#/catalog", "Catalog", "catalog", f.grid], ["#/favorite", "Favorite", "favorite", f.star], ["#/casierie", "Casierie", "casierie", f.cashier], ["#/profil", "Profil", "profil", f.user]];
function U(e) {
  document.body.dataset.clubTheme = "club";
  const t = e.name === "joc" ? Oe(c.origin) : ["intra", "cont-nou"].includes(e.name) ? "profil" : e.name, a = O ? '<a href="/admin" aria-current="page"><span class="navIcon">' + f.shield + '</span><span>Administrare</span></a><a href="/"><span class="navIcon">' + f.home + "</span><span>Lobby</span></a>" : Re.map(([i, r, u, m]) => '<a href="' + i + '"' + (t === u ? ' aria-current="page"' : "") + '><span class="navIcon">' + m + "</span><span>" + r + "</span></a>").join("");
  x("[data-nav]").forEach((i) => i.innerHTML = a);
  const n = s.user;
  o("#account").innerHTML = O ? s.admin ? '<span class="adminTag">Admin</span>' : "" : n ? '<a class="avatarLink" href="#/profil" aria-label="Profilul lui ' + y(n.name) + '">' + He(n, "sm") + '</a><a class="balancePill" href="#/profil/credite" aria-label="Sold ' + G(n.balance) + ', deschide istoricul">' + f.coins + '<span class="num">' + G(n.balance) + "</span></a>" : '<a class="btn outline small" href="#/intra">' + f.user + "<span>Intră în cont</span></a>", x("[data-search]").forEach((i) => {
    document.activeElement !== i && (i.value = c.query);
  }), o("#foot").innerHTML = '<p><img class="footLogo" src="/brand/mono.webp" alt="" width="160" height="59" loading="lazy"><b>CrX Casino</b> · <a href="/licente.html">Licențe</a></p>';
}
function Oe(e) {
  return e.startsWith("#/catalog") ? "catalog" : e.startsWith("#/favorite") ? "favorite" : "lobby";
}
function Ve() {
  const e = s.config;
  return T.map((t, a) => a).filter((t) => !e.hidden.includes(t));
}
function We() {
  let e = Ve();
  c.filter !== "Toate" && (e = e.filter((a) => M(a).type === c.filter));
  const t = P(c.query.trim());
  return t && (e = e.filter((a) => P(T[a]).includes(t) || P(M(a).type).includes(t))), e;
}
function fe() {
  return '<div class="chips" role="group" aria-label="Colecții">' + ie.map((e) => '<button type="button" class="chip" data-filter="' + e + '" aria-pressed="' + (c.filter === e) + '">' + e + "</button>").join("") + "</div>";
}
function te() {
  const e = We(), t = s.user?.favorites || [], a = [];
  return c.filter !== "Toate" && a.push(c.filter), c.query.trim() && a.push("„" + y(c.query.trim()) + "”"), '<p class="count" role="status">' + ((e.length === 1 ? "1 joc" : e.length + " jocuri") + (a.length ? " · " + a.join(" · ") : "")) + "</p>" + (e.length ? '<div class="grid">' + e.map((i, r) => Ae(i, { fav: t.includes(i), eager: r < 4 })).join("") + "</div>" : '<div class="empty"><p class="emptyTitle">Niciun joc găsit</p><p>Încearcă alt nume sau altă colecție.</p><button type="button" class="btn ghost" data-clear>Șterge filtrele</button></div>');
}
function _() {
  const e = o("#results");
  e && (e.innerHTML = te()), x("[data-filter]").forEach((t) => t.setAttribute("aria-pressed", String(t.dataset.filter === c.filter)));
}
function Ue() {
  const e = s.config, t = e.featured, a = M(t), n = Ce(e), i = e.headline && P(e.headline) !== P(T[t]) ? e.headline : a.detail, r = a.scene || "", u = s.user ? "Joacă" : "Vezi jocul";
  return '<div class="showcase"><article class="hero ' + a.kind + '" style="--tone:' + a.tone + '" aria-labelledby="heroTitle">' + (r ? '<img class="heroScene" src="' + r + '" alt="" fetchpriority="high">' : "") + '<img class="heroArt" src="' + a.art + '" alt="" fetchpriority="high"><div class="heroCopy"><p class="kicker">CrX · ' + a.type + '</p><h1 id="heroTitle" class="heroTitle">' + y(T[t]) + '</h1><p class="heroSub">' + y(i) + '</p><a class="btn gold" href="#/joc/' + v[t] + '" data-hero-play' + (e.maintenance ? ' aria-disabled="true"' : "") + ">" + f.play + u + "</a></div></article>" + (n !== null ? '<a class="pick" href="#/joc/' + v[n] + '" style="--tone:' + M(n).tone + '">' + oe(n) + '<span class="pickText"><small>Nou în ' + M(n).type + "</small><b>" + y(T[n]) + "</b><em>" + y(M(n).detail) + "</em></span></a>" : "") + "</div>";
}
function me() {
  return s.config.maintenance ? '<p class="notice" role="status">Jocurile sunt în pauză pentru mentenanță. Soldul și profilul rămân disponibile.</p>' : "";
}
function _e() {
  const e = s.user;
  return '<div class="welcome"><div class="welcomeText"><p class="welcomeHi">' + (e ? "Salut, " + y(e.name) + "!" : "Bine ai venit!") + '</p><p class="welcomeSub">Unde jucăm azi?</p></div><div class="welcomeSide">' + Pe(e) + '<a class="btn red" href="#/casierie">' + f.cashier + "<span>Casierie</span></a>" + (e ? '<a class="welcomeBal" href="#/profil/credite">Sold: <b class="num">' + G(e.balance) + "</b></a>" : "") + "</div></div>";
}
function $e() {
  return '<section class="page lobby">' + me() + _e() + Ue() + '<div id="jpBand">' + ce(s.jackpot, s.user) + "</div>" + Je(s.board) + '<section class="browse" aria-labelledby="browseTitle"><div class="browseHead"><h2 id="browseTitle">Toate jocurile</h2><a class="textLink" href="#/catalog">Caută ' + f.chevron + "</a></div>" + fe() + '<div id="results">' + te() + "</div></section></section>";
}
function Xe() {
  return '<section class="page catalog" aria-labelledby="pageTitle"><h1 id="pageTitle" class="pageTitle">Catalog jocuri</h1>' + me() + '<form class="catSearch" role="search" data-search-form><label class="field search big"><span class="sr">Caută un joc</span>' + f.search + '<input type="search" data-search placeholder="Caută un joc" autocomplete="off" enterkeyhint="search" value="' + y(c.query) + '"><button type="button" class="clearBtn" data-clear-query aria-label="Șterge căutarea"' + (c.query ? "" : " hidden") + ">" + f.close + "</button></label></form>" + fe() + '<div id="results">' + te() + "</div></section>";
}
function Ye(e) {
  const t = v.indexOf(e);
  if (t < 0) return '<section class="page"><div class="empty"><p class="emptyTitle">Jocul nu există</p><a class="btn ghost" href="#/catalog">Deschide catalogul</a></div></section>';
  const a = M(t), n = je(t), i = s.config, r = s.user, u = i.hidden.includes(t), m = i.maintenance, b = r?.favorites.includes(t);
  return '<section class="page sheet" aria-labelledby="pageTitle"><div class="sheetTop"><a class="iconBtn" href="' + c.origin + '" data-back aria-label="Înapoi">' + f.back + '</a><button type="button" class="iconBtn' + (b ? " starOn" : "") + '" data-fav="' + t + '" aria-pressed="' + !!b + '" aria-label="' + (b ? "Scoate din favorite" : "Adaugă la favorite") + '">' + f.star + '</button></div><div class="sheetArt" style="--tone:' + a.tone + '">' + oe(t, { eager: true }) + '</div><div class="sheetInfo"><p class="kicker">CrX · ' + a.type + '</p><h1 id="pageTitle" class="sheetTitle">' + y(T[t]) + '</h1><ul class="specs" aria-label="Configurație">' + n.chips.map((p) => "<li>" + y(p) + "</li>").join("") + '</ul><h2 class="sectionTitle">Reguli pe scurt</h2><ul class="ruleList">' + n.text.map((p) => "<li>" + y(p) + "</li>").join("") + "</ul>" + (u ? '<p class="notice">Jocul nu este disponibil momentan.</p>' : m ? '<p class="notice">Jocurile sunt în pauză pentru mentenanță.</p>' : "") + '<div class="actions"><button type="button" class="btn outline wide" data-play="' + t + '" data-mode="demo"' + (u || m ? " disabled" : "") + '>Joacă demo</button><button type="button" class="btn gold wide" data-play="' + t + '" data-mode="real"' + (u || m ? " disabled" : "") + '>Joacă cu credite</button></div><p class="fine">' + (r ? "Rotirile cu credite se înregistrează în contul tău." : "Demo-ul are un sold separat, fără cont. Pentru credite intră în cont: primești 10.000 de credite virtuale la înscriere.") + "</p></div></section>";
}
function Ge(e, t) {
  const a = t.get("motiv"), n = t.get("joc"), i = n && v.includes(n) ? T[v.indexOf(n)] : "";
  return '<section class="page auth" aria-labelledby="pageTitle"><div class="authArt" aria-hidden="true">' + ["ember-crown", "papyrus-mirror", "jade-triad", "coral-crown"].map((r) => '<img src="/tiles/' + r + '.webp" alt="">').join("") + '</div><img class="authLogo" src="/brand/logo.webp" alt="CrX Casino" width="360" height="179"><h1 id="pageTitle" class="pageTitle">' + (e ? "Creează cont" : "Intră în cont") + "</h1>" + (a === "expirat" ? '<p class="notice" role="alert">Sesiunea a expirat. Intră din nou în cont ca să continui.</p>' : "") + (i ? '<p class="hint">După autentificare se deschide ' + y(i) + ".</p>" : "") + (e ? '<p class="gift">' + f.gift + "<span><b>10.000 de credite virtuale</b> la înscriere, o singură dată.</span></p>" : "") + '<form class="authForm" novalidate data-auth="' + (e ? "register" : "login") + '"><div class="formRow"><label for="alias">Alias</label><input id="alias" name="name" autocomplete="username" autocapitalize="none" spellcheck="false" required minlength="3" maxlength="24" pattern="[A-Za-z0-9_\\-]{3,24}" aria-describedby="aliasHelp aliasErr"><small id="aliasHelp">3–24 caractere: litere latine, cifre, „_” și „-”.</small><small class="err" id="aliasErr" aria-live="polite"></small></div><div class="formRow"><label for="password">Parolă</label><div class="pw"><input id="password" type="password" name="password" autocomplete="' + (e ? "new-password" : "current-password") + '" required minlength="8" maxlength="128" aria-describedby="pwHelp pwErr"><button type="button" class="iconBtn" data-reveal aria-label="Arată parola" aria-pressed="false">' + f.eye + '</button></div><small id="pwHelp">Minimum 8 caractere.</small><small class="err" id="pwErr" aria-live="polite"></small></div>' + (e ? '<label class="checkRow"><input type="checkbox" name="adult" id="adult"><span>Am cel puțin 18 ani și accept <a href="/termeni.html" target="_blank" rel="noopener">termenii și condițiile</a>.</span></label>' : "") + '<p class="err formErr" id="formErr" role="alert"></p><button class="btn gold wide" type="submit">' + (e ? "Creează contul" : "Intră în cont") + '</button></form><p class="authSwitch">' + (e ? 'Ai deja cont? <a href="#/intra' + (n ? "?joc=" + y(n) : "") + '">Intră în cont</a>' : 'Nu ai cont? <a href="#/cont-nou' + (n ? "?joc=" + y(n) : "") + '">Creează cont</a>') + "</p></section>";
}
function Ze(e) {
  return /^[A-Za-z0-9_-]{3,24}$/.test(e);
}
function Ke() {
  const e = o("[data-auth]");
  if (!e) return;
  const t = e.dataset.auth === "register";
  o("[data-reveal]").onclick = (a) => {
    const n = a.currentTarget, i = o("#password"), r = i.type === "password";
    i.type = r ? "text" : "password", n.setAttribute("aria-pressed", String(r)), n.setAttribute("aria-label", r ? "Ascunde parola" : "Arată parola"), n.innerHTML = r ? f.eyeOff : f.eye;
  }, e.addEventListener("input", (a) => {
    const n = a.target.id === "alias" ? "aliasErr" : a.target.id === "password" ? "pwErr" : null;
    n && (o("#" + n).textContent = "", a.target.removeAttribute("aria-invalid"));
  }), e.onsubmit = async (a) => {
    a.preventDefault();
    const n = e.name.value.trim(), i = e.password.value;
    let r = false;
    const u = (b, p, C) => {
      o("#" + b).textContent = C, p.setAttribute("aria-invalid", C ? "true" : "false"), C && !r && (r = true, p.focus());
    };
    if (u("aliasErr", e.name, Ze(n) ? "" : "Aliasul are 3–24 caractere și folosește doar litere latine, cifre, „_” și „-”."), u("pwErr", e.password, i.length >= 8 && i.length <= 128 ? "" : "Parola are între 8 și 128 de caractere."), o("#formErr").textContent = "", !r && t && !e.adult.checked && (o("#formErr").textContent = "Bifează că ai cel puțin 18 ani și accepți termenii.", e.adult.focus(), r = true), r) return;
    const m = e.querySelector("[type=submit]");
    m.disabled = true, m.dataset.busy = "";
    try {
      await j({ action: t ? "register" : "login", name: n, password: i, ...t ? { adult: true } : {} }), await S();
      const b = k().params.get("joc");
      b && v.includes(b) ? (g(c.origin, { replace: true }), N(v.indexOf(b), "real")) : k().params.get("inapoi") === "casierie" ? g("#/casierie", { replace: true }) : g("#/profil", { replace: true }), l(t ? "Cont creat. Ai primit 10.000 de credite virtuale." : "Bine ai revenit, " + s.user.name + ".");
    } catch (b) {
      const p = b.message;
      o("#formErr").textContent = p === "Date incorecte." ? "Alias sau parolă greșită." : p === "Alias deja folosit." ? "Aliasul „" + n + "” este deja folosit. Alege altul." : p;
    } finally {
      m.disabled = false, delete m.dataset.busy;
    }
  };
}
function h() {
  if (O) return at();
  const e = k();
  if (e.name === "joaca" || e.name === "demo") {
    const r = v.indexOf(e.arg);
    if (r >= 0 && !d.open && e.arg === ye && Date.now() - ve < 1500) return history.replaceState(null, "", c.origin), h();
    r >= 0 && !d.open && N(r, e.name === "demo" ? "demo" : "real", { fromRoute: true }), r < 0 && g("#/", { replace: true });
    return;
  }
  d.open && ae({ fromRoute: true }), E && E.key !== e.key && (ee(), pe++);
  const t = E?.key === e.key;
  E = e, document.body.dataset.route = e.name, U(e);
  const a = s.user;
  let n = "";
  if (e.name === "lobby") n = $e();
  else if (e.name === "catalog") n = Xe();
  else if (e.name === "favorite") n = Me(a, s.config);
  else if (e.name === "joc") n = Ye(e.arg);
  else if (e.name === "intra" || e.name === "cont-nou") {
    if (a && H) {
      g("#/profil", { replace: true });
      return;
    }
    n = Ge(e.name === "cont-nou", e.params);
  } else if (e.name === "casierie") n = !a && !H ? '<section class="page"><p class="hint">Se încarcă casieria…</p></section>' : ze(a, s.cash, e.arg);
  else if (e.name === "profil") if (a) n = e.arg === "aspect" ? xe(a) : e.arg === "credite" ? qe(a) : e.arg === "limite" ? Ne(a) : Ee(a, s.vipLevels);
  else {
    if (H) {
      g("#/intra", { replace: true });
      return;
    }
    n = '<section class="page"><p class="hint">Se încarcă profilul…</p></section>';
  }
  else {
    g("#/", { replace: true });
    return;
  }
  W.includes(e.name) && (c.origin = e.key === "#/lobby" ? "#/" : e.key, q());
  const i = L.contains(document.activeElement) && document.activeElement.matches("[data-search]");
  if (L.innerHTML = n, Ke(), tt(), e.name === "casierie" && !t && a && S().then(() => {
    k().name === "casierie" && !d.open && h();
  }).catch(() => {
  }), e.name === "lobby" && le(L), e.name === "profil" && !e.arg && Qr(), W.includes(e.name)) {
    const r = c.scroll[e.key] || 0;
    t || (scrollTo({ top: r, behavior: "instant" }), Math.abs(scrollY - r) > 2 && requestAnimationFrame(() => scrollTo({ top: r, behavior: "instant" })));
  } else t || scrollTo({ top: 0, behavior: "instant" });
  if (!t && !i && e.name !== "lobby" && (o("h1", L)?.setAttribute("tabindex", "-1"), o("h1", L)?.focus({ preventScroll: true })), i) {
    const r = o("[data-search]", L);
    r?.focus(), r?.setSelectionRange(r.value.length, r.value.length);
  }
}
async function he(e) {
  if (!s.user) return l("Intră în cont ca să salvezi jocuri favorite."), false;
  if (Q.has(e)) return;
  Q.add(e);
  const t = [...s.user.favorites], a = !t.includes(e);
  s.user.favorites = a ? [...t, e] : t.filter((n) => n !== e), be(e);
  try {
    const n = await j({ action: "favorite", game: e });
    s.user = n, l(a ? T[e] + " a fost adăugat la favorite." : T[e] + " a fost scos din favorite.");
  } catch (n) {
    s.user.favorites = t, l("Favoritele nu au fost salvate: " + n.message);
  } finally {
    Q.delete(e), be(e), k().name === "favorite" && !d.open && h();
  }
}
function be(e) {
  const t = !!s.user?.favorites.includes(e);
  x('[data-fav="' + e + '"]').forEach((a) => {
    a.setAttribute("aria-pressed", String(t)), a.classList.toggle("starOn", t), a.closest(".favList") || a.setAttribute("aria-label", t ? "Scoate din favorite" : "Adaugă la favorite");
  }), d.open && A?.i === e && ge();
}
let A = null, J = false;
const z = o("#playerNotice");
function N(e, t, { fromRoute: a = false } = {}) {
  if (!H) {
    l("Se verifică soldul…"), S().then(() => N(e, t, { fromRoute: a })).catch((r) => l(r.message));
    return;
  }
  const n = s.config;
  if (!v[e] || n.hidden.includes(e)) {
    l("Jocul nu este disponibil momentan.");
    return;
  }
  if (n.maintenance) {
    l("Jocurile sunt în pauză pentru mentenanță.");
    return;
  }
  if (t === "real" && !s.user) {
    g("#/intra?joc=" + v[e]);
    return;
  }
  A = { i: e, mode: t };
  const i = "#/" + (t === "demo" ? "demo" : "joaca") + "/" + v[e];
  a || (k().name === "joc" && history.replaceState(null, "", c.origin), ee(), history.pushState(null, "", i), J = true), z.hidden = true, d.dataset.mode = t, d.setAttribute("aria-label", T[e] + (t === "demo" ? " · Demo" : "")), I.title = T[e] + (t === "demo" ? " · demo" : ""), ge(), document.body.classList.add("playing"), d.open || d.showModal(), !document.fullscreenElement && document.fullscreenEnabled && d.requestFullscreen?.({ navigationUI: "hide" }).catch(() => {
  }), we("/play/" + v[e] + "/index.html" + (t === "demo" ? "?demo" : "")), o("#playerClose").focus({ preventScroll: true });
}
function ge() {
  const e = o("#playerFav"), t = !!(A && s.user?.favorites.includes(A.i));
  e.setAttribute("aria-pressed", String(t)), e.setAttribute("aria-label", t ? "Scoate din favorite" : "Adaugă la favorite"), e.hidden = !s.user;
}
let $ = false, ve = 0, ye = "";
function we(e) {
  try {
    I.contentWindow.location.replace(e);
  } catch {
    I.src = e;
  }
}
function ae({ fromRoute: e = false } = {}) {
  if (!d.open) return;
  document.fullscreenElement && document.exitFullscreen().catch(() => {
  }), $ = true, ve = Date.now(), ye = A ? v[A.i] : "";
  const t = J;
  J = false, d.close(), document.body.classList.remove("playing"), !e && (t ? history.back() : g(c.origin, { replace: true }));
}
d.addEventListener("close", () => {
  we("about:blank"), A = null, document.body.classList.remove("playing"), z.hidden = true, !$ && (location.hash.startsWith("#/joaca/") || location.hash.startsWith("#/demo/")) && (J = false, history.replaceState(null, "", c.origin), h()), $ = false, S().then(() => {
    d.open || (h(), re());
  }).catch(() => {
  });
}), d.addEventListener("cancel", (e) => {
  e.preventDefault(), ae();
}), o("#playerClose").onclick = () => ae();
const X = o("#playerSpeed"), ne = () => {
  try {
    const e = Number(localStorage.getItem("cg-speed"));
    return e >= 1 && e <= 3 ? e : 1;
  } catch {
    return 1;
  }
}, Te = () => {
  const e = ne();
  X.textContent = e + "x", X.setAttribute("aria-label", "Viteza rolelor: " + e + "x. Atinge ca s-o schimbi."), X.dataset.speed = e;
};
X.onclick = () => {
  try {
    localStorage.setItem("cg-speed", String(ne() % 3 + 1));
  } catch {
  }
  Te(), l("Viteza rolelor: " + ne() + "x");
}, Te(), o("#playerFav").onclick = () => {
  A && he(A.i);
}, addEventListener("message", (e) => {
  if (e.origin !== location.origin || e.source !== I.contentWindow) return;
  const t = e.data?.type;
  if (t === "club:login") {
    const a = A ? v[A.i] : "";
    $ = true, J = false, d.close(), s.user = null, K = false, history.replaceState(null, "", "#/intra?motiv=expirat" + (a ? "&joc=" + a : "")), h();
  }
  t === "apex:low-balance" && (z.innerHTML = '<p><b>Credite insuficiente pentru această miză.</b> Scade miza cu „−” sau verifică soldul în profil.</p><button type="button" class="btn outline small" data-notice-close>Am înțeles</button>', z.hidden = false, o("[data-notice-close]", z).focus()), t === "club:jackpot" && et(), t === "club:balance" && s.user && Number.isFinite(e.data.balanceCents) && (s.user.balance = e.data.balanceCents / 100, U(k()));
}), z.addEventListener("click", (e) => {
  e.target.closest("[data-notice-close]") && (z.hidden = true, I.focus());
});
const Y = o("#jackpotDlg"), Qe = (e) => j(e).catch((t) => {
  throw t.status === 401 && (s.user = null), t;
});
let Se = null;
function ke() {
  const e = s.user?.jackpot;
  return !e || e.paid || Y.open ? false : (De(Y, e, { api: Qe, onFinish: (t) => {
    s.user && Number.isFinite(t) && (s.user.balance = t, U(k()));
  } }), true);
}
function et() {
  clearTimeout(Se), S().then(() => {
    const e = Date.now(), t = () => {
      let a = false;
      a = d.hasAttribute("data-card-table");
      try {
        a ||= !!I.contentDocument?.querySelector(".cg-double[open]");
      } catch {
      }
      if ((Date.now() - e < 2500 || a) && Date.now() - e < 2e4) {
        Se = setTimeout(t, 400);
        return;
      }
      ue.fanfare("bronze"), ke();
    };
    t();
  }).catch(() => {
  });
}
function re(e) {
  const t = s.user?.jackpot;
  !t || t.paid || (e || !d.open) && ke();
}
Y.addEventListener("close", () => {
  S().then(() => {
    d.open || h();
  }).catch(() => {
  });
});
let F = null;
function tt() {
  const e = o("#cashForm");
  if (!e) return;
  const t = o("#customRow"), a = +e.dataset.rate, n = () => e.euros.value === "custom" ? Number(String(e.custom.value).replace(/[\s.]/g, "").replace(",", ".")) : +e.euros.value, i = () => {
    const r = n(), u = e.euros.value !== "custom" || Number.isInteger(r) && r >= 5 && r <= 1e3;
    o("#cashSum").innerHTML = '<dt>Primești</dt><dd class="num">' + (u ? Z(r * a) + " credite" : "–") + '</dd><dt>Plătești</dt><dd class="num">' + (u ? Be(r) + " €" : "–") + "</dd>", o("#cashBuy").textContent = u ? "Cumpără " + Z(r * a) + " credite (" + Z(r) + " €)" : "Cumpără";
  };
  e.addEventListener("change", (r) => {
    r.target.name === "euros" && (t.hidden = r.target.value !== "custom", t.hidden || e.custom.focus()), F = null, i();
  }), e.custom.addEventListener("input", () => {
    F = null, i();
  }), i(), e.onsubmit = async (r) => {
    r.preventDefault();
    const u = o("#cashErr");
    u.textContent = "";
    const m = n();
    if (!Number.isInteger(m) || m < 1 || m > 1e3 || e.euros.value === "custom" && m < 5) {
      u.textContent = "Scrie o sumă întreagă între 5 și 1.000 €.", e.custom.focus();
      return;
    }
    F ??= crypto.randomUUID();
    const b = e.querySelector("[type=submit]");
    b.disabled = true;
    try {
      s.user = await j({ action: "cashRequest", euros: m, method: e.method.value, id: F }), F = null, ue.sent(), h(), scrollTo({ top: 0, behavior: "instant" }), o(".cashPending")?.setAttribute("tabindex", "-1"), o(".cashPending")?.focus({ preventScroll: true }), l("Cererea a fost trimisă. Urmează plata.");
    } catch (p) {
      p.status === 400 && (F = null), u.textContent = p.status === 400 ? p.message : p.message + " Apasă din nou: cererea nu se dublează.";
    } finally {
      b.disabled = false;
    }
  };
}
function at() {
  if (document.body.dataset.route = "admin", document.body.classList.add("adminMode"), U({ name: "admin" }), !H) {
    L.innerHTML = '<section class="page"><p class="hint">Se încarcă…</p></section>';
    return;
  }
  import("./admin.js").then((e) => e.renderAdmin({ state: () => s, api: j, refresh: S, toast: l, view: L })).catch(() => {
    L.innerHTML = '<section class="page"><p class="err">Panoul de administrare nu s-a încărcat. Reîncarcă pagina.</p></section>';
  });
}
document.addEventListener("click", (e) => {
  const t = e.target.closest?.("[data-admin-out]");
  t && (e.stopImmediatePropagation(), e.preventDefault(), t.disabled = true, j({ action: "adminLogout" }).then(() => {
    location.href = "/";
  }, (a) => {
    t.disabled = false, l(a.message);
  }));
}, true), Fe({ state: () => s, api: j, refresh: S, toast: l, render: h }), Qp({ state: () => s, api: j, toast: l }), document.addEventListener("click", (e) => {
  const t = e.target, a = t.closest("[data-filter]");
  if (a) {
    c.filter = a.dataset.filter, q(), _();
    return;
  }
  if (t.closest("[data-clear]")) {
    c.filter = "Toate", c.query = "", q(), x("[data-search]").forEach((Le) => Le.value = "");
    const w = o("[data-clear-query]");
    w && (w.hidden = true), _();
    return;
  }
  if (t.closest("[data-clear-query]")) {
    c.query = "", q(), x("[data-search]").forEach((w) => w.value = ""), t.closest("[data-clear-query]").hidden = true, _(), o("[data-search]", L)?.focus();
    return;
  }
  if (t.closest("[data-jp-open]")) {
    re(true);
    return;
  }
  const n = t.closest("[data-copy]");
  if (n) {
    navigator.clipboard?.writeText(n.dataset.copy).then(() => l("Copiat."), () => l(n.dataset.copy));
    return;
  }
  const i = t.closest("[data-cash-cancel]");
  if (i) {
    i.disabled = true, j({ action: "cashCancel", id: i.dataset.cashCancel }).then((w) => {
      s.user = w, h(), l("Cererea a fost anulată.");
    }).catch((w) => {
      i.disabled = false, l(w.message), S().then(h).catch(() => {
      });
    });
    return;
  }
  if (t.closest("[data-cash-refresh]")) {
    S().then(() => {
      h(), l(Ie(s.user) ? "Cererea este încă în așteptare." : "Cererea a fost procesată.");
    }).catch((w) => l(w.message));
    return;
  }
  const r = t.closest("[data-play]");
  if (r) {
    N(+r.dataset.play, r.dataset.mode);
    return;
  }
  const u = t.closest("[data-hero-play]");
  if (u) {
    if (e.preventDefault(), s.config.maintenance) {
      l("Jocurile sunt în pauză pentru mentenanță.");
      return;
    }
    s.user ? N(s.config.featured, "real") : g(u.getAttribute("href"));
    return;
  }
  const m = t.closest("[data-fav]");
  if (m) {
    he(+m.dataset.fav);
    return;
  }
  if (t.closest("[data-back]")) {
    e.preventDefault(), pe > 0 ? history.back() : g(c.origin, { replace: true });
    return;
  }
  if (t.closest("[data-logout]")) {
    V = true, j({ action: "logout" }).then(S).then(() => {
      g("#/", { replace: true }), l("Ai ieșit din cont.");
    }).catch((w) => {
      V = false, l(w.message);
    });
    return;
  }
  const p = t.closest("[data-avatar]");
  if (p) {
    se({ action: "avatar", avatar: +p.dataset.avatar }, p, '[data-avatar="' + p.dataset.avatar + '"]');
    return;
  }
  const C = t.closest("[data-frame]");
  if (C) {
    if (C.getAttribute("aria-disabled") === "true") {
      l("Rama este blocată: " + C.querySelector("small").textContent.trim() + ".");
      return;
    }
    se({ action: "appearance", frame: C.dataset.frame, theme: "club" }, C, '[data-frame="' + C.dataset.frame + '"]');
    return;
  }
  const B = t.closest("[data-theme]");
  if (B) {
    se({ action: "appearance", frame: s.user.frame || "classic", theme: B.dataset.theme }, B, '[data-theme="' + B.dataset.theme + '"]');
    return;
  }
  t.closest("a.card,a.favRow,a.pick") && ee();
});
async function se(e, t, a) {
  if (!s.user) return;
  const n = t.parentElement;
  x("button", n).forEach((i) => i.disabled = true);
  try {
    s.user = await j(e), h(), o(a)?.focus({ preventScroll: true }), l("Aspect salvat.");
  } catch (i) {
    l("Nu s-a salvat: " + i.message), x("button", n).forEach((r) => r.disabled = false);
  }
}
document.addEventListener("input", (e) => {
  const t = e.target.closest("[data-search]");
  if (!t) return;
  c.query = t.value, q(), x("[data-search]").forEach((i) => {
    i !== t && (i.value = t.value);
  });
  const a = o("[data-clear-query]");
  a && (a.hidden = !t.value);
  const n = k();
  if (n.name !== "catalog" && n.name !== "lobby") {
    g("#/catalog");
    return;
  }
  if (n.name === "lobby" && t.closest(".top") && t.value) {
    g("#/catalog");
    return;
  }
  _();
}), document.addEventListener("submit", (e) => {
  e.target.matches("[data-search-form]") && (e.preventDefault(), k().name !== "catalog" && g("#/catalog"), o("[data-search]", L)?.blur());
}), addEventListener("scroll", () => {
  E && W.includes(E.name) && (c.scroll[E.key] = scrollY, clearTimeout(q.t), q.t = setTimeout(q, 200));
}, { passive: true }), history.scrollRestoration = "manual", de.addEventListener?.("change", () => document.body.classList.toggle("reduced", de.matches)), h(), S().then(() => {
  h(), re();
}).catch((e) => {
  H = true, h(), l(e.message);
}), setInterval(() => {
  document.hidden || O || d.open || Y.open || k().name !== "lobby" || j().then((e) => {
    s.jackpot = e.jackpot, e.user && (s.user = e.user);
    const t = o("#jpBand");
    t && k().name === "lobby" && (t.innerHTML = ce(s.jackpot, s.user), le(t));
  }).catch(() => {
  });
}, 2e4);
