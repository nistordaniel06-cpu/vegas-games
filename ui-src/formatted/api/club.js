import { get as Ne, put as Le, head as Re, list as pe, BlobNotFoundError as Ee } from "@vercel/blob";
import { randomBytes as ne, randomInt as I, createHash as Te, scryptSync as fe, timingSafeEqual as We } from "node:crypto";
import { engines as Ue } from "../lib/engines.js";
import { themes as Be, frames as Fe, unlocked as Je } from "../public/member-style.js";
import { games as z, slugs as R } from "../public/catalog.js";
import { rtpBase as ie } from "../public/rtp-base.js";
import Qw from "web-push";
const E = (t) => Te("sha256").update(t).digest("hex"), Z = (t, n) => We(Buffer.from(E(String(t))), Buffer.from(E(String(n)))), d = (t, n) => {
  if (!t) throw new Error("Input:" + n);
}, he = () => ({ headline: z[0], hidden: [], featured: 0, maintenance: false, audit: [] });
async function j(t) {
  let n = await Ne(t, { access: "private", useCache: false });
  return n ? { value: await new Response(n.stream).json(), tag: n.blob.etag } : {};
}
async function w(t, n) {
  for (let e = 0; e < 6; e++) {
    let c;
    try {
      c = await Re(t);
    } catch (h) {
      if (!(h instanceof Ee)) throw h;
    }
    const b = c ? (await j(t)).value : void 0;
    if (c && !b) continue;
    const g = n(b);
    if (g === b) return g;
    try {
      return await Le(t, JSON.stringify(g), { access: "private", addRandomSuffix: false, allowOverwrite: !!c, ...c ? { ifMatch: c.etag } : {} }), g;
    } catch (h) {
      if (!/precondition|already exists|conflict/i.test(h.name + " " + h.message)) throw h;
      await new Promise((y) => setTimeout(y, 40 * (e + 1) + I(50)));
    }
  }
  throw Error("Wallet write conflict");
}
const F = ["nistor", "cristir"], X = "club/jackpot.json", v = ["bronze", "silver", "ruby", "gold"], ge = { bronze: "Bronz", silver: "Argint", ruby: "Rubin", gold: "Aur" }, be = "club/game-settings.json", se = "club/alerts.json", N = { jackpot: { chance: 5, odds: { bronze: 74, silver: 20, ruby: 5, gold: 1 }, feed: { bronze: 0.8, silver: 0.6, ruby: 0.4, gold: 0.2 }, seeds: { bronze: 50, silver: 250, ruby: 1e3, gold: 5e3 }, max: { bronze: 1e3, silver: 5e3, ruby: 2e4, gold: 5e4 } }, bonus: { prizes: [10, 20, 30, 50, 75, 100, 200, 500] }, vip: { at: [0, 1e4, 5e4, 2e5, 1e6], cashback: [0, 2, 4, 6, 10], bonus: [1, 1.2, 1.5, 2, 3] }, rtp: { global: null, games: {} }, alerts: { multiplier: 200, amount: 5e3, daily: 2e4, cash: 500 } }, _e = (t) => ({ jackpot: { ...N.jackpot, ...t?.jackpot, odds: { ...N.jackpot.odds, ...t?.jackpot?.odds }, feed: { ...N.jackpot.feed, ...t?.jackpot?.feed }, seeds: { ...N.jackpot.seeds, ...t?.jackpot?.seeds }, max: { ...N.jackpot.max, ...t?.jackpot?.max } }, bonus: { ...N.bonus, ...t?.bonus }, vip: { ...N.vip, ...t?.vip }, rtp: { global: t?.rtp?.global ?? null, games: { ...t?.rtp?.games } }, alerts: { ...N.alerts, ...t?.alerts } });
let J = null;
async function D(t) {
  if (!t && J && Date.now() - J.at < 15e3) return J.v;
  const n = _e((await j(be)).value);
  return J = { at: Date.now(), v: n }, ye(n.vip), n;
}
const we = (t, n) => Math.round(t.jackpot.seeds[n] * 100), He = (t, n) => Math.round(t.jackpot.max[n] * 100), Q = (t) => Object.fromEntries(v.map((n) => [n, we(t, n)])), Ke = (t) => Number(process.env.JACKPOT_PER_MILLE) || t.jackpot.chance;
function $e(t) {
  let n = I(1e4) / 100;
  for (const e of v) if (n -= t.jackpot.odds[e], n < 0) return e;
  return "bronze";
}
const Ye = (t, n) => t.rtp.games[n] ?? t.rtp.global;
function Ge(t, n) {
  const e = ie[t];
  if (!e || !n) return null;
  const c = n / e.rtp;
  if (Math.abs(c - 1) < 2e-3) return null;
  if (c < 1) return { cut: 1 - c };
  let b = c - 1, g = e.p0;
  const h = [];
  for (let y = 0; y < 40 && b > 1e-9; y++) b <= g ? (h.push(b / g), b = 0) : (h.push(1), b -= g), g *= e.p0;
  return { boost: h };
}
function Ve(t, n) {
  const e = { next: () => I(4294967296) / 4294967296 };
  let c = t(e);
  if (!n) return c;
  if (n.cut) {
    if (c.totalWin > 0 && e.next() < n.cut) for (let b = 0; b < 80; b++) {
      const g = t(e);
      if (g.totalWin === 0) return g;
    }
    return c;
  }
  for (const b of n.boost) {
    if (c.totalWin > 0 || e.next() >= b) break;
    c = t(e);
  }
  return c;
}
const Qpath = "club/push.json", Qready = () => !!(process.env.VAPID_PUBLIC && process.env.VAPID_PRIVATE);
let Qset = false;
async function Qsend(t, n) {
  Qset || (Qw.setVapidDetails(process.env.VAPID_CONTACT || "mailto:admin@crx-casino.vercel.app", process.env.VAPID_PUBLIC, process.env.VAPID_PRIVATE), Qset = true);
  const e = [];
  let c = 0;
  return await Promise.all(t.map((b) => Qw.sendNotification(b, JSON.stringify(n), { TTL: 21600 }).then(() => {
    c++;
  }, (g) => {
    g.statusCode === 404 || g.statusCode === 410 ? e.push(b.endpoint) : console.error("Push failed", g.statusCode);
  }))), { sent: c, dead: e };
}
const Qgood = (t) => !!t && typeof t.endpoint == "string" && /^https:\/\/\S+$/.test(t.endpoint) && t.endpoint.length <= 1e3 && typeof t.keys?.p256dh == "string" && typeof t.keys?.auth == "string" && t.keys.p256dh.length <= 200 && t.keys.auth.length <= 100, Qdrop = (t, n) => {
  const e = { ...t.users };
  for (const [c, b] of Object.entries(n)) {
    if (!e[c]) continue;
    const g = e[c].subs.filter((h) => !b.includes(h.endpoint));
    g.length ? e[c] = { ...e[c], subs: g } : delete e[c];
  }
  return { ...t, users: e };
};
async function q(t) {
  try {
    await w(se, (n) => ({ items: [{ id: ne(8).toString("hex"), at: Date.now(), ...t }, ...n?.items || []].slice(0, 300), seenAt: n?.seenAt || 0 }));
  } catch (n) {
    console.error("Alert skipped", n.name);
  }
}
const ke = () => new Date(Date.now() + 2 * 36e5), _ = () => ke().toISOString().slice(0, 10), S = (t = 0) => {
  const n = ke();
  return n.setUTCDate(n.getUTCDate() - (n.getUTCDay() + 6) % 7 - t * 7), n.toISOString().slice(0, 10);
}, Ze = [1, 2, 3, 5, 10, 15, 20, 25, 30, 40, 50, 75, 100, 150, 200].map((t) => t * 100), Xe = ["Bronz", "Argint", "Aur", "Platină", "Diamant"];
let T = [["Bronz", 0, 0, 1], ["Argint", 1e4, 2, 1.2], ["Aur", 5e4, 4, 1.5], ["Platină", 2e5, 6, 2], ["Diamant", 1e6, 10, 3]];
function ye(t) {
  T = Xe.map((n, e) => [n, t.at[e], t.cashback[e], t.bonus[e]]);
}
const je = (t) => {
  const n = t.lifetime?.wagered || 0;
  let e = 0;
  for (; e + 1 < T.length && n >= T[e + 1][1]; ) e++;
  return e;
}, xe = [30, 22, 16, 12, 8, 6, 4, 2], oe = X;
async function H(t) {
  try {
    await w(oe, (n) => {
      const e = { pools: n?.pools || {}, wins: n?.wins || [], claims: n?.claims || [], stats: n?.stats || {}, days: n?.days || {}, board: n?.board || { week: S(), wins: [] } };
      t(e);
      const c = Object.keys(e.days).sort();
      for (const b of c.slice(0, Math.max(0, c.length - 120))) delete e.days[b];
      return e;
    });
  } catch (n) {
    console.error("Stats skipped", n.name);
  }
}
const K = (t, n = _()) => t.days[n] ??= { n: 0, bet: 0, won: 0, bought: 0, bonus: 0, cashback: 0, jackpot: 0 }, ve = "club/admin-log.json";
async function U(t, n) {
  try {
    await w(ve, (e) => ({ items: [{ at: Date.now(), who: t, text: n }, ...e?.items || []].slice(0, 500) }));
  } catch (e) {
    console.error("Log skipped", e.name);
  }
}
const re = (t) => {
  const n = t.limits || {};
  return n.next && Date.now() >= n.next.at ? n.next.value : n.daily ?? null;
};
function Qe(t) {
  const n = v.filter((c) => c !== t).flatMap((c) => Array(I(3)).fill(c)), e = [t, t, ...n];
  for (let c = e.length - 1; c > 0; c--) {
    const b = I(c + 1);
    [e[c], e[b]] = [e[b], e[c]];
  }
  return [...e, t];
}
const qe = (t) => t ? { id: t.id, game: t.game, picks: t.picks, done: t.done, tier: t.done ? t.tier : void 0, amount: t.done ? t.amount : void 0, paid: !!t.paid } : null, Ae = (t) => (t || []).slice(0, 20).map(({ id: n, at: e, amount: c, euros: b, method: g, ref: h, note: y, status: C, reason: $, decidedAt: x }) => ({ id: n, at: e, amount: c, euros: b, method: g, ref: h, note: y, status: C, reason: $, decidedAt: x })), ee = "club/cashier.json", te = "club/cashier-settings.json", De = { holder: "", iban: "", bank: "", link: "", linkLabel: "Plătește prin link", rate: 100, packages: [5, 10, 20, 35, 50, 75, 100, 250, 500, 1e3] }, le = (t) => {
  const n = { ...De, ...t || {} };
  return { holder: n.holder, iban: n.iban, bank: n.bank, link: n.link, linkLabel: n.linkLabel, rate: n.rate, packages: n.packages, ready: !!(n.iban || n.link) };
}, et = () => "CRX-" + Array.from({ length: 6 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[I(32)]).join(""), Se = (t) => t.cgFavorites || (t.apexFavorites || []).filter((n) => n >= 12 && n < 24).map((n) => n - 12);
function ce(t) {
  let n = 0, e = 0, c = 0;
  const b = /* @__PURE__ */ new Set();
  for (const g of t) Number.isFinite(g.bet) && Number.isFinite(g.win) ? (n++, e = Math.max(e, g.win), b.add(g.text)) : g.text?.startsWith("Dublaj · ") && c++;
  return { spins: n, best: e, doubles: c, titles: b.size };
}
const O = (t) => ({ name: t.name, avatar: t.avatar, balance: t.balance, history: t.history.slice(0, 50), favorites: Se(t), theme: t.theme || "club", frame: t.frame || "classic", stats: ce(t.history), jackpot: qe(t.jackpot && !t.jackpot.paid ? t.jackpot : null), cashier: Ae(t.cashier), ...Ce(t), ...F.includes(String(t.name).toLowerCase()) ? { admin: true } : {} });
function Ce(t) {
  const n = je(t), [e, , c, b] = T[n], g = T[n + 1], h = t.lifetime?.wagered || 0, y = t.lastWeek && t.lastWeek.id !== S() ? t.lastWeek : t.week && t.week.id !== S() ? { id: t.week.id, net: t.week.net } : null, C = y && y.id === S(1) && !y.claimed && y.net < 0 && c > 0 ? Math.floor(-y.net * c) / 100 : 0;
  return { vip: { level: n, name: e, cashback: c, bonus: b, wagered: h, next: g ? { name: g[0], at: g[1] } : null }, bonusReady: t.bonusDay !== _(), cashbackOwed: C, limits: { daily: re(t), next: t.limits?.next && Date.now() < t.limits.next.at ? t.limits.next : null }, excludedUntil: t.excludedUntil > Date.now() ? t.excludedUntil : null };
}
const tt = (t) => t.createdAt || t.history?.[t.history.length - 1]?.at || null, Me = (t) => ({ name: t.name, avatar: t.avatar | 0, frame: t.frame || "classic", balance: t.balance, createdAt: tt(t), lastAt: t.lastAt || t.history?.[0]?.at || null, spins: t.lifetime?.spins ?? ce(t.history || []).spins, wagered: t.lifetime?.wagered || 0, won: t.lifetime?.won || 0, bought: t.lifetime?.bought || 0, banned: t.banned || null, pending: (t.cashier || []).some((n) => n.status === "pending"), admin: F.includes(String(t.name).toLowerCase()) }), de = (t) => ({ ...O(t), history: (t.history || []).slice(0, 300), cashier: Ae(t.cashier), row: Me(t) }), ae = (t) => "accounts/" + E(t.toLowerCase()) + ".json";
function ue(t, n, e, c) {
  t.setHeader("Set-Cookie", n + "=" + e + "; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=" + c);
}
export default async function at(t, n) {
  try {
    await D();
  } catch {
  }
  n.setHeader("Cache-Control", "no-store");
  try {
    const e = t.body || {}, c = e.action || "state", b = Object.fromEntries((t.headers.cookie || "").split(";").map((m) => m.trim().split("=")));
    if (t.method !== "GET" && t.method !== "POST") return n.status(405).end();
    if (t.method === "POST" && (!t.headers["content-type"]?.startsWith("application/json") || t.headers.origin && new URL(t.headers.origin).host !== t.headers.host)) return n.status(403).end();
    let g = b.cguser && /^\w{64}$/.test(b.cguser) ? "accounts/" + b.cguser + ".json" : null, h = g ? (await j(g)).value : null;
    (!h || !Z(E(b.cgsession || ""), h.session || "") || Date.now() > h.until || h.banned) && (h = null, g = null);
    const y = h ? h.name : "Cheie administrator", C = !!process.env.ADMIN_KEY && Z(b.cgadmin || "", E("session:" + process.env.ADMIN_KEY)) || !!h && F.includes(h.name.toLowerCase()), $ = "club/config.json", x = (await j($)).value, L = x?.collection === "cg12" ? x : { ...he(), ...x?.collection === "apex" ? { hidden: x.hidden.filter((m) => m >= 12).map((m) => m - 12), featured: x.featured >= 12 ? x.featured - 12 : R.findIndex((m, s) => !x.hidden.includes(s + 12)), headline: x.featured >= 12 ? x.headline : he().headline } : {}, maintenance: x?.maintenance || false, audit: x?.audit || [] }, B = t.query?.slotRoute;
    if (L.featured < 0 && (L.featured = 0, L.maintenance = true), B === "double") {
      if (!h) return n.status(401).json({ error: "Sesiune expirată." });
      const { roundId: m, game: s, step: r, choice: i } = e;
      d(t.method === "POST" && R.includes(s) && typeof m == "string" && Number.isInteger(r) && r >= 0 && r < 3 && ["red", "black", "collect"].includes(i), "Alegere invalidă.");
      let o;
      return await w(g, (l) => {
        d(l.session === h.session && l.until > Date.now(), "Sesiune expirată.");
        const a = l.doubleOffer;
        d(a && a.game === s && a.roundId === m, "Dublajul nu mai este disponibil.");
        const p = a.results[r];
        if (p) return d(p.choice === i, "Alegerea a fost deja înregistrată."), o = p, l;
        d(!a.closed && a.results.length === r && a.amount > 0, "Dublaj încheiat.");
        const u = Math.round(l.balance * 100);
        d(i === "collect" || u >= a.amount, "Sold insuficient.");
        const f = i === "collect" ? null : I(2) ? "red" : "black", k = i === "collect" ? a.amount : f === i ? a.amount * 2 : 0, A = k - a.amount;
        o = { choice: i, color: f, amount: k, balanceCents: u + A };
        const W = i === "collect" || k === 0 || r === 2;
        return { ...l, balance: (u + A) / 100, doubleOffer: { ...a, amount: k, closed: W, results: [...a.results, o] }, history: i === "collect" ? l.history : [{ at: Date.now(), text: "Dublaj · " + z[R.indexOf(s)], net: A / 100 }, ...l.history] };
      }), n.json(o);
    }
    if (B === "session" || B === "spin") {
      if (!h) return n.status(401).json({ error: "Sesiune expirată." });
      if (B === "session" && t.method === "GET") return n.json({ balanceCents: Math.round(h.balance * 100), pending: null });
      d(B === "spin" && t.method === "POST", "Cerere invalidă.");
      const m = R.indexOf(e.game), s = e.betCents;
      d(m >= 0 && e.play?.type === "base" && Ze.includes(s), "Joc sau miză invalidă."), d(typeof e.key == "string" && /^[0-9a-f-]{36}$/i.test(e.key), "ID invalid.");
      let r, i = false;
      const o = await D(), l = Ge(e.game, Ye(o, e.game));
      if (await w(g, (a) => {
        d(a.session === h.session && Date.now() < a.until && !a.banned, "Sesiune expirată."), a.excludedUntil > Date.now() && d(false, "Ai ales o pauză de joc. Poți juca din nou după " + new Date(a.excludedUntil + 2 * 36e5).toISOString().slice(0, 16).replace("T", " ") + ".");
        const p = (a.roundReceipts || []).find((Oe) => Oe.roundId === e.key);
        if (p) return d(p.game === e.game && p.costCents === s, "ID utilizat."), r = { ...p, replayed: true }, a;
        d(!a.ids.includes(e.key), "Rundă deja înregistrată."), d(!L.maintenance && !L.hidden.includes(m), "Aparat indisponibil.");
        const u = Math.round(a.balance * 100);
        d(u >= s, "Credite insuficiente.");
        const f = Ve(Ue[m], l), k = Math.round(f.totalWin * s), A = u - s + k, M = (!a.jackpot || a.jackpot.paid ? I(1e3) < Ke(o) : false) ? { id: e.key, game: e.game, tier: $e(o), picks: [], done: false, paid: false, at: Date.now() } : null, P = _(), Y = a.today?.d === P ? a.today.net : 0, me = Y + (k - s) / 100;
        i = Y < o.alerts.daily && me >= o.alerts.daily;
        const G = a.lifetime || {}, V = S(), Ie = a.week?.id === V ? a.week : { id: V, net: 0 }, ze = a.week && a.week.id !== V ? { id: a.week.id, net: a.week.net, claimed: false } : a.lastWeek;
        return M && (M.sequence = Qe(M.tier)), r = { ok: true, game: e.game, roundId: e.key, round: f, costCents: s, winCents: k, balanceCents: A, jackpot: !!M }, { ...a, lastAt: Date.now(), today: { d: P, net: me }, week: { id: V, net: Ie.net + (k - s) / 100 }, lastWeek: ze, lifetime: { ...G, spins: (G.spins || 0) + 1, wagered: (G.wagered || 0) + s / 100, won: (G.won || 0) + k / 100 }, ...M ? { jackpot: M } : {}, doubleOffer: k ? { roundId: e.key, game: e.game, amount: k, results: [], closed: false } : null, balance: A / 100, ids: [...a.ids, e.key], history: [{ id: e.key, at: Date.now(), text: z[m], bet: s / 100, win: k / 100, net: (k - s) / 100 }, ...a.history], roundReceipts: [r, ...a.roundReceipts || []].slice(0, 8) };
      }), !r.replayed) {
        const a = r.winCents, p = a / s, u = Math.max(0, s - a);
        await H((f) => {
          const k = { ...Q(o), ...f.pools };
          for (const P of v) k[P] = Math.max(k[P], Math.min(He(o, P), k[P] + u * o.jackpot.feed[P] / 100));
          f.pools = k;
          const A = f.stats[e.game] ??= { n: 0, bet: 0, won: 0, bets: {} };
          A.n++, A.bet += s, A.won += a;
          const W = A.bets[s] ??= { n: 0, bet: 0, won: 0 };
          W.n++, W.bet += s, W.won += a;
          const M = K(f);
          M.n++, M.bet += s, M.won += a, f.board.week !== S() && (f.board = { week: S(), wins: [] }), a > 0 && (f.board.wins.length < 10 || a > f.board.wins.at(-1).amount) && (f.board.wins = [...f.board.wins, { name: h.name, game: z[m], amount: a, mult: Math.round(p * 10) / 10, at: Date.now() }].sort((P, Y) => Y.amount - P.amount).slice(0, 10));
        }), a > 0 && (p >= o.alerts.multiplier || a >= o.alerts.amount * 100) && await q({ kind: "win", name: h.name, game: z[m], bet: s / 100, amount: a / 100, mult: Math.round(p * 10) / 10 }), i && await q({ kind: "daily", name: h.name, amount: o.alerts.daily });
      }
      return n.json(r);
    }
    if (B === "cron") {
      if (!process.env.CRON_SECRET || !Z(t.headers.authorization || "", "Bearer " + process.env.CRON_SECRET)) return n.status(401).json({ error: "Neautorizat." });
      if (!Qready()) return n.json({ sent: 0 });
      const m = (await j(Qpath)).value || { users: {} }, s = _(), r = Object.entries(m.users || {}), i = {};
      let o = 0;
      for (let l = 0; l < r.length; l += 25) await Promise.all(r.slice(l, l + 25).map(async ([a, p]) => {
        const u = (await j(a).catch(() => ({}))).value;
        if (!u || u.banned || u.bonusDay === s || u.excludedUntil > Date.now()) return;
        const f = await Qsend(p.subs, { title: "Bonusul zilnic te așteaptă", body: "Învârte roata CrX și ia-ți creditele de azi.", url: "/#/", tag: "bonus" });
        o += f.sent, f.dead.length && (i[a] = f.dead);
      }));
      return Object.keys(i).length && await w(Qpath, (l) => Qdrop(l || { users: {} }, i)), n.json({ sent: o });
    }
    if (t.method === "GET") {
      const m = (await j(X)).value, s = { ...Q(await D()), ...m?.pools || {} }, r = { pools: Object.fromEntries(v.map((l) => [l, Math.floor(s[l])])), wins: (m?.wins || []).slice(0, 8), odds: (await D()).jackpot.odds }, i = h || C ? le((await j(te)).value) : void 0, o = m?.board?.week === S() ? m.board.wins.map((l) => ({ name: l.name, game: l.game, amount: l.amount / 100, mult: l.mult, at: l.at })) : [];
      return n.json({ config: { ...L, audit: C ? L.audit : void 0 }, admin: C, user: h ? O(h) : null, jackpot: r, cash: i, board: o, rtp: ((l) => Object.fromEntries(R.map((a) => [a, l.rtp.games[a] ?? l.rtp.global]).filter(([, a]) => a != null)))(await D()), vipLevels: T.map(([l, a, p, u]) => ({ name: l, at: a, cashback: p, bonus: u })), prizes: (await D()).bonus.prizes, vapid: Qready() ? process.env.VAPID_PUBLIC : null });
    }
    if (c === "adminLogin") return d(process.env.ADMIN_KEY && Z(e.key, process.env.ADMIN_KEY), "Cheie incorectă."), ue(n, "cgadmin", E("session:" + process.env.ADMIN_KEY), 3600), n.json({ ok: true });
    if (c === "adminLogout") return ue(n, "cgadmin", "", 0), n.json({ ok: true });
    if (c === "cashList" || c === "cashDecide" || c === "cashSettings") {
      if (!C) return n.status(403).json({ error: "Acces administrator necesar." });
      if (c === "cashDecide") {
        d(typeof e.id == "string" && e.id.length === 36 && typeof e.approve == "boolean" && (e.approve || typeof e.reason == "string" && e.reason.trim().length > 1 && e.reason.length <= 100), "Decizie invalidă.");
        let i, o = false;
        await w(ee, (l) => {
          const a = l || { pending: [], done: [] }, p = a.done.find((f) => f.id === e.id);
          if (p) return i = p, a;
          const u = a.pending.find((f) => f.id === e.id);
          return d(u, "Cererea nu mai există."), o = true, i = { ...u, status: e.approve ? "approved" : "rejected", reason: e.approve ? "" : e.reason.trim(), decidedAt: Date.now() }, { pending: a.pending.filter((f) => f.id !== e.id), done: [i, ...a.done].slice(0, 60) };
        }), await w(ae(i.name), (l) => {
          if (!l) return l;
          const a = (l.cashier || []).find((f) => f.id === i.id);
          if (!a || a.status !== "pending") return l;
          const p = l.cashier.map((f) => f.id === i.id ? { ...f, status: i.status, reason: i.reason, decidedAt: i.decidedAt } : f);
          if (i.status !== "approved") return { ...l, cashier: p };
          const u = l.lifetime || {};
          return { ...l, cashier: p, lifetime: { ...u, bought: (u.bought || 0) + (i.euros || 0), credited: (u.credited || 0) + i.amount }, balance: l.balance + i.amount, history: [{ at: Date.now(), text: "Casierie · " + (i.euros ? "pachet " + i.euros + " €" : "cerere aprobată"), net: i.amount }, ...l.history] };
        }), o && (i.status === "approved" && await H((l) => {
          K(l).bought += i.euros || 0;
        }), await U(y, (i.status === "approved" ? "Plată confirmată" : "Cerere respinsă") + " · " + i.name + " · " + (i.euros ? i.euros + " € · " : "") + i.amount + " cr." + (i.ref ? " · " + i.ref : "")));
      }
      if (c === "cashSettings") {
        const i = (a, p) => typeof a == "string" && a.trim().length <= p;
        d(i(e.holder, 60) && i(e.iban, 42) && i(e.bank, 40) && i(e.link, 200) && i(e.linkLabel, 30), "Date de plată invalide.");
        const o = e.iban.replace(/\s+/g, "").toUpperCase(), l = e.link.trim();
        d(!o || /^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(o), "IBAN invalid."), d(!l || /^https:\/\/[^\s"'<>]+$/.test(l), "Linkul trebuie să înceapă cu https://."), d(!o || e.holder.trim().length > 1, "Completează titularul contului."), d(Number.isInteger(e.rate) && e.rate >= 1 && e.rate <= 1e4, "Cursul trebuie să fie între 1 și 10.000 de credite pentru 1 €."), d(Array.isArray(e.packages) && e.packages.length >= 1 && e.packages.length <= 12 && e.packages.every((a) => Number.isInteger(a) && a >= 1 && a <= 1e3), "Pachetele sunt sume întregi între 1 și 1.000 €, maximum 12."), await w(te, () => ({ holder: e.holder.trim(), iban: o, bank: e.bank.trim(), link: l, linkLabel: e.linkLabel.trim() || De.linkLabel, rate: e.rate, packages: [...new Set(e.packages)].sort((a, p) => a - p) })), await U(y, "Setări casierie salvate");
      }
      const m = (await j(ee)).value || { pending: [], done: [] }, s = (await j(X)).value, r = await D();
      return n.json({ settings: le((await j(te)).value), pending: m.pending, done: m.done.slice(0, 30), jackpot: { pools: Object.fromEntries(v.map((i) => [i, Math.floor({ ...Q(r), ...s?.pools || {} }[i])])), wins: (s?.wins || []).slice(0, 20) } });
    }
    if (["players", "ban", "gameSettings", "alerts", "alertsSeen", "reports", "gameRounds", "adminLog"].includes(c)) {
      if (!C) return n.status(403).json({ error: "Acces administrator necesar." });
      if (c === "players") {
        const s = [];
        let r;
        do {
          const o = await pe({ prefix: "accounts/", cursor: r, limit: 1e3 });
          s.push(...o.blobs.map((l) => l.pathname)), r = o.hasMore ? o.cursor : null;
        } while (r && s.length < 2e3);
        const i = [];
        for (let o = 0; o < s.length; o += 25) {
          const l = await Promise.all(s.slice(o, o + 25).map((a) => j(a).then((p) => p.value).catch(() => null)));
          for (const a of l) a?.name && i.push(Me(a));
        }
        return n.json({ players: i });
      }
      if (c === "ban") {
        d(typeof e.name == "string" && typeof e.banned == "boolean" && (!e.banned || typeof e.reason == "string" && e.reason.trim().length > 1 && e.reason.length <= 100), "Motiv invalid."), d(!F.includes(e.name.trim().toLowerCase()), "Contul de administrator nu poate fi suspendat.");
        const s = await w(ae(e.name.trim()), (r) => (d(r, "Profil inexistent."), e.banned ? { ...r, banned: { at: Date.now(), reason: e.reason.trim() }, until: 0 } : { ...r, banned: null }));
        return await U(y, (e.banned ? "Cont suspendat · " : "Cont reactivat · ") + s.name + (e.banned ? " · " + e.reason.trim() : "")), n.json(de(s));
      }
      if (c === "gameSettings") {
        if (e.save) {
          const s = (u, f, k) => typeof u == "number" && Number.isFinite(u) && u >= f && u <= k, r = e.jackpot || {}, i = e.rtp || {}, o = e.alerts || {};
          d(s(r.chance, 0, 100) && v.every((u) => s(r.odds?.[u], 0, 100) && s(r.feed?.[u], 0, 10) && s(r.seeds?.[u], 1, 1e7) && s(r.max?.[u], r.seeds?.[u] ?? 1, 1e7)), "Valori jackpot invalide: valoarea maximă trebuie să fie cel puțin cât valoarea de pornire.");
          const l = e.bonus?.prizes;
          d(Array.isArray(l) && l.length === 8 && l.every((u) => s(u, 1, 1e5)), "Premiile bonusului zilnic: 8 sume între 1 și 100.000 de credite."), d(Math.abs(v.reduce((u, f) => u + r.odds[f], 0) - 100) < 0.01, "Șansele nivelurilor de jackpot trebuie să adune 100%."), d(i.global === null || s(i.global, 20, 95), "RTP-ul general trebuie să fie între 20% și 95%."), d(i.games && typeof i.games == "object" && Object.entries(i.games).every(([u, f]) => R.includes(u) && s(f, 20, 95)), "RTP-ul unui joc trebuie să fie între 20% și 95%.");
          const a = e.vip || {};
          d(["at", "cashback", "bonus"].every((u) => Array.isArray(a[u]) && a[u].length === 5) && a.cashback.every((u) => s(u, 0, 25)) && a.bonus.every((u) => s(u, 1, 5)) && a.at[0] === 0 && a.at.every((u, f) => s(u, 0, 1e9) && (f === 0 || u > a.at[f - 1])), "Nivelurile VIP: cashback între 0% și 25%, multiplicator bonus între 1 și 5, praguri crescătoare (primul 0)."), d(s(o.multiplier, 2, 1e5) && s(o.amount, 1, 1e8) && s(o.daily, 1, 1e8) && s(o.cash, 1, 1e5), "Praguri de alertă invalide.");
          const p = { jackpot: { chance: r.chance, odds: Object.fromEntries(v.map((u) => [u, r.odds[u]])), feed: Object.fromEntries(v.map((u) => [u, r.feed[u]])), seeds: Object.fromEntries(v.map((u) => [u, r.seeds[u]])), max: Object.fromEntries(v.map((u) => [u, r.max[u]])) }, bonus: { prizes: l }, vip: { at: a.at, cashback: a.cashback, bonus: a.bonus }, rtp: { global: i.global, games: i.games }, alerts: { multiplier: o.multiplier, amount: o.amount, daily: o.daily, cash: o.cash } };
          await w(be, () => p), J = null, ye(p.vip), await H((u) => {
            for (const f of v) u.pools[f] > p.jackpot.max[f] * 100 && (u.pools[f] = p.jackpot.max[f] * 100);
          }), await U(y, "Setări joc salvate · RTP " + (i.global ?? "original") + (Object.keys(i.games).length ? " (" + Object.keys(i.games).length + " jocuri cu RTP propriu)" : "") + " · jackpot " + r.chance / 10 + "%");
        }
        return n.json({ settings: await D(true), base: ie });
      }
      if (c === "reports") {
        const s = (await j(oe)).value || {};
        return n.json({ days: s.days || {}, stats: s.stats || {}, base: ie });
      }
      if (c === "adminLog") return n.json((await j(ve)).value || { items: [] });
      if (c === "gameRounds") {
        const s = R.indexOf(e.game);
        d(s >= 0, "Joc invalid.");
        const r = [];
        let i;
        do {
          const a = await pe({ prefix: "accounts/", cursor: i, limit: 1e3 });
          r.push(...a.blobs.map((p) => p.pathname)), i = a.hasMore ? a.cursor : null;
        } while (i && r.length < 2e3);
        const o = [];
        for (let a = 0; a < r.length; a += 25) {
          const p = await Promise.all(r.slice(a, a + 25).map((u) => j(u).then((f) => f.value).catch(() => null)));
          for (const u of p) for (const f of u?.history || []) f.text === z[s] && Number.isFinite(f.bet) && o.push({ name: u.name, at: f.at, bet: f.bet, win: f.win });
        }
        o.sort((a, p) => p.at - a.at);
        const l = (await j(oe)).value || {};
        return n.json({ rounds: o.slice(0, 300), stats: l.stats?.[e.game] || null });
      }
      c === "alertsSeen" && await w(se, (s) => ({ items: s?.items || [], seenAt: Date.now() }));
      const m = (await j(se)).value || { items: [], seenAt: 0 };
      return n.json(m);
    }
    if (c === "config" || c === "adjust" || c === "lookup") {
      if (!C) return n.status(403).json({ error: "Acces administrator necesar." });
      if (c === "config") return d(typeof e.headline == "string" && e.headline.trim().length > 0 && e.headline.length <= 64 && Array.isArray(e.hidden) && e.hidden.every((i) => Number.isInteger(i) && z[i]) && Number.isInteger(e.featured) && z[e.featured] && !e.hidden.includes(e.featured), "Configurație invalidă."), await U(y, "Lobby salvat"), await w($, (i) => ({ collection: "cg12", headline: e.headline.trim(), hidden: [...new Set(e.hidden)], featured: e.featured, maintenance: e.maintenance === true, audit: [{ at: Date.now(), text: "Actualizare lobby" }, ...i?.audit || []].slice(0, 100) })), n.json({ ok: true });
      d(typeof e.name == "string", "Alias invalid.");
      let m = ae(e.name.trim());
      if (c === "lookup") {
        let i = (await j(m)).value;
        return d(i, "Profil inexistent."), n.json(de(i));
      }
      d(Number.isInteger(e.delta) && Math.abs(e.delta) <= 1e5 && e.delta !== 0 && typeof e.reason == "string" && e.reason.trim().length > 1 && e.reason.length <= 100, "Sumă sau motiv invalid."), d(typeof e.id == "string" && e.id.length === 36, "ID invalid.");
      let s = false, r = await w(m, (i) => (d(i, "Profil inexistent."), i.ids.includes(e.id) ? i : (d(i.balance + e.delta >= 0, "Sold insuficient."), s = true, { ...i, balance: i.balance + e.delta, ids: [...i.ids, e.id], history: [{ at: Date.now(), text: "Admin · " + e.reason, net: e.delta }, ...i.history] })));
      return s && await U(y, (e.delta > 0 ? "Credite date" : "Credite luate") + " · " + r.name + " · " + (e.delta > 0 ? "+" : "") + e.delta + " cr. · " + e.reason.trim()), n.json(de(r));
    }
    if (c === "login" || c === "register") {
      let m = String(e.name || "").trim();
      d(/^[a-zA-Z0-9_-]{3,24}$/.test(m) && typeof e.password == "string" && e.password.length >= 8 && e.password.length <= 128, "Alias de 3–24 caractere și parolă de minimum 8.");
      let s = ae(m), r = ne(32).toString("hex"), i = E(r), o = Date.now() + 30 * 864e5;
      return await w(s, (l) => {
        if (c === "register") {
          d(!l, "Alias deja folosit."), d(e.adult === true, "Confirmă că ai cel puțin 18 ani și accepți termenii."), d(!F.includes(m.toLowerCase()), "Alias rezervat.");
          let a = ne(16).toString("hex");
          return { name: m, salt: a, password: fe(e.password, a, 32).toString("hex"), session: i, until: o, createdAt: Date.now(), lastAt: Date.now(), acceptedAt: Date.now(), avatar: 0, balance: 1e4, favorites: [], ids: [], history: [{ at: Date.now(), text: "Bonus de înscriere", net: 1e4 }] };
        }
        return d(l && Z(fe(e.password, l.salt, 32).toString("hex"), l.password), "Date incorecte."), d(!l.banned, "Contul este suspendat. Contactează administratorul."), { ...l, session: i, until: o, lastAt: Date.now() };
      }), n.setHeader("Set-Cookie", ["cguser=" + s.slice(9, -5), "cgsession=" + r].map((l) => l + "; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=2592000")), n.json({ ok: true });
    }
    if (d(g, "Intră în cont ca să continui."), c === "logout") return await w(g, (m) => ({ ...m, until: 0 })), ue(n, "cgsession", "", 0), n.json({ ok: true });
    if (c === "pushSubscribe") {
      d(Qready(), "Notificările nu sunt configurate încă."), d(Qgood(e.sub), "Abonament de notificări invalid.");
      const m = { endpoint: e.sub.endpoint, keys: { p256dh: e.sub.keys.p256dh, auth: e.sub.keys.auth } };
      return await w(Qpath, (s) => {
        const r = { ...s || {}, users: { ...s?.users || {} } };
        for (const i of Object.keys(r.users)) if (i !== g && r.users[i].subs.some((o) => o.endpoint === m.endpoint)) {
          const o = r.users[i].subs.filter((l) => l.endpoint !== m.endpoint);
          o.length ? r.users[i] = { ...r.users[i], subs: o } : delete r.users[i];
        }
        return d(r.users[g] || Object.keys(r.users).length < 5e3, "Prea multe abonamente. Încearcă mai târziu."), r.users[g] = { name: h.name, at: Date.now(), subs: [m, ...(r.users[g]?.subs || []).filter((i) => i.endpoint !== m.endpoint)].slice(0, 5) }, r;
      }), n.json({ ok: true });
    }
    if (c === "pushUnsubscribe") return d(typeof e.endpoint == "string" && e.endpoint.length <= 1e3, "Abonament invalid."), await w(Qpath, (m) => m?.users?.[g] ? Qdrop(m, { [g]: [e.endpoint] }) : m), n.json({ ok: true });
    if (c === "pushTest") {
      d(Qready(), "Notificările nu sunt configurate încă.");
      const m = ((await j(Qpath)).value?.users || {})[g];
      d(m?.subs?.length, "Activează mai întâi notificările pe acest telefon.");
      const s = await Qsend(m.subs, { title: "CrX Casino", body: "Notificările funcționează. Te anunțăm când bonusul zilnic e gata.", url: "/#/profil", tag: "test" });
      return s.dead.length && await w(Qpath, (r) => Qdrop(r || { users: {} }, { [g]: s.dead })), d(s.sent > 0, "Notificarea nu a putut fi trimisă. Dezactivează și reactivează notificările."), n.json({ sent: s.sent });
    }
    if (c === "cashRequest") {
      const m = le((await j(te)).value);
      d(m.ready, "Casieria nu este configurată încă. Revino mai târziu."), d(!(h.excludedUntil > Date.now()), "Ai ales o pauză de joc. Casieria se redeschide după ce se termină.");
      const s = re(h), r = (h.cashier || []).filter((o) => o.euros && o.id !== e.id && (o.status === "pending" || o.status === "approved") && new Date(o.at + 2 * 36e5).toISOString().slice(0, 10) === _()).reduce((o, l) => o + l.euros, 0);
      if (d(s === null || r + (Number(e.euros) || 0) <= s, "Ai atins limita ta zilnică de " + s + " €. Mai poți cumpăra azi " + Math.max(0, s - r) + " €."), d(Number.isInteger(e.euros) && e.euros >= 1 && e.euros <= 1e3 && (m.packages.includes(e.euros) || e.euros >= 5), "Alege un pachet sau o sumă între 5 și 1.000 €."), d(e.method === "link" && m.link || e.method === "bank" && m.iban, "Alege o metodă de plată."), d(typeof e.id == "string" && /^[0-9a-f-]{36}$/i.test(e.id), "ID invalid."), !(h.cashier || []).find((o) => o.id === e.id)) {
        d(!(h.cashier || []).some((a) => a.status === "pending"), "Ai deja o cerere în așteptare.");
        const o = { id: e.id, name: h.name, amount: e.euros * m.rate, euros: e.euros, method: e.method, ref: et(), note: "", at: Date.now(), status: "pending" };
        await w(ee, (a) => {
          const p = a || { pending: [], done: [] };
          return p.pending.some((u) => u.id === e.id) ? p : (d(p.pending.length < 500, "Casieria este aglomerată. Încearcă mai târziu."), { ...p, pending: [...p.pending, o] });
        }), await w(g, (a) => (d(a.session === h.session, "Sesiune expirată."), (a.cashier || []).some((p) => p.id === e.id) ? a : { ...a, cashier: [o, ...a.cashier || []].slice(0, 30) }));
        const l = await D();
        o.euros >= l.alerts.cash && await q({ kind: "cash", name: h.name, amount: o.euros, ref: o.ref });
      }
      return n.json(O((await j(g)).value));
    }
    if (c === "cashCancel") {
      d(typeof e.id == "string" && /^[0-9a-f-]{36}$/i.test(e.id), "ID invalid.");
      const m = (h.cashier || []).find((s) => s.id === e.id);
      if (d(m, "Cererea nu există."), m.status === "pending") {
        let s = false;
        await w(ee, (r) => {
          const i = r || { pending: [], done: [] }, o = i.pending.find((l) => l.id === e.id);
          return o ? (s = true, { pending: i.pending.filter((l) => l.id !== e.id), done: [{ ...o, status: "cancelled", decidedAt: Date.now() }, ...i.done].slice(0, 60) }) : i;
        }), d(s, "Cererea a fost deja procesată."), await w(g, (r) => ({ ...r, cashier: (r.cashier || []).map((i) => i.id === e.id && i.status === "pending" ? { ...i, status: "cancelled", decidedAt: Date.now() } : i) }));
      }
      return n.json(O((await j(g)).value));
    }
    if (c === "dailyBonus") {
      const m = await D(), s = _();
      let r = null;
      const i = await w(g, (o) => {
        d(o.session === h.session, "Sesiune expirată."), d(!(o.excludedUntil > Date.now()), "Ai ales o pauză de joc."), d(o.bonusDay !== s, "Ai primit deja bonusul de azi. Revino mâine.");
        let l = I(100), a = 0;
        for (; l >= xe[a]; ) l -= xe[a], a++;
        const p = T[je(o)][3], u = Math.round(m.bonus.prizes[a] * p * 100) / 100;
        return r = { index: a, amount: u, mult: p }, { ...o, bonusDay: s, balance: Math.round((o.balance + u) * 100) / 100, history: [{ at: Date.now(), text: "Bonus zilnic", net: u }, ...o.history] };
      });
      return await H((o) => {
        K(o).bonus += Math.round(r.amount * 100);
      }), n.json({ won: r, user: O(i) });
    }
    if (c === "cashback") {
      let m = 0;
      const s = await w(g, (r) => {
        d(r.session === h.session, "Sesiune expirată.");
        const i = Ce(r).cashbackOwed;
        d(i > 0, "Nu ai cashback de încasat.");
        const o = r.lastWeek && r.lastWeek.id !== S() ? r.lastWeek : { id: r.week.id, net: r.week.net };
        return m = i, { ...r, lastWeek: { ...o, claimed: true }, ...r.week?.id !== S() ? { week: { id: S(), net: 0 } } : {}, balance: Math.round((r.balance + i) * 100) / 100, history: [{ at: Date.now(), text: "Cashback VIP", net: i }, ...r.history] };
      });
      return await H((r) => {
        K(r).cashback += Math.round(m * 100);
      }), n.json(O(s));
    }
    if (c === "limits") {
      d(e.daily === null || Number.isInteger(e.daily) && e.daily >= 5 && e.daily <= 1e5, "Limita zilnică: o sumă întreagă de cel puțin 5 €, sau fără limită.");
      const m = await w(g, (s) => {
        const r = re(s), i = e.daily !== null && (r === null || e.daily <= r);
        return { ...s, limits: i ? { daily: e.daily, next: null } : { daily: r, next: { value: e.daily, at: Date.now() + 864e5 } } };
      });
      return n.json(O(m));
    }
    if (c === "exclude") {
      d([1, 7, 30].includes(e.days), "Alege 1, 7 sau 30 de zile.");
      const m = await w(g, (s) => ({ ...s, excludedUntil: Math.max(s.excludedUntil || 0, Date.now() + e.days * 864e5) }));
      return n.json(O(m));
    }
    if (c === "jackpotPick") {
      d(Number.isInteger(e.position) && e.position >= 0 && e.position < 12 && typeof e.id == "string", "Carte invalidă.");
      let m = null, s = await w(g, (o) => {
        d(o.session === h.session, "Sesiune expirată.");
        const l = o.jackpot;
        if (d(l && l.id === e.id, "Jackpotul nu mai este disponibil."), l.paid || l.done || l.picks.some((f) => f.position === e.position)) return o;
        const a = l.sequence[l.picks.length], p = [...l.picks, { position: e.position, symbol: a }], u = p.filter((f) => f.symbol === l.tier).length === 3;
        return { ...o, jackpot: { ...l, picks: p, done: u } };
      });
      const r = s.jackpot;
      if (r.done && !r.paid) {
        let o;
        const l = await D();
        await w(X, (a) => {
          const p = { ...a || {}, pools: { ...Q(l), ...a?.pools || {} }, wins: a?.wins || [], claims: a?.claims || [] }, u = p.claims.find((k) => k.id === r.id);
          if (u) return o = u.amount, p;
          o = Math.floor(p.pools[r.tier]), p.pools[r.tier] = we(l, r.tier);
          const f = K({ days: p.days ??= {} });
          return f.jackpot += o, { ...p, wins: [{ at: Date.now(), name: s.name, tier: r.tier, amount: o }, ...p.wins].slice(0, 30), claims: [{ id: r.id, amount: o }, ...p.claims].slice(0, 200) };
        }), s = await w(g, (a) => !a.jackpot || a.jackpot.id !== r.id || a.jackpot.paid ? a : { ...a, balance: Math.round(a.balance * 100 + o) / 100, jackpot: { ...a.jackpot, amount: o, paid: true }, history: [{ at: Date.now(), text: "Jackpot " + ge[r.tier], net: o / 100 }, ...a.history] }), m = { tier: r.tier, amount: o }, await q({ kind: "jackpot", name: s.name, tier: ge[r.tier], amount: o / 100 });
      }
      const i = s.jackpot;
      return n.json({ jackpot: { id: i.id, picks: i.picks, done: i.done, tier: i.done ? i.tier : void 0, amount: i.done ? i.amount : void 0, paid: !!i.paid }, won: m, balance: s.balance });
    }
    let Pe = await w(g, (m) => {
      if (d(m.session === h.session, "Sesiune expirată."), c === "appearance") return d(Be.some(([i]) => i === e.theme) && Fe.some(([i]) => i === e.frame), "Aspect invalid."), d(Je(e.frame, ce(m.history)), "Această ramă este încă blocată."), { ...m, theme: e.theme, frame: e.frame };
      if (c === "avatar") return d(Number.isInteger(e.avatar) && e.avatar >= 0 && e.avatar < 8, "Avatar invalid."), { ...m, avatar: e.avatar };
      let s = e.game;
      d(Number.isInteger(s) && z[s], "Joc invalid."), d(c === "favorite", "Acțiune invalidă.");
      const r = Se(m);
      return { ...m, cgFavorites: r.includes(s) ? r.filter((i) => i !== s) : [...r, s] };
    });
    return n.json(O(Pe));
  } catch (e) {
    let c = e.message.startsWith("Input:");
    return c || console.error("Club operation failed", e.name), n.status(c ? 400 : 503).json({ error: c ? e.message.slice(6) : "Serviciul de date este temporar indisponibil." });
  }
}
