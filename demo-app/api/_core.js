// Shared server logic for the player API (play.js) and the admin API (admin.js).
import crypto from 'node:crypto';
import { badgeOf, GAMES, JACKPOTS, JP_KEYS, JP_LEGACY, TIERS, VIP, WHEEL, MISSIONS, PROMOS, STAKES, DEFAULT_BANNERS, BANNER_ART, BANNER_LINKS } from '../js/data.js';
import { call, getDoc, putDoc, update, delDoc } from './_db.js';

export const round2 = v => Math.round((Number(v) || 0) * 100) / 100;
export const now = () => Date.now();
export const DAY = 864e5;

// ---------- HTTP ----------
export function cors(req, res, origins) {
  const o = req.headers.origin;
  if (o && (origins === '*' || origins.includes(o))) { res.setHeader('Access-Control-Allow-Origin', o); res.setHeader('Vary', 'Origin'); }
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Cache-Control', 'no-store');
}
export async function body(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch { return {}; } }
  const chunks = []; for await (const c of req) chunks.push(c);
  try { return JSON.parse(Buffer.concat(chunks).toString() || '{}'); } catch { return {}; }
}
export class Fail extends Error { constructor(msg, status = 400, extra = {}) { super(msg); this.status = status; Object.assign(this, extra); } }
export function send(res, status, obj) { res.statusCode = status; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(obj)); }

// ---------- crypto ----------
export const hashPw = (pw, salt) => new Promise((ok, no) => crypto.pbkdf2(pw, salt, 120000, 32, 'sha256', (e, k) => e ? no(e) : ok(k.toString('hex'))));
export const randHex = n => crypto.randomBytes(n).toString('hex');
export const rand = () => crypto.randomInt(0, 2 ** 32) / 2 ** 32;
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
export function safeEq(a, b) { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); }
export const pwChecks = p => ({ len: p.length >= 8, num: /\d/.test(p), up: /[A-Z]/.test(p) });
export function checkPw(p, label = 'Password') { const c = pwChecks(String(p || '')); if (!c.len || !c.num || !c.up) throw new Fail(`${label} needs 8+ characters, 1 number and 1 uppercase letter.`); }

// ---------- sessions ----------
export async function newSession(kind, user, hours, meta = null) {
  const token = randHex(32);
  await putDoc('sess', sha(token), { kind, u: user, exp: now() + hours * 36e5, ...(meta ? { dev: meta.dev, at: now() } : {}) }, { create: true });
  if (Math.random() < .05) call('expire_sessions').catch(() => {});
  return token;
}
// r36.85: which account a session belonged to the last time it was read on this server. Only a hint, to start reading the
// account while the session is being checked; nothing is used or written before the check has passed.
const lastUser = new Map();
// r37.24 who a player is for the others at a table: a fixed key that does not give the user name away
/** r37.25 the name other players see */
export const shown = a => a.anon || a.display || a.username;
export const seatKey = u => crypto.createHmac('sha256', process.env.VGD_SECRET || 'local').update('seat:' + u).digest('hex').slice(0, 12);
export const pubLog = L => (L || []).map(({ u, ...x }) => u ? { ...x, p: seatKey(u) } : x);
export const userHint = req => { const m = /^Bearer\s+([a-f0-9]{64})$/i.exec(req.headers.authorization || ''); return m ? lastUser.get(sha(m[1])) || null : null; };
// work that may finish after the answer has been sent (Vercel keeps the function alive for it); without that support it is awaited
export async function afterAnswer(p) {
  let w = null; try { w = globalThis[Symbol.for('@vercel/request-context')]?.get?.()?.waitUntil; } catch {}
  if (typeof w === 'function') { try { w(p); return; } catch {} }
  await p;
}
export async function readSession(req, kind) {
  const m = /^Bearer\s+([a-f0-9]{64})$/i.exec(req.headers.authorization || '');
  if (!m) return null;
  const d = await getDoc('sess', sha(m[1]));
  if (d?.data?.u) { if (lastUser.size > 500) lastUser.clear(); lastUser.set(sha(m[1]), d.data.u); }
  if (!d || d.data.kind !== kind || d.data.exp < now()) return null;
  return { id: sha(m[1]), ...d.data };
}
export const endSession = id => delDoc('sess', id);
// r36.45: a short device label for the player's "Signed-in devices" list (no full user-agent is kept)
export function devLabel(req) {
  const u = String(req.headers['user-agent'] || '');
  const os = /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) ? 'iPad' : /Android/.test(u) ? 'Android' : /Windows/.test(u) ? 'Windows' : /Mac OS X/.test(u) ? 'Mac' : /Linux/.test(u) ? 'Linux' : 'Device';
  const br = /SamsungBrowser/.test(u) ? 'Samsung Internet' : /Edg\//.test(u) ? 'Edge' : /OPR\//.test(u) ? 'Opera' : /Firefox\//.test(u) ? 'Firefox' : /Chrome\//.test(u) ? 'Chrome' : /Safari\//.test(u) ? 'Safari' : 'Browser';
  return `${br} on ${os}`;
}
export async function listSessions(kind, user) {
  const out = [];
  for (let off = 0; ; off += 500) { const page = await call('list', { col: 'sess', q: '', eq: { kind, u: user }, limit: 500, offset: off }); for (const r of page.rows) if (r.data.kind === kind && r.data.u === user && r.data.exp > now()) out.push({ id: r.id, ...r.data }); if (page.rows.length < 500) break; }
  return out;
}
export async function endAllSessions(kind, user) {
  for (let off = 0; ; off += 500) {
    const page = await call('list', { col: 'sess', q: '', limit: 500, offset: off });
    for (const r of page.rows) if (r.data.kind === kind && r.data.u === user) await delDoc('sess', r.id);
    if (page.rows.length < 500) break;
  }
}

// ---------- settings ----------
// r36.53 footer at the bottom of every page: links (label + where it goes), 18+ badge, build line, note and copyright
export const defaultFooter = () => ({
  logo: true, age: true, ageText: '18+', build: true,
  links: [['About', '#/page/about'], ['Terms', '#/page/terms'], ['Privacy', '#/page/privacy'], ['Help & FAQ', '#/page/faq'], ['Responsible Gaming', '#/page/responsible'], ['Limits', '#/account/limits'], ['Support', 'chat']].map(([label, href]) => ({ label, href, on: true })),
  note: "All balances are in EUR. Sign-up gifts and Bonus can be played, not withdrawn.",
  copy: '© {year} Vegas Games'
});
export const SHOP_ITEMS = [
  { id: 'fs10', name: '10 free spins', kind: 'fs', value: 10, price: 500, img: 'spins', on: true },
  { id: 'fs30', name: '30 free spins', kind: 'fs', value: 30, price: 1400, img: 'spins', on: true },
  { id: 'wheel', name: 'Extra wheel spin', kind: 'wheel', value: 1, price: 400, img: 'wheel', on: true },
  { id: 'chest', name: 'Mystery chest', kind: 'chest', value: 0, price: 700, img: 'chest', on: true },
  { id: 'bonus1', name: '€1 bonus', kind: 'bonus', value: 1, price: 1000, img: 'coin', on: false },
  { id: 'fr-ruby', name: 'Ruby frame', kind: 'frame', value: 'ruby', price: 800, img: 'frame-ruby', on: true },
  { id: 'fr-emerald', name: 'Emerald frame', kind: 'frame', value: 'emerald', price: 1500, img: 'frame-emerald', on: true },
  { id: 'fr-sapphire', name: 'Sapphire crown frame', kind: 'frame', value: 'sapphire', price: 3000, img: 'frame-sapphire', on: true }
];
let coinRate = 0;   // coins per €1 staked, from the last settings read (0 while the shop is off)
export function defaultSettings() {
  return {
    games: Object.fromEntries(GAMES.map((g, i) => [g.id, { enabled: true, badge: g.badge, order: i, minBet: STAKES.find(x => x >= (g.minBet ?? 0)) ?? STAKES[0], maxBet: g.maxBet ?? 100, payout: 100, title: g.title, jackpot: g.jpHome || 'vegas' }])),
    promos: PROMOS.map(p => ({ ...p, enabled: true })),
    wheel: { cooldownHours: 24, extraAfter: 100, segments: WHEEL.map(w => ({ ...w })) },
    events: [],                                               // r36: event tournaments (admin), see _promo.js
    perks: { lvOn: false, levels: {}, bdOn: false, bd: 5 },   // r37.14 level and birthday rewards (Bonus), off until the owner turns them on
    symalbum: { on: false, page: 1, all: 50 },   // r37.13 symbol album rewards (Bonus), off until the owner turns them on
    drops: { on: false, games: [], pool: 200, chance: 150, prizes: [0.5, 1, 2, 5, 10, 25], minStake: 0.2 },   // r36: daily surprise drops
    missions: MISSIONS.map(({ off, ...m }) => ({ ...m, enabled: !off })),
    welcome: { signupOn: true, signupCash: 1000, signupBonus: 250, bonus: 2500, freeSpins: 400, fsStake: 0.2 },
    lobby: { top10: [], recoNew: [], cats: {} },
    banners: DEFAULT_BANNERS.map(b => ({ ...b })),
    ticker: { on: true, min: 10 },                             // r36.31: "recent wins" on the home page (masked names), smallest win shown in EUR
    calendar: { on: false, days: [0, 0, 0, 0, 0, 0, 0] },
    dtour: { prizes: [0, 0, 0] },
    season: 'none',
    home: { hidden: [] },
    footer: defaultFooter(),   // r36.53 the bottom of every page, edited in Admin → Lobby → Footer
    gotm: { id: '', note: '' },   // r36.50 Game of the month on Home, chosen by the owner ('' = none)   // r36.47 Home sections switched off by the owner (ids from HOME_SECTIONS)
    refer: { on: false, inviter: 0, friend: 0, rounds: 50, max: 10 },   // r36.46 invite a friend: Bonus EUR for both after the friend's paid rounds; off until the owner sets it
    // r36.51 VG Coins shop: coins for every €1 staked and for each mission claimed, spent on game rewards and
    // avatar frames. Off until the owner switches it on; prices and rewards are the owner's decision.
    shop: { on: false, perEuro: 1, perMission: 50, items: SHOP_ITEMS.map(x => ({ ...x })) },
    promoCodes: [],   // r36.46 promo codes: [{ code, on, amount (Bonus €), spins, uses (0 = no cap), from, to }]   // r36.42: seasonal lobby theme switched on by the owner: 'none' | 'christmas' | 'easter'   // r36.38: Daily Tournament prizes (Bonus, EUR) for places 1-3; 0 = no prize, set by the owner      // r36.33: 7-day gift calendar, Bonus per day in EUR; off until the owner sets the amounts             // r36.28: home carousel banners (after or before the promotions)                // r36.27: Top 10, Recommended for new players, category changes (empty = defaults)
    jackpots: Object.fromEntries(Object.entries(JACKPOTS).map(([k, j]) => [k, { name: j.name, seed: { ...j.seed }, enabled: true }])),
    jackpotRate: 1,
    mechOff: {},
    sessionSummary: { on: true, hours: [1, 3, 6, 12] },   // the 'Session summary' pop-up after this many hours of play in one visit; admin can switch it off
    vip: VIP.map(v => ({ ...v })),
    maxTopup: 5000,
    maintenance: { on: false, message: 'We are updating Vegas Games. Please come back soon.' },
    announcement: ''
  };
}
const RENAMED = { 'burning-hot-vegas': 'Burning Hot Vegas' };   // id: previous default title
// r36.28: a banner link is a section of the casino, a game or a slots search; anything else is refused
export const bannerLink = l => { l = String(l || ''); if (BANNER_LINKS.includes(l)) return l; const g = l.match(/^#\/game\/([\w-]+)$/); if (g && GAMES.some(x => x.id === g[1])) return l; const q = l.match(/^#\/slots\?q=([\w -]{1,30})$/); return q ? l : null; };
/** banners players see now: switched on and inside their dates (YYYY-MM-DD, Europe/Bucharest day is close enough to UTC here) */
export const liveBanners = (s, day = new Date().toISOString().slice(0, 10)) => (s.banners || []).filter(b => b.on && BANNER_ART[b.img] && bannerLink(b.link) && (!b.from || b.from <= day) && (!b.to || b.to >= day));
let cache = { at: 0, s: null };
/** r37.26 maintenance at a set time: on by itself between `at` and `until` (without `until`: until the owner opens again) */
export const maintOn = (m, t = now()) => !!m?.on || (m?.at > 0 && t >= m.at && !(m.until > 0 && t >= m.until));
export const maintPlan = (m, t = now()) => m?.at > 0 && !m.on && !(m.until > 0 && t >= m.until) ? { at: m.at, until: m.until || null } : null;
const closing = s => { const m = s.maint0 || {}; s.maintenance = { ...m, on: maintOn(m), plan: maintPlan(m) }; return s; };
export async function settings(fresh) {
  if (!fresh && cache.s && now() - cache.at < 15000) return closing(cache.s);
  const d = await getDoc('cfg', 'settings');
  const def = defaultSettings();
  const s = d ? { ...def, ...d.data, games: { ...def.games, ...d.data.games } } : def;
  // missions added after the admin saved the settings: add the new defaults (the admin can still switch them off)
  if (d && Array.isArray(s.missions)) s.missions = [...s.missions, ...def.missions.filter(m => !s.missions.some(x => x.id === m.id))];
  for (const id of Object.keys(def.games)) s.games[id] = { ...def.games[id], ...s.games[id] };
  // r36.24: a game renamed in the code: a saved title that is still the old default name shows the new name
  for (const [id, old] of Object.entries(RENAMED)) if (s.games[id]?.title === old) s.games[id].title = def.games[id].title;
  s.jackpots = jpSettings(s.jackpots, def.jackpots);   // r36.73: the three earlier groups become the two new ones
  for (const id of Object.keys(s.games)) if (![...JP_KEYS, 'none'].includes(s.games[id].jackpot)) s.games[id].jackpot = 'vegas';
  s.shop = { ...def.shop, ...(s.shop || {}) };
  s.footer = { ...def.footer, ...(s.footer || {}) };
  coinRate = s.shop.on ? Math.max(0, Number(s.shop.perEuro) || 0) : 0;
  s.maint0 = s.maintenance || {}; cache = { at: now(), s };
  return closing(s);
}
export async function saveSettings(mut) {
  const r = await update('cfg', 'settings', s => { mut(s); }, { create: defaultSettings });
  cache = { at: 0, s: null };
  return r.data;
}
// Payout factor per slot: one value for every player, versioned. The live value is in cfg/payout
// ({ games: { id: { pct, rev, at, by } } }), read fresh when a round opens (playSettings); a slot with no
// entry there uses settings.games[id].payout (rev 0). The factor multiplies the prizes the game defines:
// v2 rules → k = calibrated k × pct/100, original engine → scale = base scale × pct/100. Each win is
// rounded to the cent after scaling (round2). Jackpot meters, the Champion Wheel, missions and Gamble x2
// are not scaled. A round keeps the factor it opened with until it is settled (bonus rounds store k,
// free-spin series store pf).
// r36.73: saved jackpot settings from before the two-jackpot change: the new groups take the defaults, switched on
// when any of the groups merged into them was on
function jpSettings(j, def) {
  j = j || {};
  if (JP_KEYS.every(k => j[k])) return Object.fromEntries(JP_KEYS.map(k => [k, { ...def[k], ...j[k], seed: { ...def[k].seed, ...j[k].seed } }]));
  return Object.fromEntries(JP_KEYS.map(k => { const old = Object.entries(JP_LEGACY).filter(([o, n]) => n === k && j[o]).map(([o]) => j[o]); return [k, { ...def[k], enabled: old.length ? old.some(x => x.enabled !== false) : true }]; }));
}
// the stored meters from before: Lucky Clover + Crown Cards are added up into Vegas Jackpot, Golden Bells becomes
// Vegas Golden Bell; nothing is lost. Runs inside the atomic pools update, once.
export function jpMigrate(p, seeds) {
  if (!p || Object.keys(JP_LEGACY).every(k => !(k in p))) { for (const k of JP_KEYS) if (p && !p[k]) p[k] = { ...seeds[k] }; return p; }
  for (const k of JP_KEYS) {
    const olds = Object.entries(JP_LEGACY).filter(([o, n]) => n === k && p[o]).map(([o]) => p[o]);
    p[k] = olds.length ? Object.fromEntries(TIERS.map(t => [t, Math.round(olds.reduce((a, x) => a + (+x[t] || 0), 0) * 100) / 100])) : { ...(p[k] || seeds[k]) };
  }
  for (const o of Object.keys(JP_LEGACY)) delete p[o];
  return p;
}
export function gameFor(s, id) {
  const g = GAMES.find(x => x.id === id); if (!g) return null;
  const c = s.games[id] || {}, pv = s.payouts?.games?.[id];
  const pct = pv?.pct ?? c.payout ?? 100;
  return { ...g, jackpot: [...JP_KEYS, 'none'].includes(c.jackpot) ? c.jackpot : 'vegas', title: c.title || g.title, badge: badgeOf(id, c, g.badge), enabled: c.enabled !== false, minBet: c.minBet ?? g.minBet ?? STAKES[0], maxBet: c.maxBet ?? g.maxBet ?? 100, payout: pct, payoutRev: pv?.rev ?? 0, order: c.order ?? 0, baseScale: g.scale, scale: g.scale * pct / 100 };
}
export async function payouts() { const d = await getDoc('cfg', 'payout'); return d ? d.data : { games: {} }; }
// settings for opening a round: cached settings + the payout factors read now (no 15 s cache delay)
export async function playSettings() { const [s, p] = await Promise.all([settings(), payouts()]); return { ...s, payouts: p }; }

// ---------- jackpot pools ----------
export async function pools() {
  const d = await getDoc('cfg', 'pools');
  if (d && Object.keys(JP_LEGACY).some(k => k in d.data)) return (await poolUpdate(() => {})).data;   // r36.73: merged once, then read
  if (d) { const s = await settings(); return jpMigrate({ ...d.data }, Object.fromEntries(JP_KEYS.map(k => [k, s.jackpots[k].seed]))); }
  const s = await settings();
  return Object.fromEntries(Object.entries(s.jackpots).map(([k, j]) => [k, { ...j.seed }]));
}
export async function poolUpdate(fn) {
  const s = await settings();
  return update('cfg', 'pools', p => { jpMigrate(p, Object.fromEntries(JP_KEYS.map(k => [k, s.jackpots[k].seed]))); return fn(p); }, { create: () => Object.fromEntries(Object.entries(s.jackpots).map(([k, j]) => [k, { ...j.seed }])) });
}

// ---------- players ----------
export const pid = u => String(u || '').trim().toLowerCase();
export const total = a => round2((a.cash || 0) + (a.bonus || 0));
// Cash has two parts: `real` = money that came from approved deposits (and what it wins), which can be
// withdrawn, and the rest = play money (free top-ups, signup and game rewards, old balances), which
// can be played but not withdrawn. Invariant: 0 <= real <= cash. `reserved` = money held for withdrawal
// requests: not playable, not withdrawable again. A stake is paid from Cash first (eligible part first),
// then Bonus; a win goes back to the parts in the same proportion as the stake that produced it.
export const eligible = a => Math.max(0, Math.min(round2(a.real || 0), round2(a.cash || 0)));
// VIP cashback: the server keeps this week's staked and won totals (UTC weeks, Monday start); last week's net loss pays out once.
export const weekMon = (t = Date.now()) => { const d = new Date(Math.floor(t / DAY) * DAY); return new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * DAY).toISOString().slice(0, 10); };
export function cbRoll(a) { const w = weekMon(); if (!a.cb || a.cb.wk !== w) { if (a.cb) a.cbPrev = { ...a.cb, claimed: false }; a.cb = { wk: w, out: 0, in: 0 }; } return a.cb; }
export function debit(a, amount) {
  if (total(a) + 1e-9 < amount) return false;
  cbRoll(a).out = round2(a.cb.out + amount);
  const el = eligible(a), fromCash = Math.min(a.cash, amount), realUsed = Math.min(el, fromCash);
  a.cash = round2(a.cash - fromCash); a.bonus = round2(a.bonus - (amount - fromCash));
  a.real = round2(el - realUsed);
  return { fromCash, realUsed, share: amount > 0 ? realUsed / amount : 0 };
}
// pay a win into Cash; `share` (0..1) of it is eligible for withdrawal (rounded down to the cent)
export function creditWin(a, win, share = 0) {
  cbRoll(a).in = round2(a.cb.in + win);
  a.cash = round2((a.cash || 0) + win);
  const r = Math.floor(win * Math.max(0, Math.min(1, share || 0)) * 100 + 1e-6) / 100;
  if (r > 0) a.real = round2(Math.min((a.real || 0) + r, a.cash));
}
// Daily time limit set by the player (0 = off). Lower or off applies at once, higher from the next UTC day. The server counts the
// time itself from the visible-page heartbeats (never more than 90 s per ping), so clearing browser storage does not reset it.
export const dayKey = (t = Date.now()) => new Date(t).toISOString().slice(0, 10);
// r37.03: a higher limit, or none, starts 48 hours after it was asked for (l.at); limits saved before that keep the old rule
export const RAISE_MS = 2 * DAY;
export function tlimit(a, t = now()) { const d = dayKey(t), l = a.tlim || { cur: 0, next: 0, day: d }; if (l.cur !== l.next && (l.at ? t >= l.at : l.day !== d)) { l.cur = l.next; delete l.at; } l.day = d; a.tlim = l; return l; }
export function tplayed(a) { const d = dayKey(); if (!a.tplay || a.tplay.day !== d) a.tplay = { day: d, ms: 0 }; return a.tplay; }
export const timeUp = a => { const l = tlimit(a).cur; return !!l && tplayed(a).ms >= l * 6e4; };
export function setTlimit(a, min) { const l = tlimit(a); l.next = min; if (min === l.cur || (min && (!l.cur || min < l.cur))) { l.cur = min; delete l.at; } else l.at = now() + RAISE_MS; }
export function pingPlay(a, at = Date.now()) { const p = tplayed(a); if (a.tping && at - a.tping > 0) p.ms += Math.min(at - a.tping, 90000); a.tping = at; }
export const note = (a, text) => { a.notes = [{ at: now(), text, read: false }, ...(a.notes || [])].slice(0, 60); };
export function tierOf(s, points) { let t = s.vip[0]; for (const v of s.vip) if (points >= v.at) t = v; return t; }

export function publicAccount(a) {
  const { camps, lvPaid, bdAt, syPaid, sy, salt, pass, pin, devs, nets, totp, pk, kyc, wagT, credits, rounds, last, adminNotes, pending, gambleLast, depIdem, wdIdem, ...rest } = a;   // never send staff notes or round cache to players
  // open bonus rounds: the player sees the round so far, never what is still hidden (chest awards, vault seals)
  const open = Object.fromEntries(Object.entries(pending || {}).map(([gid, p]) => { const { hidden, ...round } = p.round; return [gid, { round, stake: p.stake, nonce: p.nonce }]; }));
  // wallet parts: eligible (withdrawable Cash), play (Cash that can't be withdrawn), reserved (held for withdrawals)
  const el = eligible(a);
  return { ...rest, pending: open, pin: !!pin, code2: !!totp?.on, passkeys: (pk || []).map(k => ({ id: k.id.slice(0, 24), label: k.label, at: k.at, last: k.last || 0 })), kyc: kyc ? { st: kyc.st, at: kyc.at, why: kyc.st === 'no' ? kyc.why || '' : '' } : null, total: total(a), eligible: el, playCash: round2((a.cash || 0) - el), reserved: round2(a.reserved || 0), payout: a.payout ? { holder: a.payout.holder, iban: a.payout.iban, ...(a.payout.hold > now() ? { hold: a.payout.hold } : {}) } : null };
}
export function topupUsed(a, period) {
  const span = { daily: DAY, weekly: 7 * DAY, monthly: 30 * DAY }[period];
  return round2((a.credits || []).filter(c => now() - c.at < span).reduce((s, c) => s + c.amount, 0));
}
// ---------- r36.43: loss and wager limits (daily / weekly / monthly, set by the player) ----------
// Wager = everything staked (slots, buy bonus, table bets and buy-ins); loss = staked minus won in the same period.
// A round is refused before the stake is taken when it could pass a limit. Lower limits apply at once, higher
// limits (or removing one) after 48 hours, the same rule as the top-up limits. UTC periods (week from Monday).
export const RG_P = ['daily', 'weekly', 'monthly'];
const rgKey = (p, t) => p === 'daily' ? dayKey(t) : p === 'weekly' ? weekMon(t) : new Date(t).toISOString().slice(0, 7);
export function rgUse(a, t = now()) { a.rgu ||= {}; for (const p of RG_P) { const k = rgKey(p, t); if (a.rgu[p]?.k !== k) a.rgu[p] = { k, s: 0, w: 0 }; } return a.rgu; }
export function applyPendingRg(a) {
  for (const f of ['llim', 'wlim']) { const L = a[f], q = L?.pending; if (q && now() >= q.at) { for (const k of RG_P) if (k in q) L[k] = q[k]; L.pending = null; } }
}
export function rgCheck(a, stake) {
  if (!(stake > 0)) return; applyPendingRg(a); const u = rgUse(a);
  for (const p of RG_P) {
    const wl = a.wlim?.[p] || 0, ll = a.llim?.[p] || 0, x = u[p];
    if (wl && x.s + stake > wl + 1e-9) throw new Fail(`This stake would pass your ${p} wager limit (€${wl}). Used: €${round2(x.s).toFixed(2)}.`, 403, { code: 'wagerlimit' });
    if (ll && round2(x.s - x.w) + stake > ll + 1e-9) throw new Fail(`This stake could pass your ${p} loss limit (€${ll}). Lost so far: €${Math.max(0, round2(x.s - x.w)).toFixed(2)}.`, 403, { code: 'losslimit' });
  }
}
export function rgTrack(a, stake, win) { if (!(stake > 0) && !(win > 0)) return; if (stake > 0) a.wagT = round2((a.wagT || 0) + stake); const u = rgUse(a); for (const p of RG_P) { u[p].s = round2(u[p].s + (stake || 0)); u[p].w = round2(u[p].w + (win || 0)); }
  if (stake > 0 && coinRate > 0) { a.cwag = (a.cwag || 0) + stake * coinRate; const w = Math.floor(a.cwag + 1e-9); if (w > 0) { a.coins = (a.coins || 0) + w; a.cwag = Math.round((a.cwag - w) * 1e4) / 1e4; } }   // r36.51 VG Coins
}
export function setRgLimits(a, field, b) {
  const L = a[field] ||= { daily: 0, weekly: 0, monthly: 0, pending: null }, pending = {};
  for (const p of RG_P) {
    if (!(p in b)) continue;
    const v = Math.max(0, Math.round(Number(b[p]) || 0)), cur = L[p] || 0, lower = v !== 0 && (cur === 0 || v < cur);
    if (lower || v === cur) L[p] = v; else pending[p] = v;
  }
  L.pending = Object.keys(pending).length ? { at: now() + RAISE_MS, ...pending } : null;
  return L;
}
export function applyPendingLimits(a) {
  const p = a.limits?.pending;
  if (p && now() >= p.at) { for (const k of ['daily', 'weekly', 'monthly']) if (k in p) a.limits[k] = p[k]; a.limits.pending = null; }
}
export const events = rows => call('events_add', { rows }).catch(e => console.error('events', e.message));
export const audit = (adm, action, target, detail = {}) => call('audit_add', { admin: adm.username, role: adm.role, action, target, detail });
export { call, getDoc, putDoc, update, delDoc, GAMES, TIERS, STAKES, MISSIONS, WHEEL };
