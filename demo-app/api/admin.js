// Admin API for the Vegas Games admin panel (separate site). POST /api/admin { a: action, ...args }.
// Roles: support (view, notes, messages) < admin (balances, blocks, game and promo settings) < owner (admins, maintenance, deletes).
import * as PK from './_perks.js';
import { cleanAlbum } from './_symalbum.js';
import * as PR from './_promo.js';
import { tlimit } from './_core.js';
import {
  cors, body, Fail, send, hashPw, randHex, safeEq, checkPw, newSession, readSession, endSession, endAllSessions,
  settings, saveSettings, defaultSettings, tierOf, pools, poolUpdate, pid, total, note, publicAccount, events, audit,
  devLabel, listSessions, call, getDoc, putDoc, update, delDoc, round2, now, GAMES, TIERS, STAKES, payouts, gameFor, bannerLink, SHOP_ITEMS, defaultFooter
} from './_core.js';
import { PREVIEW } from './_db.js';
import * as GU from './_guard.js';
import { RULES, kOf, replayRound } from '../js/v2/index.js';
import { may, mayPage, cleanAllow } from './_rights.js';
import { roMinute } from './_extras3.js';
import { ADMIN_CATS, autoCats, topOrder } from '../js/collections.js';
import { badgeOf, TOP10, BANNER_ART, BANNER_LINKS, HOME_SECTIONS } from '../js/data.js';

const ORIGINS = (process.env.ADMIN_ORIGINS || 'https://vegas-games-admin.vercel.app,https://vegasgames-admin.vercel.app,http://localhost:8766').split(',');
// the preview casino (test data only) also accepts the admin panel's own preview deployments
const PREVIEW_ADMIN = /^https:\/\/vegas-games-admin-(git-[a-z0-9-]+|[a-z0-9]+)-4-men\.vercel\.app$/;
const okOrigin = o => ORIGINS.includes(o) || (PREVIEW && PREVIEW_ADMIN.test(o));
const RANK = { support: 1, admin: 2, owner: 3 };
const need = (adm, role) => { if (RANK[adm.role] < RANK[role]) throw new Fail('Your role can\'t do this.', 403); };
const num = (v, min, max, label) => { const n = Number(v); if (!Number.isFinite(n) || n < min || n > max) throw new Fail(`${label} must be between ${min} and ${max}.`); return n; };
const str = (v, max = 200) => String(v ?? '').trim().slice(0, max);

async function who(req) {
  const ses = await readSession(req, 'admin');
  if (!ses) throw new Fail('Please log in again.', 401);
  const d = await getDoc('admin', ses.u);
  if (!d || d.data.disabled) throw new Fail('Please log in again.', 401);
  return { ...d.data, sessionId: ses.id };
}
const pubAdmin = a => ({ username: a.username, role: a.role, created: a.created, lastLogin: a.lastLogin, allow: a.allow || null, disabled: !!a.disabled, mustChange: !!a.mustChange, lang: a.lang || null, code2: !!a.totp?.on });
const LANGS = ['en', 'ro', 'de', 'fr', 'it', 'es'];

const A = {};

// r36.93: 5 wrong tries → 15 minutes pause, a code from the phone when the account uses one, and an alert for a new device
const lockAlert = (req, id) => async () => {
  const S = await import('./_support.js'); await audit({ username: id, role: 'none' }, 'login_locked', id, { device: devLabel(req) });
  await S.raiseAlert({ source: 'Admin sign-in', reason: `${GU.LOCK.tries} wrong attempts at the admin panel sign-in (${devLabel(req)})`, severity: 'high', account: id });
};
A.login = async (req, b) => {
  const id = pid(b.username), d = await getDoc('admin', id), a = d && !d.data.disabled ? d.data : null, known = GU.knows(a, b), dev = devLabel(req);
  let need2 = false, used = null, fresh = false;
  const ok = await GU.guarded(req, 'admin', id, async () => {
    if (!(await GU.checkPass(a, b.password))) return false;
    if (a.totp?.on && !b.code) { need2 = true; return 'more'; }
    const r = await update('admin', id, x => {
      if (x.totp?.on) { used = GU.useCode(x, b.code); if (!used) return { abort: true }; }
      fresh = GU.seeDevice(x, req, b); x.lastLogin = now();
    });
    return !r.abort && !r.missing;
  }, { known, onLock: a ? lockAlert(req, id) : undefined });
  if (need2) throw new Fail('Enter the 6-digit code from your phone.', 401, { code: 'need2' });
  if (!ok) {
    await new Promise(r => setTimeout(r, 600));
    if (a?.totp?.on && b.code && await GU.checkPass(a, b.password)) throw new Fail('Wrong code. Use the newest one from your phone.', 401, { code: 'bad2' });
    throw new Fail('Wrong username or password.', 401, { code: 'badlogin' });
  }
  await audit(a, 'login', id, { device: dev, ...(used === 'recovery' ? { recovery: true } : {}) });
  if (fresh || used === 'recovery') await import('./_support.js').then(S => S.raiseAlert({ source: 'Admin sign-in', reason: used === 'recovery' ? `A recovery code was used to sign in to the admin panel (${dev})` : `New device signed in to the admin panel: ${dev}`, severity: used === 'recovery' ? 'high' : 'medium', account: id })).catch(() => {});
  return { token: await newSession('admin', id, 12, { dev }), admin: pubAdmin((await getDoc('admin', id)).data) };
};
// ---- signed-in devices of this staff account ----
A.mySessions = async req => { const adm = await who(req); return { rows: (await listSessions('admin', pid(adm.username))).map(x => ({ id: x.id.slice(0, 16), dev: x.dev || 'Unknown device', at: x.at || null, current: x.id === adm.sessionId })).sort((x, y) => y.current - x.current || (y.at || 0) - (x.at || 0)) }; };
A.endMySession = async (req, b) => {
  const adm = await who(req), rows = await listSessions('admin', pid(adm.username));
  const out = b.id === 'others' ? rows.filter(x => x.id !== adm.sessionId) : rows.filter(x => x.id.slice(0, 16) === String(b.id || '') && x.id !== adm.sessionId);
  for (const x of out) await endSession(x.id);
  await audit(adm, 'session_end', adm.username, { n: out.length }); return A.mySessions(req);
};
// ---- code from the phone (authenticator app): start → scan the key, on → confirm with a code, off → password and code ----
const myPass = async (req, adm, pw) => { if (!(await GU.guarded(req, 'adminpw', pid(adm.username), () => GU.checkPass(adm, pw)))) throw new Fail('Your current password is not correct.', 400, { code: 'pw' }); };
A.code2Start = async (req, b) => {
  const adm = await who(req); await myPass(req, adm, b.password);
  if (adm.totp?.on) throw new Fail('The phone code is already on.', 400, { code: 'code2on' });
  const secret = GU.newSecret(); await update('admin', pid(adm.username), a => { a.totp = { on: false, sec: GU.seal(secret), at: now() }; });
  const label = encodeURIComponent('Vegas Games Admin:' + adm.username);
  return { secret, uri: `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent('Vegas Games Admin')}&digits=6&period=30` };
};
A.code2On = async (req, b) => {
  const adm = await who(req), codes = GU.newCodes();
  const ok = await GU.guarded(req, 'admin2', pid(adm.username), async () => {
    const r = await update('admin', pid(adm.username), a => {
      if (!a.totp || a.totp.on || now() - a.totp.at > 30 * 60e3) return { abort: true };
      const s = GU.totpStep(GU.open(a.totp.sec), b.code); if (!s) return { abort: true };
      a.totp = { on: true, sec: a.totp.sec, at: now(), last: s, codes: codes.map(GU.codeHash) };
    }); return !r.abort;
  });
  if (!ok) throw new Fail('Wrong code. Use the newest one from your phone.', 400, { code: 'bad2' });
  for (const x of await listSessions('admin', pid(adm.username))) if (x.id !== adm.sessionId) await endSession(x.id);
  await audit(adm, 'code2_on', adm.username); return { codes, admin: pubAdmin((await getDoc('admin', pid(adm.username))).data) };
};
A.code2Off = async (req, b) => {
  const adm = await who(req); await myPass(req, adm, b.password);
  const ok = await GU.guarded(req, 'admin2', pid(adm.username), async () => !(await update('admin', pid(adm.username), a => { if (!GU.useCode(a, b.code)) return { abort: true }; a.totp = null; })).abort);
  if (!ok) throw new Fail('Wrong code. Use the newest one from your phone.', 400, { code: 'bad2' });
  await audit(adm, 'code2_off', adm.username);
  await import('./_support.js').then(S => S.raiseAlert({ source: 'Admin sign-in', reason: 'The phone code was switched off for this admin account', severity: 'high', account: pid(adm.username) })).catch(() => {});
  return { admin: pubAdmin((await getDoc('admin', pid(adm.username))).data) };
};
A.logout = async (req, b) => { const s = await readSession(req, 'admin'); if (b?.endpoint) await import('./_support.js').then(S => S.deviceDrop(b.endpoint)).catch(() => {}); if (s) await endSession(s.id); return { ok: true }; };
A.me = async req => ({ admin: pubAdmin(await who(req)) });
A.password = async (req, b) => {
  const adm = await who(req);
  await myPass(req, adm, b.current);
  checkPw(b.next, 'New password');
  const salt = randHex(16), pass = await hashPw(b.next, salt);
  const r = await update('admin', pid(adm.username), a => { a.salt = salt; a.pass = pass; a.mustChange = false; });
  for (const x of await listSessions('admin', pid(adm.username))) if (x.id !== adm.sessionId) await endSession(x.id);   // other devices sign in again
  await audit(adm, 'password_change', adm.username);
  return { admin: pubAdmin(r.data) };
};

// language of the panel for this staff account (labels only; stored states and amounts never change)
A.prefs = async (req, b) => {
  const adm = await who(req), lang = LANGS.includes(b.lang) ? b.lang : 'en';
  const r = await update('admin', pid(adm.username), a => { a.lang = lang; });
  return { admin: pubAdmin(r.data) };
};

// ---------- overview ----------
A.dashboard = async req => {
  await who(req);
  const [rep, p, recent] = await Promise.all([call('report', { from: new Date(now() - 14 * 864e5).toISOString() }), pools(), call('list', { col: 'player', sort: 'updated', limit: 200 })]);
  const online = recent.rows.filter(r => now() - (r.data.lastSeen || 0) < 10 * 60e3).length;
  const today = await call('report', { from: new Date(new Date().setUTCHours(0, 0, 0, 0)).toISOString() });
  const D = await DR(), s = await settings(true), pay = await payouts();   // r37.14 slots that lose money (100% or more back) or pay far too little
  const odd = GAMES.map(g => { const c = gameFor({ ...s, payouts: pay }, g.id); return { game: g.id, pct: c.payout, ret: D.targetRtp(g.id, c.payout), on: c.enabled }; }).filter(x => x.ret >= 1 || x.pct < 90);
  return { odd, report: rep, today: today.totals, pools: p, online, players: rep.player_count };
};
// r37.19 the day at a glance, for the phone: refreshed every 30 s by the panel. Romanian day.
A.today = async req => {
  await who(req);
  const d = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Bucharest' }), off = new Date(new Date(d + 'T12:00:00Z').toLocaleString('en-US', { timeZone: 'Europe/Bucharest' })).getTime() - new Date(new Date(d + 'T12:00:00Z').toLocaleString('en-US', { timeZone: 'UTC' })).getTime(), from = Date.parse(d + 'T00:00:00Z') - off;
  const [rep, tb, recent, MP, PK, CX] = await Promise.all([call('report', { from: new Date(from).toISOString() }), call('events', { kind: 'table', limit: 1000 }), call('list', { col: 'player', sort: 'updated', limit: 500 }), import('./_mp.js'), import('./_poker.js'), import('./_cashier.js')]);
  const [live, poker, cx] = await Promise.all([MP.adminLive(), PK.adminTables(), CX.adminCounts()]), t = rep.totals, tt = tb.filter(e => Date.parse(e.at) >= from && e.game !== 'poker'), sum = (l, k) => round2(l.reduce((x, e) => x + (Number(e[k]) || 0), 0));
  const seen = recent.rows.map(r => r.data.lastSeen || 0), at = [...new Set([...live.flatMap(x => x.players), ...poker.flatMap(x => x.seats.filter(Boolean).map(s => s.u))])];
  return { day: d, at: now(), online: seen.filter(x => now() - x < 10 * 60e3).length, active: seen.filter(x => x >= from).length, activeMore: seen.length >= 500 && seen.every(x => x >= from), fresh: t.registrations || 0, atTables: at.length,
    slots: { rounds: t.spins || 0, stake: t.stake || 0, win: t.win || 0 }, tables: { rounds: tt.length, stake: sum(tt, 'stake'), win: sum(tt, 'win'), more: tb.length >= 1000 && Date.parse(tb[tb.length - 1].at) >= from }, deposits: t.deposits || 0, withdrawals: t.withdrawals || 0, bonus: t.bonus || 0, queue: { dep: cx.deposits, wd: cx.withdrawals, pay: cx.toPay } };
};
// r37.20 covers from the owner's phone, and the busy hours of the last four weeks
A.covers = async req => { await who(req); const C = await import('./_covers.js'); return { covers: await C.covers(true), tables: C.TABLE_COVERS }; };
A.coverSave = async (req, b) => { const adm = await who(req); need(adm, 'admin'); const covers = await (await import('./_covers.js')).save(b.id, b.data, adm.username); await audit(adm, 'cover_save', str(b.id, 60)); return { covers }; };
A.coverDrop = async (req, b) => { const adm = await who(req); need(adm, 'admin'); const covers = await (await import('./_covers.js')).drop(b.id); await audit(adm, 'cover_drop', str(b.id, 60)); return { covers }; };
// r37.21 risk of the open rounds, and the link that shows the casino as a kind of player
A.risk = async req => { await who(req); return (await import('./_risk.js')).riskNow(); };
A.riskLimit = async (req, b) => { const adm = await who(req); need(adm, 'admin'); const c = await (await import('./_risk.js')).setLimit(b.limit); await audit(adm, 'risk_limit', '€' + c.limit / 100); return { limit: c.limit }; };
A.viewLink = async (req, b) => { await who(req); return (await import('./_view.js')).link(str(b.kind, 12)); };
// r37.21 numbers for the PDF report: Romanian days from … to (both included), slots from the report, tables and instant games from their rounds
A.pdfData = async (req, b) => {
  await who(req); const ok = d => /^\d{4}-\d\d-\d\d$/.test(String(d)) && Number.isFinite(Date.parse(d + 'T00:00:00Z')), { from, to } = b; if (!ok(from) || !ok(to) || to < from || Date.parse(to) - Date.parse(from) > 92 * 864e5) throw new Fail('Choose a period of at most 92 days.');
  const start = d => { const u = Date.parse(d + 'T00:00:00Z'), o = x => Date.parse(new Date(x).toLocaleString('sv-SE', { timeZone: 'Europe/Bucharest' }).replace(' ', 'T') + 'Z') - x; return u - o(u); }, a = start(from), z = start(new Date(Date.parse(to + 'T12:00:00Z') + 864e5).toISOString().slice(0, 10)), day = t => new Date(t).toLocaleDateString('sv-SE', { timeZone: 'Europe/Bucharest' }), s = await settings();
  const rep = await call('report', { from: new Date(a).toISOString(), to: new Date(z).toISOString() }), D = {}, G = {}, U = new Set(), add = (o, k, st, w) => { const x = (o[k] ||= { rounds: 0, stake: 0, win: 0 }); x.rounds++; x.stake += st; x.win += w; }; let cut = false;
  const read = async (kind, fn) => { let before = null; for (let i = 0; i < 15; i++) { const p = await call('events', { kind, limit: 1000, ...(before ? { before } : {}) }); for (const e of p) { const t = Date.parse(e.at); if (t < a) return; if (t < z) fn(e, t); } if (p.length < 1000) return; before = Number(p[p.length - 1].id); } cut = true; };
  await Promise.all([read('table', (e, t) => { if (e.game === 'poker') return; const st = Number(e.stake) || 0, w = Number(e.win) || 0; add(G, e.game, st, w); add(D, day(t), st, w); U.add(e.username); }), read('spin', (e, t) => { add(D, day(t), Number(e.stake) || 0, Number(e.win) || 0); U.add(e.username); })]);
  const NM = { roulette: 'Roulette', blackjack: 'Blackjack', baccarat: 'Baccarat', holdem: "Casino Hold'em", wheel: 'Vegas Wheel Live', crash: 'Rocket Rush', mines: 'Mine Field', plinko: 'Gold Drop', jacks: 'Vegas Jacks', deuces: 'Vegas Deuces', keno: 'Vegas Keno', hilo: 'High Card', dice: 'Lucky Line', dice3: 'Three Dice', dt: 'Dragon Tiger', tcp: 'Vegas Three Card', scratch: 'Scratch Cards', bingo: 'Vegas Bingo', derby: 'Vegas Derby', rbingo: 'Reel Bingo', reddog: 'Red Dog', stud: 'Vegas Stud', kenolive: 'Keno Live' };
  const L = o => Object.entries(o).map(([k, v]) => ({ title: k, ...v, stake: round2(v.stake), win: round2(v.win) })), tg = L(G).map(g => ({ ...g, title: NM[g.title] || g.title })).sort((x, y) => y.stake - x.stake), sum = (l, k) => round2(l.reduce((t, x) => t + x[k], 0)), sg = rep.games.map(g => ({ title: (gameFor(s, g.game) || {}).title || g.game, rounds: g.spins, stake: round2(g.stake), win: round2(g.win) })).sort((x, y) => y.stake - x.stake), t = rep.totals;
  return { from, to, cut, players: Math.max(U.size, t.players || 0), registrations: t.registrations || 0, deposits: t.deposits || 0, withdrawals: t.withdrawals || 0, bonus: t.bonus || 0, slots: { rounds: t.spins || 0, stake: round2(t.stake || 0), win: round2(t.win || 0), games: sg }, tables: { rounds: sum(tg, 'rounds'), stake: sum(tg, 'stake'), win: sum(tg, 'win'), games: tg }, days: L(D).map(({ title, ...x }) => ({ day: title, ...x })).sort((x, y) => x.day < y.day ? -1 : 1) };
};
// r37.23 two periods side by side
A.compare = async (req, b) => { await who(req); return (await import('./_period.js')).compare(str(b.kind, 8)); };
let hoursMemo = { at: 0, v: null };
A.hours = async (req, b) => {
  await who(req); if (!b.fresh && hoursMemo.v && now() - hoursMemo.at < 10 * 60e3) return hoursMemo.v;
  const DAYS = 28, from = now() - DAYS * 864e5, F = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Bucharest', weekday: 'short', hour: '2-digit', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit' }), WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const rounds = Array.from({ length: 7 }, () => Array(24).fill(0)), stake = rounds.map(r => [...r]), dep = rounds.map(r => [...r]), seen = new Map(); let total = 0, since = from; const all = new Set();
  const read = async kind => { let before = null; for (let i = 0; i < 15; i++) { const p = await call('events', { kind, limit: 1000, ...(before ? { before } : {}) });
    for (const e of p) { const t = Date.parse(e.at); if (t < from) return from; const x = Object.fromEntries(F.formatToParts(t).map(q => [q.type, q.value])), d = WD.indexOf(x.weekday), h = +x.hour; if (kind === 'deposit') { dep[d][h] += Number(e.amount) || 0; continue; } stake[d][h] += Number(e.stake) || 0; rounds[d][h]++; total++; all.add(e.username); const k = d + ':' + h; if (!seen.has(k)) seen.set(k, new Set()); seen.get(k).add(`${x.year}-${x.month}-${x.day}|${e.username}`); }
    if (p.length < 1000) return from; before = Number(p[p.length - 1].id); if (i === 14) return Date.parse(p[p.length - 1].at); } return from; };
  since = Math.max(...await Promise.all([read('spin'), read('table')]));   // a very busy casino: the period the 15,000 newest rounds of each kind cover
  await read('deposit');   // r37.23 money put in, by hour
  const weeks = Math.max(1, (now() - since) / (7 * 864e5)), players = rounds.map((r, d) => r.map((_, h) => Math.round((seen.get(d + ':' + h)?.size || 0) / weeks * 10) / 10));
  const v = { from: since, to: now(), days: Math.round((now() - since) / 864e5), total, players: all.size, grid: players, rounds, stake: stake.map(r => r.map(v => round2(v / weeks))), dep: dep.map(r => r.map(v => round2(v / (DAYS / 7)))) }; hoursMemo = { at: now(), v }; return v;
};
// ---------- daily report: active players, rounds, stake and measured return per game, with deviation alerts ----------
const DR = () => import('./_dayreport.js');
async function dailyData(b) {
  const D = await DR(), s = await settings(), pay = await payouts();
  const day = /^\d{4}-\d{2}-\d{2}$/.test(String(b.day || '')) && Number.isFinite(Date.parse(b.day)) ? b.day : new Date(now()).toISOString().slice(0, 10);
  const from = new Date(Date.parse(day + 'T00:00:00Z')), to = new Date(+from + 864e5), wfrom = new Date(+from - 6 * 864e5);
  const [dayRep, weekRep] = await Promise.all([call('report', { from: from.toISOString(), to: to.toISOString() }), call('report', { from: wfrom.toISOString(), to: to.toISOString() })]);
  const info = id => { const g = gameFor({ ...s, payouts: pay }, id); return g && { title: g.title, vol: g.vol, payout: g.payout }; };
  return { D, rep: D.buildDailyReport({ day, dayRep, weekRep, info }) };
}
// r33: bonus slots, observed vs theoretical return (admin only). Theory = the design target and the 10M-round simulation (docs/sim);
// observed = the live rounds of the last 7 days. The band is 3.5 standard errors using the simulated spread of that slot.
A.mechReport = async (req, b) => {
  const adm = await who(req); need(adm, 'admin');
  const D = await DR(), { SIM } = await import('./_sim.js'), s = await settings(), pay = await payouts();
  const to = new Date(Date.parse(new Date(now()).toISOString().slice(0, 10) + 'T00:00:00Z') + 864e5), from = new Date(+to - 7 * 864e5);
  const rep = await call('report', { from: from.toISOString(), to: to.toISOString() });
  const by = Object.fromEntries((rep.games || []).map(g => [g.game, g]));
  const rows = Object.keys(RULES).filter(id => RULES[id].fs || RULES[id].gfs || RULES[id].fsx || RULES[id].wheel).map(id => {
    const g = gameFor({ ...s, payouts: pay }, id), sim = SIM[id] || null, off = !!s.mechOff?.[id], o = by[id] || { spins: 0, stake: 0, win: 0 };
    const target = D.targetRtp(id, g?.payout ?? 100), theo = sim ? (off ? sim.off : sim.on) : null, sd = theo?.sd || 6;
    const st = D.rtpStatus(o, target, g?.vol || 'med', sd);
    return { game: id, title: g?.title || id, bonusOn: !off, target, sim: theo ? { rtp: theo.rtp, se: theo.se, rounds: sim.rounds, date: sim.date, bonusEvery: sim.on.every, volatility: sim.on.vol, maxX: sim.on.maxX } : null, spins: o.spins, stake: Math.round(o.stake * 100) / 100, win: Math.round(o.win * 100) / 100, ...st };
  }).sort((a, b) => a.title.localeCompare(b.title));
  return { rows, minSpins: D.MIN_SPINS, from: from.toISOString().slice(0, 10), to: new Date(+to - 864e5).toISOString().slice(0, 10) };
};
A.dailyReport = async (req, b) => {
  const adm = await who(req); need(adm, 'admin'); const rep = (await dailyData(b)).rep;
  // r36.41: banner taps and Bonus given that day, by reason (gift calendar, tournaments, drops, ...)
  try {
    const s = await settings(), bc = (await getDoc('cfg', 'bclicks'))?.data?.[rep.day] || {};
    rep.banners = (s.banners || []).map(x => ({ id: x.id, title: [x.title, x.strong].filter(Boolean).join(' '), on: !!x.on, taps: bc[x.id] || 0 }));
    const from = Date.parse(rep.day + 'T00:00:00Z'), to = from + 864e5; let before = null; const by = {};
    for (let i = 0; i < 5; i++) {
      const ev = await call('events', { kinds: ['bonus'], limit: 1000, ...(before ? { before } : {}) }); if (!ev.length) break;
      for (const e of ev) { const t = Date.parse(e.at); if (t >= from && t < to) { const k = e.meta?.why || 'Other'; (by[k] ||= { why: k, players: new Set(), amount: 0, n: 0 }); by[k].players.add(e.username); by[k].amount += Number(e.amount) || 0; by[k].n++; } }
      const last = ev[ev.length - 1]; if (Date.parse(last.at) < from) break; before = ev.reduce((m, e) => Math.min(m, Number(e.id)), Infinity);
    }
    rep.bonus = Object.values(by).map(x => ({ why: x.why, times: x.n, players: x.players.size, amount: round2(x.amount) })).sort((a, b) => b.amount - a.amount);
  } catch { rep.banners = rep.banners || []; rep.bonus = rep.bonus || []; }
  return rep;
};
// r36.88: every game over 1, 7 or 30 days: rounds, stakes, wins, measured return, and how often its bonus came and what it paid.
// Stakes and wins come from the existing report; the bonuses from the 'feature' rows written since r36.88.
A.gamesReport = async (req, b) => {
  const adm = await who(req); need(adm, 'admin'); const days = [1, 7, 30].includes(+b.days) ? +b.days : 7, D = await DR(), s = await settings(), pay = await payouts();
  const to = new Date(Date.parse(new Date(now()).toISOString().slice(0, 10) + 'T00:00:00Z') + 864e5), from = new Date(+to - days * 864e5), rep = await call('report', { from: from.toISOString(), to: to.toISOString() });
  const by = {}; let before = null, whole = false, oldest = null;
  for (let i = 0; i < 15; i++) {
    const ev = await call('events', { kinds: ['feature'], limit: 1000, ...(before ? { before } : {}) });
    for (const e of ev) { if (Date.parse(e.at) < +from) { whole = true; break; } oldest = e.at; const x = by[e.game] ||= { n: 0, paid: 0, bet: 0, top: 0 }, bet = Number(e.meta?.bet) || 0, w = Number(e.amount) || 0; x.n++; x.paid += w; x.bet += bet; if (bet > 0) x.top = Math.max(x.top, w / bet); }
    if (whole || ev.length < 1000) { whole = true; break; } before = Number(ev[ev.length - 1].id);
  }
  const games = (rep.games || []).map(g => { const c = gameFor({ ...s, payouts: pay }, g.game), x = by[g.game], target = D.targetRtp(g.game, c?.payout ?? 100);
    return { game: g.game, title: c?.title || g.game, rounds: g.spins, players: g.players, stake: round2(g.stake), win: round2(g.win), result: round2(g.stake - g.win), target, ...D.rtpStatus(g, target, c?.vol || 'med'), bonuses: x?.n || 0, every: x?.n ? Math.round(g.spins / x.n) : null, bonusAvg: x?.bet > 0 ? Math.round(x.paid / x.bet * 10) / 10 : null, bonusTop: x?.n ? Math.round(x.top * 10) / 10 : null }; }).sort((p, q) => q.stake - p.stake);
  return { days, from: from.toISOString().slice(0, 10), to: new Date(+to - 864e5).toISOString().slice(0, 10), games, bonusSince: whole ? null : oldest, minSpins: D.MIN_SPINS };
};
// r36.40: support checks a round receipt the player sends (round number + code)
A.checkReceipt = async (req, b) => {
  const adm = await who(req); need(adm, 'support'); const id = Math.floor(Number(b.id));
  const [e] = id > 0 ? await call('events', { kind: 'spin', before: id + 1, limit: 1 }) : [];
  if (!e || Number(e.id) !== id) return { found: false };
  const R = await import('./_receipt.js'), want = String(b.code || '').toUpperCase().replace(/[^0-9A-F]/g, ''), real = R.code(e);
  return { found: true, match: !!want && want === real.replace(/-/g, ''), round: { id: e.id, username: e.username, game: e.game, stake: e.stake, win: e.win, at: e.at } };
};
A.dailyAlerts = async (req, b) => {
  const adm = await who(req); need(adm, 'admin'); const { D, rep } = await dailyData(b), S = await SUP(); let raised = 0;
  for (const a of rep.alerts) {
    try { await putDoc('cfg', `rtpalert-${rep.day}-${a.game}`, { at: now(), by: adm.username }, { create: true }); }
    catch (e) { if (e?.name === 'Conflict') continue; throw e; }       // already raised for this game and day
    await S.raiseAlert({ source: 'RTP', reason: D.alertText(a), severity: 'medium' }); raised++;
  }
  await audit(adm, 'rtp_alerts', rep.day, { raised, found: rep.alerts.length });
  return { raised, found: rep.alerts.length };
};
A.report = async (req, b) => { await who(req); return call('report', { from: b.from || null, to: b.to || null }); };

// ---------- players ----------
A.players = async (req, b) => {
  await who(req); let q = str(b.q, 60); const hn = /^(?:player|juc[aă]tor(?:ul)?)\s*(\d{4})$/i.exec(q.trim()); if (hn) q = Object.entries((await getDoc('cfg', 'anon'))?.data || {}).find(x => x[1] === 'Player ' + hn[1])?.[0] || q;   // r37.25 the number other players see
  const r = await call('list', { col: 'player', q, sort: b.sort || 'updated', limit: Math.min(+b.limit || 50, 200), offset: +b.offset || 0 });
  return { total: r.total, rows: r.rows.map(x => { const a = x.data; return { id: x.id, username: a.username, email: a.email, display: a.display, anon: a.anon || null, cash: a.cash, bonus: a.bonus, total: total(a), freeSpins: a.freeSpins, vip: a.vip, status: a.status || 'active', created: a.created, lastSeen: a.lastSeen, excludedUntil: a.excludedUntil, breakUntil: a.breakUntil }; }) };
};
A.player = async (req, b) => {
  const adm = await who(req);
  const d = await getDoc('player', pid(b.id));
  if (!d) throw new Fail('Player not found.', 404);
  const [ev, aud] = await Promise.all([call('events', { username: pid(b.id), limit: 150 }), call('audit', { target: pid(b.id), limit: 50 })]);
  const acc = { ...publicAccount(d.data), adminNotes: d.data.adminNotes || [] };
  if (acc.payout && !canBank(adm)) acc.payout = { ...acc.payout, iban: (await import('./_cashier.js')).maskIban(acc.payout.iban) };   // bank details only for payment roles
  return { account: acc, events: ev, audit: aud };
};
// Send a notification to every subscribed device (promotions, bonuses, news). Admin or owner.
A.broadcast = async (req, b) => {
  const adm = await who(req); need(adm, 'admin');
  const title = str(b.title).slice(0, 60), text = str(b.body).slice(0, 180), url = /^\/#\/[\w\/?=&-]*$/.test(b.url || '') ? b.url : '/#/';
  if (!title || !text) throw new Fail('Write a title and a message.');
  const P = await import('./_push.js');
  if (!P.pushReady) throw new Fail('Notifications are not configured on the server.');
  const r = await P.broadcast({ title, body: text, url, tag: 'promo-' + Date.now() }, d => b.audience === 'players' ? !!d.data.user : true);
  await audit(adm, 'broadcast', b.audience === 'players' ? 'players' : 'all', { title, url, sent: r.sent, total: r.total });
  return r;
};
// r37.14 bonus costs and campaigns (see _perks.js)
A.bonusCosts = async (req, b) => { const adm = await who(req); need(adm, 'admin'); return PK.bonusCosts([1, 7, 30, 90].includes(+b.days) ? +b.days : 30); };
A.campPreview = async (req, b) => { const adm = await who(req); need(adm, 'admin'); return PK.campPreview(b, await settings(true)); };
A.campCreate = async (req, b) => { const adm = await who(req); need(adm, 'admin'); const c = await PK.campCreate(b, await settings(true), adm.username); await audit(adm, 'campaign', c.id, { group: c.group, amount: c.amount, planned: c.planned, text: c.text }); return c; };
A.campRun = async (req, b) => { const adm = await who(req); need(adm, 'admin'); return PK.campRun(b.id, await settings(true)); };
A.camps = async req => { const adm = await who(req); need(adm, 'admin'); return { rows: await PK.campList() }; };
A.pushStats = async req => {
  await who(req); const P = await import('./_push.js');
  let total = 0, players = 0; for await (const d of P.allSubs()) { total++; if (d.data.user) players++; }
  return { ready: P.pushReady, total, players };
};
A.adjust = async (req, b) => {
  const adm = await who(req); need(adm, 'admin');
  const field = ['cash', 'bonus', 'freeSpins'].includes(b.field) ? b.field : null;
  if (!field) throw new Fail('Choose cash, bonus or free spins.');
  const delta = field === 'freeSpins' ? Math.round(num(b.delta, -100000, 100000, 'Amount')) : round2(num(b.delta, -1e7, 1e7, 'Amount'));
  const reason = str(b.reason); if (!reason) throw new Fail('Write a reason.');
  const r = await update('player', pid(b.id), a => {
    const next = field === 'freeSpins' ? a.freeSpins + delta : round2(a[field] + delta);
    if (next < 0) throw new Fail('The balance can\'t go below zero.');
    a[field] = next;
    if (field === 'cash' && (a.real || 0) > a.cash) a.real = a.cash;   // an adjustment adds play money only; a removal can't leave more withdrawable than Cash
    if (b.notify) note(a, `${delta >= 0 ? 'Added' : 'Removed'} by Vegas Games: ${field === 'freeSpins' ? Math.abs(delta) + ' free spins' : '€' + Math.abs(delta).toFixed(2) + (field === 'bonus' ? ' bonus' : '')}. ${reason}`);
  });
  if (r.missing) throw new Fail('Player not found.', 404);
  await events([{ kind: 'admin_adjust', username: pid(b.id), amount: field === 'freeSpins' ? 0 : delta, meta: { field, delta, reason, admin: adm.username } }]);
  await audit(adm, 'adjust_' + field, pid(b.id), { delta, reason });
  if (b.notify && delta > 0) (await import('./_push.js')).notifyUser(pid(b.id), { title: field === 'freeSpins' ? 'Free spins added' : field === 'bonus' ? 'Bonus added' : 'EUR added', body: `${field === 'freeSpins' ? delta + ' free spins' : '€' + delta.toFixed(2) + (field === 'bonus' ? ' bonus' : '')} are in your account. ${reason}`.slice(0, 180), url: '/#/wallet', tag: 'bonus' }).catch(() => {});
  return { account: publicAccount(r.data) };
};
A.status = async (req, b) => {
  const adm = await who(req); need(adm, 'admin');
  const status = b.status === 'blocked' ? 'blocked' : 'active', reason = str(b.reason);
  if (status === 'blocked' && !reason) throw new Fail('Write a reason for the block.');
  const r = await update('player', pid(b.id), a => { a.status = status; a.blockReason = status === 'blocked' ? reason : ''; });
  if (r.missing) throw new Fail('Player not found.', 404);
  if (status === 'blocked') await endAllSessions('player', pid(b.id));
  await audit(adm, status === 'blocked' ? 'block' : 'unblock', pid(b.id), { reason });
  return { account: publicAccount(r.data) };
};
A.note = async (req, b) => {
  const adm = await who(req), text = str(b.text, 1000); if (!text) throw new Fail('Write a note.');
  const r = await update('player', pid(b.id), a => { a.adminNotes = [{ at: now(), by: adm.username, text }, ...(a.adminNotes || [])].slice(0, 100); });
  if (r.missing) throw new Fail('Player not found.', 404);
  await audit(adm, 'note', pid(b.id), { text });
  return { account: publicAccount(r.data) };
};
A.message = async (req, b) => {
  const adm = await who(req), text = str(b.text, 500); if (!text) throw new Fail('Write a message.');
  const ids = b.all ? null : [pid(b.id)];
  if (!ids) need(adm, 'admin');
  let n = 0;
  if (ids) { const r = await update('player', ids[0], a => note(a, text)); if (r.missing) throw new Fail('Player not found.', 404); n = 1; }
  else for (let off = 0; ; off += 500) {
    const page = await call('list', { col: 'player', limit: 500, offset: off });
    for (const row of page.rows) { await update('player', row.id, a => note(a, text)); n++; }
    if (page.rows.length < 500) break;
  }
  await audit(adm, b.all ? 'message_all' : 'message', b.all ? '*' : ids[0], { text, count: n });
  if (b.push) { const P = await import('./_push.js'); const msg = { title: 'Message from Vegas Games', body: text.slice(0, 180), url: '/#/menu', tag: 'msg' }; if (ids) await P.notifyUser(ids[0], msg).catch(() => {}); else await P.broadcast(msg, d => !!d.data.user).catch(() => {}); }
  return { sent: n };
};
A.resetPassword = async (req, b) => {
  const adm = await who(req); need(adm, 'admin');
  const temp = 'Vg' + randHex(4) + '7';
  const d = await getDoc('player', pid(b.id)); if (!d) throw new Fail('Player not found.', 404);
  const pass = await hashPw(temp, d.data.salt);
  await update('player', pid(b.id), a => { a.pass = pass; a.pin = null; a.pk = []; note(a, 'Your password was reset by support.'); });
  await endAllSessions('player', pid(b.id));
  await audit(adm, 'reset_password', pid(b.id));
  return { temp };
};
// ---------- r37.03 safety: backups, linked accounts, identity checks, date of birth, phone code, launch checklist ----------
const SF = () => import('./_safety.js');
A.safety = async req => { const adm = await who(req); need(adm, 'admin'); const S = await SF(), [bak, L, kyc, conf, chk] = await Promise.all([S.bakList(), S.links(), S.kycList(), S.kycConf(), getDoc('cfg', 'launch')]); await audit(adm, 'safety_view', '*'); return { backups: bak, links: L, kyc, kycConf: conf, check: chk?.data || {}, owner: adm.role === 'owner' }; };
A.backupNow = async req => { const adm = await who(req); need(adm, 'admin'); const last = (await (await SF()).bakList()).rows?.[0]; if (last && now() - last.at < 60e3) throw new Fail('A copy was made less than a minute ago.', 429); const r = await (await SF()).backup(adm.username); await audit(adm, 'backup_now', r.id, { docs: r.docs }); return { row: r }; };
A.backupCheck = async (req, b) => { const adm = await who(req); need(adm, 'admin'); const r = await (await SF()).bakCheck(b.id); await audit(adm, 'backup_check', str(b.id), { ok: r.ok }); return r; };
A.backupPart = async (req, b) => { const adm = await who(req); need(adm, 'owner'); const i = Math.floor(Number(b.part) || 0), r = await (await SF()).bakPart(b.id, i, b.pw); if (!i) await audit(adm, 'backup_download', str(b.id)); return r; };
A.linkOk = async (req, b) => { const adm = await who(req); need(adm, 'admin'); const r = await (await SF()).linkOk(adm, b.key, b.on !== false, b.why); await audit(adm, 'link_ok', str(b.key), { on: b.on !== false }); return r; };
A.kycSave = async (req, b) => { const adm = await who(req); need(adm, 'owner'); const v = await (await SF()).kycSave(b); await audit(adm, 'kyc_settings', '*', v); return { kycConf: v }; };
A.kycImage = async (req, b) => { const adm = await who(req); need(adm, 'admin'); const r = await (await SF()).kycImage(b.id); await audit(adm, 'kyc_view', r.u, { id: str(b.id) }); return r; };
A.kycDecide = async (req, b) => { const adm = await who(req); need(adm, 'admin'); const r = await (await SF()).kycDecide(adm, { ...b, id: pid(b.id) }); await audit(adm, b.ok ? 'kyc_ok' : 'kyc_refused', pid(b.id)); return r; };
A.setDob = async (req, b) => { const adm = await who(req); need(adm, 'admin'); const why = str(b.why, 200); if (why.length < 3) throw new Fail('Write why you change it.'); const dob = (await SF()).checkDob(b.dob); let old = ''; const r = await update('player', pid(b.id), a => { old = a.dob || ''; a.dob = dob; note(a, 'Your date of birth was corrected by Vegas Games.'); }); if (r.missing) throw new Fail('Player not found.', 404); await audit(adm, 'set_dob', pid(b.id), { old, dob, why }); return { dob }; };
A.code2Player = async (req, b) => { const adm = await who(req); need(adm, 'admin'); const why = str(b.why, 200); if (why.length < 3) throw new Fail('Write how you checked that it is really the player.'); const r = await update('player', pid(b.id), a => { if (!a.totp) return { abort: true }; a.totp = null; note(a, 'Your phone code was switched off by support. If you did not ask for this, contact us now.'); }); if (r.missing) throw new Fail('Player not found.', 404); if (r.abort) throw new Fail('The phone code is not on.'); await endAllSessions('player', pid(b.id)); await audit(adm, 'player_code2_off', pid(b.id), { why }); return { ok: true }; };
A.launchGet = async req => { const adm = await who(req); need(adm, 'support'); return { check: (await getDoc('cfg', 'launch'))?.data || {} }; };
A.launchCheck = async (req, b) => { const adm = await who(req); need(adm, 'support'); const p = Math.floor(+b.phone), i = Math.floor(+b.step); if (!(p >= 0 && p < 3 && i >= 0 && i < 40)) throw new Fail('Unknown step.'); const r = await update('cfg', 'launch', d => { d.phones ||= ['', '', '']; d.steps ||= {}; if (b.name != null) d.phones[p] = str(b.name, 40); else { const k = p + '.' + i; if (!['ok', 'bad'].includes(b.v)) delete d.steps[k]; else d.steps[k] = { v: b.v, note: str(b.note, 200), by: adm.username, at: now() }; } }, { create: () => ({}) }); return { check: r.data }; };
A.deletePlayer = async (req, b) => {
  const adm = await who(req); need(adm, 'owner');
  if (str(b.confirm) !== pid(b.id)) throw new Fail('Type the username to confirm.');
  await endAllSessions('player', pid(b.id));
  for (const id of (await getDoc('player', pid(b.id)))?.data.kyc?.ids || []) await delDoc('kyc', id).catch(() => {});
  await (await SUP()).wipePics('p:' + pid(b.id)).catch(() => {}); await update('cfg', 'anon', d => { delete d[pid(b.id)]; }).catch(() => {});
  await delDoc('player', pid(b.id));
  await audit(adm, 'delete_player', pid(b.id));
  return { ok: true };
};
// ---------- Player 360: one page with everything about a player ----------
// support: search and read (no internal notes) · admin and owner: notes, CSV export. Every read and write is written to the audit log.
// IBANs are always masked here, for every role (full details stay on the cashier pages for payment roles).
const P360_PAGE = 25, P360_MAX = 1000   // the database returns at most 1000 events per call;
const roundRow = e => ({ id: e.id, at: e.at, kind: e.kind, game: e.game || '', stake: e.stake || 0, win: e.win || 0, net: round2((e.win || 0) - (e.stake || 0)), bonus: !!(e.meta && (e.meta.bought || e.meta.settles)) });
const ROUND_KINDS = ['spin', 'buy', 'gamble'];
A.p360Search = async (req, b) => {
  const adm = await who(req), q = str(b.q, 60).toLowerCase(); if (q.length < 2) throw new Fail('Type at least 2 characters.');
  const exact = await getDoc('player', pid(q));
  const r = await call('list', { col: 'player', q, sort: 'updated', limit: 10, offset: 0 });
  const rows = [...(exact ? [{ id: pid(q), data: exact.data }] : []), ...r.rows.filter(x => x.id !== pid(q))].slice(0, 10)
    .map(x => ({ id: x.id, username: x.data.username, display: x.data.display, email: x.data.email, status: x.data.status || 'active', lastSeen: x.data.lastSeen || 0 }));
  await audit(adm, 'p360_search', '*', { q, found: rows.length });
  return { rows };
};
A.p360 = async (req, b) => {
  const adm = await who(req), id = pid(b.id), d = await getDoc('player', id);
  if (!d) throw new Fail('Player not found.', 404);
  const a = d.data, s = await settings();
  const ev = await call('events', { username: id, kinds: ROUND_KINDS, limit: P360_PAGE + 1 });
  const more = ev.length > P360_PAGE, rounds = ev.slice(0, P360_PAGE).map(roundRow);
  const [sum, bonuses] = await Promise.all([call('events', { username: id, kinds: ['spin'], limit: P360_MAX }), call('events', { username: id, kind: 'bonus', limit: 20 })]);
  const tier = tierOf(s, a.vip || 0), next = s.vip.find(t => t.at > (a.vip || 0)) || null;
  const today = new Date().toISOString().slice(0, 10), tl = a.tlim ? tlimit(structuredClone(a)).cur : 0, tp = a.tplay?.day === today ? Math.floor(a.tplay.ms / 6e4) : 0;
  const missions = s.missions.filter(m => a.missions?.[m.id]).map(m => { const st = a.missions[m.id]; return { id: m.id, title: m.title, goal: m.goal, progress: st.progress || 0, claimed: !!st.claimed, started: st.started || 0, expired: !st.claimed && st.progress < m.goal && now() > (st.started || 0) + m.hours * 36e5 }; });
  const out = {
    profile: { id, username: a.username, display: a.display, anon: a.anon || null, email: a.email, created: a.created, lastSeen: a.lastSeen, status: a.status || 'active', blockReason: a.blockReason || '', pin: !!a.pin, code2: !!a.totp?.on, dob: a.dob || '', kyc: a.kyc?.st || '', welcome: !!a.welcome },
    wallet: { cash: a.cash, bonus: a.bonus, freeSpins: a.freeSpins, reserved: round2(a.reserved || 0) },
    payout: a.payout ? { holder: a.payout.holder || '', iban: (await import('./_cashier.js')).maskIban(a.payout.iban) } : null,
    limits: {
      topup: { daily: a.limits?.daily || 0, weekly: a.limits?.weekly || 0, monthly: a.limits?.monthly || 0 },
      reminderMin: a.reminder || 0, timeLimitMin: tl, playedTodayMin: tp,
      breakUntil: a.breakUntil > now() ? a.breakUntil : 0, excludedUntil: a.excludedUntil > now() ? a.excludedUntil : 0
    },
    vip: { points: a.vip || 0, tier: { id: tier.id, name: tier.name }, next: next ? { name: next.name, at: next.at, left: round2(next.at - (a.vip || 0)) } : null },
    missions,
    badges: { stored: false, note: 'Badges and play levels are kept on the player\'s own device, so they are not available here.' },
    totals: { rounds: sum.length, capped: sum.length >= P360_MAX, staked: round2(sum.reduce((x, e) => x + (e.stake || 0), 0)), won: round2(sum.reduce((x, e) => x + (e.win || 0), 0)) },
    bonuses: bonuses.map(e => ({ at: e.at, amount: e.amount, why: e.meta?.why || '' })),
    rounds: { rows: rounds, next: more ? rounds[rounds.length - 1].id : null },
    notes: RANK[adm.role] >= RANK.admin ? (a.adminNotes || []) : null,   // support has no access to internal notes
    canNotes: RANK[adm.role] >= RANK.admin, canExport: RANK[adm.role] >= RANK.admin
  };
  await audit(adm, 'p360_view', id);
  return out;
};
A.p360Rounds = async (req, b) => {
  const adm = await who(req), id = pid(b.id); if (!(await getDoc('player', id))) throw new Fail('Player not found.', 404);
  const before = Math.max(0, Math.floor(Number(b.before) || 0)) || null;
  const ev = await call('events', { username: id, kinds: ROUND_KINDS, before, limit: P360_PAGE + 1 });
  const more = ev.length > P360_PAGE, rows = ev.slice(0, P360_PAGE).map(roundRow);
  await audit(adm, 'p360_rounds', id, { before });
  return { rows, next: more ? rows[rows.length - 1].id : null };
};
A.p360Note = async (req, b) => {
  const adm = await who(req); need(adm, 'admin');
  const text = str(b.text, 1000); if (!text) throw new Fail('Write a note.');
  const r = await update('player', pid(b.id), a => { a.adminNotes = [{ at: now(), by: adm.username, text }, ...(a.adminNotes || [])].slice(0, 100); });
  if (r.missing) throw new Fail('Player not found.', 404);
  await audit(adm, 'p360_note', pid(b.id), { text });
  return { notes: r.data.adminNotes };
};
// CSV of the player's rounds (newest first, up to 1000). Cells that start with = + - @ are neutralised for spreadsheets.
const csvCell = v => { let t = String(v ?? ''); if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; return /[",\n\r]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
A.p360Export = async (req, b) => {
  const adm = await who(req); need(adm, 'admin');
  const id = pid(b.id); if (!(await getDoc('player', id))) throw new Fail('Player not found.', 404);
  const ev = await call('events', { username: id, kinds: ROUND_KINDS, limit: P360_MAX });
  const head = ['id', 'at', 'type', 'game', 'stake', 'win', 'net', 'bonus_round'];
  const csv = [head.join(','), ...ev.map(roundRow).map(r => [r.id, r.at, r.kind, r.game, r.stake.toFixed(2), r.win.toFixed(2), r.net.toFixed(2), r.bonus ? 'yes' : 'no'].map(csvCell).join(','))].join('\n') + '\n';
  await audit(adm, 'p360_export', id, { rows: ev.length });
  return { name: `player-${id}-rounds.csv`, csv, rows: ev.length };
};
A.events = async (req, b) => { await who(req); return { rows: await call('events', { username: b.username ? pid(b.username) : null, kind: b.kind || null, game: b.game || null, before: b.before || null, limit: 200 }) }; };

// ---------- settings ----------
// r37.18: the badge in force (an old NEW is over), so saving the Games table does not renew it
const eff = s => ({ ...s, games: Object.fromEntries(Object.entries(s.games).map(([id, c]) => [id, { ...c, badge: badgeOf(id, c) }])) });
A.settings = async req => {
  await who(req);
  const st = await settings(true), pv = await payouts(), live = { ...st, payouts: pv };
  // the Games table shows the payout factor in force (cfg/payout), with its version
  const shown = { ...st, games: Object.fromEntries(Object.entries(eff(st).games).map(([id, c]) => [id, { ...c, payout: gameFor(live, id)?.payout ?? c.payout, payoutRev: pv.games?.[id]?.rev || 0 }])) };
  return { settings: shown, promoUses: (await getDoc('cfg', 'pcuses'))?.data || {}, top10Default: TOP10, adminCats: ADMIN_CATS, bannerArt: BANNER_ART, bannerLinks: BANNER_LINKS, homeSections: HOME_SECTIONS, pools: await pools(), catalog: await DR().then(D => GAMES.map(g => ({ autoCats: autoCats(GAMES, g, topOrder(st.lobby, TOP10)), id: g.id, target: D.targetRtp(g.id, 100), title: g.title, studio: g.studio, mode: g.mode, lines: g.lines, vol: g.vol, buy: g.buy, jackpot: g.jackpot, icon: g.icon, colors: g.colors, mech: (RULES[g.id]?.fs || RULES[g.id]?.gfs) ? 'Free spins' : undefined }))), stakes: STAKES };
};
function cleanSection(section, v, s) {
  switch (section) {
    case 'refer': {   // r36.46 invite a friend (Bonus EUR; off until the owner sets the amounts)
      return { on: !!v?.on, inviter: round2(num(v?.inviter ?? 0, 0, 1000, 'Bonus for the inviter')), friend: round2(num(v?.friend ?? 0, 0, 1000, 'Bonus for the friend')), rounds: Math.round(num(v?.rounds ?? 50, 1, 10000, 'Paid rounds before the bonus')), max: Math.round(num(v?.max ?? 10, 1, 1000, 'Friends per month')) };
    }
    case 'promoCodes': {   // r36.46
      if (!Array.isArray(v) || v.length > 50) throw new Fail('Up to 50 promo codes.');
      const seen = new Set();
      return v.map((c, i) => {
        const code = String(c?.code || '').trim().toUpperCase();
        if (!/^[A-Z0-9]{3,20}$/.test(code)) throw new Fail(`Code ${i + 1}: 3-20 letters or digits.`);
        if (seen.has(code)) throw new Fail(`Code ${code} is listed twice.`); seen.add(code);
        const d = x => /^\d{4}-\d{2}-\d{2}$/.test(String(x || '')) ? String(x) : '';
        return { code, on: !!c.on, amount: round2(num(c.amount ?? 0, 0, 1000, `${code}: bonus`)), spins: Math.round(num(c.spins ?? 0, 0, 500, `${code}: free spins`)), uses: Math.round(num(c.uses ?? 0, 0, 1000000, `${code}: uses`)), from: d(c.from), to: d(c.to) };
      });
    }
    case 'shop': {   // r36.51 VG Coins shop: on/off, earning rates, each item's name, price and amount (kinds stay fixed)
      const cur = s.shop || {}, base = SHOP_ITEMS;
      const num = (x, lo, hi, what) => { const n = Number(x); if (!Number.isFinite(n) || n < lo || n > hi) throw new Fail(`${what} must be between ${lo} and ${hi}.`); return n; };
      const items = base.map(d => { const o = (cur.items || []).find(x => x.id === d.id) || d, n = (v?.items || []).find(x => x.id === d.id) || o;
        const it = { ...d, name: String(n.name || d.name).trim().slice(0, 30) || d.name, price: Math.round(num(n.price, 1, 1000000, d.name + ' price')), on: n.on !== false };
        if (d.kind === 'fs') it.value = Math.round(num(n.value ?? d.value, 1, 500, d.name + ' free spins'));
        if (d.kind === 'bonus') it.value = Math.round(num(n.value ?? d.value, 0.5, 500, d.name + ' bonus') * 2) / 2;
        return it; });
      return { on: !!v?.on, perEuro: Math.round(num(v?.perEuro ?? 1, 0, 100, 'Coins per €1') * 10) / 10, perMission: Math.round(num(v?.perMission ?? 50, 0, 10000, 'Coins per mission')), items };
    }
    case 'footer': {   // r36.53 plain text only (shown escaped); links go to a page of the casino, an https address or the support chat
      const t = (x, n, what) => { const v2 = String(x ?? '').replace(/[<>]/g, '').trim(); if (v2.length > n) throw new Fail(`${what}: at most ${n} characters.`); return v2; };
      const links = (Array.isArray(v?.links) ? v.links : []).slice(0, 12).map((l, i) => {
        const label = t(l?.label, 40, `Link ${i + 1} text`), href = String(l?.href || '').trim();
        if (!label) throw new Fail(`Link ${i + 1}: write its text.`);
        if (!(href === 'chat' || /^#\/[\w\/-]*$/.test(href) || /^https:\/\/[^\s"'<>]+$/.test(href))) throw new Fail(`Link "${label}": use a casino page (#/…), the support chat or an https:// address.`);
        return { label, href, on: l?.on !== false };
      });
      return { logo: v?.logo !== false, age: v?.age !== false, ageText: t(v?.ageText || '18+', 8, '18+ badge'), build: v?.build !== false, links, note: t(v?.note, 600, 'Note'), copy: t(v?.copy, 120, 'Copyright line') };
    }
    case 'gotm': { const id = String(v?.id || ''); if (id && !GAMES.some(g => g.id === id)) throw new Fail('Choose a slot from the list.'); return { id, note: String(v?.note || '').trim().slice(0, 120) }; }   // r36.50
    case 'home': { const ids = HOME_SECTIONS.map(x => x[0]); return { hidden: [...new Set((Array.isArray(v?.hidden) ? v.hidden : []).map(String).filter(x => ids.includes(x)))] }; }   // r36.47
    case 'season': return ['christmas', 'easter', 'newyear'].includes(v) ? v : 'none';   // r36.42
    case 'ticker': return { on: !!v?.on, min: round2(num(v?.min ?? 10, 1, 100000, 'Smallest win shown')) };   // r36.31
    case 'dtour': {   // r36.38: Daily Tournament prizes, Bonus EUR for places 1-3
      return { prizes: Array.from({ length: 3 }, (_, i) => round2(num(v?.prizes?.[i] ?? 0, 0, 10000, `Prize ${i + 1}`))) };
    }
    case 'calendar': {   // r36.33: Bonus per day, 0 = nothing that day; the owner switches it on
      const days = Array.from({ length: 7 }, (_, i) => round2(num(v?.days?.[i] ?? 0, 0, 1000, `Day ${i + 1}`)));
      return { on: !!v?.on, days };
    }
    case 'banners': {   // r36.28: up to 8 banners; art from the gallery, a safe link, short texts, optional dates
      const str2 = (x, n) => String(x ?? '').replace(/[<>]/g, '').trim().slice(0, n), date = x => /^\d{4}-\d{2}-\d{2}$/.test(x || '') ? x : '';
      const list = (Array.isArray(v) ? v : []).slice(0, 8).map((b, i) => {
        if (!BANNER_ART[b?.img]) throw new Fail(`Banner ${i + 1}: choose a picture.`);
        const link = bannerLink(b.link); if (!link) throw new Fail(`Banner ${i + 1}: choose where it leads.`);
        return { id: str2(b.id, 20) || 'b' + Date.now().toString(36) + i, on: !!b.on, first: !!b.first, img: b.img, title: str2(b.title, 24), strong: str2(b.strong, 24), line: str2(b.line, 40), cta: str2(b.cta, 18) || 'PLAY NOW', link, from: date(b.from), to: date(b.to) };
      });
      return list;
    }
    case 'lobby': {   // r36.27: only known slots, each at most once; a slot cannot be both added to and removed from a category
      const ids = new Set(GAMES.map(g => g.id)), list = (a, max, what) => { const o = [...new Set((Array.isArray(a) ? a : []).filter(x => ids.has(x)))]; if (o.length > max) throw new Fail(`${what}: at most ${max} slots.`); return o; };
      const cats = {};
      for (const id of ADMIN_CATS) { const c = v?.cats?.[id]; if (!c) continue; const add = list(c.add, 60, id), remove = list(c.remove, 60, id).filter(x => !add.includes(x)); if (add.length || remove.length) cats[id] = { add, remove }; }
      return { top10: list(v?.top10, 10, 'Top 10'), recoNew: list(v?.recoNew, 8, 'Recommended for new players'), cats };
    }
    case 'games': {
      const out = {};
      for (const g of GAMES) {
        const c = v[g.id]; if (!c) continue;
        const minBet = num(c.minBet, STAKES[0], STAKES[STAKES.length - 1], 'Min stake'), maxBet = num(c.maxBet, minBet, STAKES[STAKES.length - 1], 'Max stake');
        out[g.id] = { enabled: !!c.enabled, badge: ['', 'HOT', 'NEW'].includes(c.badge) ? c.badge : '', ...(c.badge === 'NEW' ? { newAt: badgeOf(g.id, s.games[g.id] || {}) === 'NEW' ? s.games[g.id]?.newAt || 0 : now() } : {}), order: Math.round(num(c.order, 0, 999, 'Order')), minBet, maxBet, payout: num(c.payout, 50, 120, 'Payout factor (%)'), title: str(c.title, 40) || g.title, jackpot: ['vegas', 'bell', 'none'].includes(c.jackpot) ? c.jackpot : (s.games[g.id]?.jackpot || 'vegas') };
      }
      return { ...s.games, ...out };
    }
    case 'promos': return (Array.isArray(v) ? v : []).slice(0, 8).map(p => ({ title: str(p.title, 20), strong: str(p.strong, 30), line: str(p.line, 40), extra: str(p.extra, 12), extraSub: str(p.extraSub, 20), cta: str(p.cta, 20) || 'PLAY NOW', action: ['welcome', 'missions', 'jackpots', 'wheel', 'slots'].includes(p.action) ? p.action : 'slots', art: ['seven', 'clover', 'bell', 'crown', 'diamond', 'star', 'dollar', 'cherry'].includes(p.art) ? p.art : 'seven', enabled: !!p.enabled }));
    case 'wheel': {
      const segs = (v.segments || []).slice(0, 12).map(w => ({ id: str(w.id, 20) || randHex(3), label: str(w.label, 10), sub: str(w.sub, 14), kind: ['fs', 'bonus', 'jackpot'].includes(w.kind) ? w.kind : 'bonus', value: num(w.value, 0, 100000, 'Prize'), color: ['black', 'red', 'gold'].includes(w.color) ? w.color : 'black', weight: num(w.weight, 0, 1000, 'Weight') }));
      if (segs.length < 3) throw new Fail('The wheel needs at least 3 segments.');
      if (!segs.some(w => w.weight > 0)) throw new Fail('At least one segment needs a weight above 0.');
      return { cooldownHours: num(v.cooldownHours, 1, 168, 'Cooldown (hours)'), extraAfter: Math.round(num(v.extraAfter ?? s.wheel.extraAfter ?? 0, 0, 10000, 'Extra spin after (paid spins)')), segments: segs };
    }
    case 'missions': return (v || []).map(m => { const base = s.missions.find(x => x.id === m.id); if (!base) return null; return { ...base, title: str(m.title, 40) || base.title, text: str(m.text, 120) || base.text, goal: num(m.goal, 1, 100000, 'Goal'), hours: num(m.hours, 1, 24 * 60, 'Hours'), reward: { kind: m.reward?.kind === 'fs' ? 'fs' : 'bonus', value: num(m.reward?.value, 1, 100000, 'Reward') }, enabled: !!m.enabled }; }).filter(Boolean);
    case 'welcome': return { signupOn: v.signupOn !== false, signupCash: num(v.signupCash, 0, 100000, 'Sign-up cash'), signupBonus: num(v.signupBonus, 0, 100000, 'Sign-up bonus'), bonus: num(v.bonus, 0, 100000, 'Welcome bonus'), freeSpins: Math.round(num(v.freeSpins, 0, 10000, 'Free spins')), fsStake: num(v.fsStake, 0.2, 10, 'Free spin stake') };
    case 'jackpots': return Object.fromEntries(Object.entries(s.jackpots).map(([k, j]) => { const n = v[k] || j; return [k, { name: str(n.name, 40) || j.name, enabled: !!n.enabled, seed: Object.fromEntries(TIERS.map(t => [t, num(n.seed?.[t], 1, 1e7, t.toUpperCase() + ' seed')])),
      // r36.87: this level surely falls every day by this hour (Bucharest time); off unless the owner switches it on
      must: { on: !!n.must?.on, tier: ['mini', 'minor'].includes(n.must?.tier) ? n.must.tier : 'mini', hour: Math.round(num(n.must?.hour ?? 21, 1, 23, 'Hour')), min: num(n.must?.min ?? 0.2, 0, 100, 'Minimum stake') } }]; }));
    case 'sessionSummary': {
      const hours = [...new Set(String(Array.isArray(v?.hours) ? v.hours.join(',') : v?.hours ?? '').split(/[,;\s]+/).map(Number).filter(n => Number.isFinite(n) && n >= 0.25 && n <= 24).map(n => Math.round(n * 4) / 4))].sort((a, b) => a - b).slice(0, 8);
      if (v?.on !== false && !hours.length) throw new Fail('Give at least one time (for example 1, 3, 6), between 0.25 and 24 hours.');
      return { on: v?.on !== false, hours: hours.length ? hours : [1, 3, 6, 12] };
    }
    case 'jackpotRate': return num(v, 0, 10, 'Jackpot drop rate');
    case 'events': return PR.cleanEvents(v, GAMES.map(g => g.id), ['roulette', 'blackjack', 'baccarat', 'holdem', 'wheel']);
    case 'symalbum': return cleanAlbum(v);
    case 'perks': return PK.cleanPerks(v, s);
    case 'drops': return PR.cleanDrops(v, GAMES.map(g => g.id));
    case 'mechOff': return Object.fromEntries(Object.keys(RULES).filter(id => (RULES[id].fs || RULES[id].gfs || RULES[id].fsx || RULES[id].wheel) && v && v[id]).map(id => [id, true]));   // bonus features switched off, per slot
    case 'vip': return s.vip.map((t, i) => ({ ...t, name: str(v[i]?.name, 20) || t.name, at: i === 0 ? 0 : num(v[i]?.at, 1, 1e9, 'Points'), mult: num(v[i]?.mult, 1, 1000, 'Multiplier') }));
    case 'maxTopup': return num(v, 1, 1e6, 'Max top-up');
    case 'maintenance': {   // r37.26: now, or at a set time (Romanian time), with or without an end
      const out = { on: !!v.on, message: str(v.message, 200) || 'Maintenance in progress.' }; if (!v.at || v.on) return out;
      const at = roMinute(v.at), len = Math.round(Number(v.minutes) || 0); if (!at) throw new Fail('Choose the day and the hour.'); if (at < now() + 60e3) throw new Fail('This time has passed. Choose a later one.'); if (at > now() + 30 * 864e5) throw new Fail('At most 30 days ahead.'); if (len < 0 || len > 2880) throw new Fail('At most 48 hours.');
      return { ...out, at, until: len ? at + len * 60e3 : null };
    }
    case 'announcement': return str(v, 200);
  }
  throw new Fail('Unknown section.');
}
A.saveSettings = async (req, b) => {
  const adm = await who(req); need(adm, b.section === 'maintenance' ? 'owner' : 'admin');
  const cur = await settings(true), val = cleanSection(b.section, b.value, cur);
  let changes = [];
  if (b.section === 'games') {
    // payout factor: a new version per changed slot, effective for rounds opened from now on
    const pv = await payouts(), live = { ...cur, payouts: pv };
    changes = GAMES.map(g => ({ game: g.id, from: gameFor(live, g.id).payout, to: val[g.id]?.payout })).filter(c => c.to != null && c.to !== c.from);
    if (changes.length && !b.confirmPayout) throw new Fail('Confirm the payout factor change first.', 409, { code: 'confirm_payout', changes });
    // r37.14 guard: a slot that pays back 100% or more on average loses money. Setting it, or switching such a slot on, needs its own yes.
    const D = await DR(), over = GAMES.filter(g => val[g.id]).map(g => { const v = val[g.id], c = gameFor(live, g.id), pct = v.payout ?? c.payout; return { game: g.id, to: pct, ret: D.targetRtp(g.id, pct), why: pct !== c.payout ? 'payout' : v.enabled && !c.enabled ? 'on' : '' }; }).filter(x => x.why && x.ret >= 1);
    if (over.length && b.confirmOver !== true) throw new Fail('These slots would lose money: they pay back 100% or more. Confirm this separately.', 409, { code: 'confirm_over', changes: over });
    if (over.length) await audit(adm, 'payout_over_100', over.map(x => x.game).join(',').slice(0, 200), { list: over });
    if (changes.length) await update('cfg', 'payout', p => {
      p.games ||= {};
      for (const c of changes) { const rev = (p.games[c.game]?.rev || 0) + 1; p.games[c.game] = { pct: c.to, rev, at: now(), by: adm.username }; c.rev = rev; }
    }, { create: () => ({ games: {} }) });
  }
  const s = await saveSettings(x => { x[b.section] = val; });
  await audit(adm, 'settings_' + b.section, b.section, { value: val });
  for (const c of changes) await audit(adm, 'payout_change', c.game, { from: c.from, to: c.to, rev: c.rev });
  return { settings: eff(s), payouts: await payouts(), changes };
};
// Effect of a payout factor on a known combination of the slot (the worked example from its rules), at a stake.
A.payoutPreview = async (req, b) => {
  const adm = await who(req); need(adm, 'admin');
  const def = RULES[b.game]; if (!def) throw new Fail('Unknown slot.');
  const stake = STAKES.includes(Number(b.stake)) ? Number(b.stake) : 1;
  // a known combination that pays: the rules' worked example if it pays, else the first paying fixture
  const pays = f => { try { return replayRound(def, stake, f, kOf(def, def.choices ? (f.choice ?? 1) : undefined)).total > 0; } catch { return false; } };
  const fxs = def.fixtures || [], fx = fxs.find(f => f.example && pays(f)) || fxs.find(pays);
  if (!fx) throw new Fail('This slot has no known paying combination to preview.');
  const cur = await settings(true), live = { ...cur, payouts: await payouts() };
  const pcts = [...new Set([100, gameFor(live, b.game).payout, ...(Array.isArray(b.pcts) ? b.pcts : [b.pct])].map(Number).filter(x => x >= 50 && x <= 120))];
  const choice = def.choices ? (fx.choice ?? 1) : undefined;
  const rows = pcts.map(pct => { const r = replayRound(def, stake, fx, kOf(def, choice) * pct / 100); return { pct, total: r.total, wins: (r.steps || []).flatMap(x => x.wins || []).slice(0, 6).map(w => ({ kind: w.kind, count: w.count, entry: w.entry || w.sym, amount: w.amount })) }; });
  return { game: b.game, stake, name: fx.name || '', grid: fx.grid || fx.grids?.[0] || null, current: gameFor(live, b.game).payout, rev: live.payouts.games?.[b.game]?.rev || 0, rows };
};
A.resetSection = async (req, b) => {
  const adm = await who(req); need(adm, 'admin');
  const def = defaultSettings(); if (!(b.section in def)) throw new Fail('Unknown section.');
  if (b.section === 'games') return A.saveSettings(req, { section: 'games', value: def.games, confirmPayout: b.confirmPayout });   // payout back to 100% = a new version, with confirmation
  const s = await saveSettings(x => { x[b.section] = def[b.section]; });
  await audit(adm, 'settings_reset_' + b.section, b.section);
  return { settings: s };
};
// r36.73: which slots feed which jackpot ('vegas' | 'bell' | 'none'), chosen in Admin → Jackpots
A.setJpGames = async (req, b) => {
  const adm = await who(req); need(adm, 'admin');
  const map = b.map && typeof b.map === 'object' ? b.map : {}, changed = [];
  for (const [id, v] of Object.entries(map)) { if (!GAMES.some(g => g.id === id)) throw new Fail('Unknown game.'); if (!['vegas', 'bell', 'none'].includes(v)) throw new Fail('Unknown jackpot.'); }
  const cur = (await settings(true)).games;
  await saveSettings(x => { x.games = x.games || {}; for (const [id, v] of Object.entries(map)) { if ((cur[id]?.jackpot || 'vegas') !== v) changed.push(id + '→' + v); x.games[id] = { ...(x.games[id] || {}), jackpot: v }; } });
  if (changed.length) await audit(adm, 'jackpot_games', changed.length + ' games', { changed: changed.slice(0, 60) });
  return { settings: eff(await settings(true)) };
};
// r36.73: a jackpot meter (or all four) back to its starting value
A.resetPool = async (req, b) => {
  const adm = await who(req); need(adm, 'admin');
  const s = await settings(true), seed = s.jackpots[b.group]?.seed; if (!seed) throw new Fail('Unknown jackpot.');
  const tiers = b.tier ? [b.tier] : TIERS; if (!tiers.every(t => TIERS.includes(t))) throw new Fail('Unknown tier.');
  const before = {};
  await poolUpdate(p => { for (const t of tiers) { before[t] = p[b.group][t]; p[b.group][t] = seed[t]; } });
  await audit(adm, 'reset_pool', b.group + (b.tier ? '.' + b.tier : ''), { before, to: Object.fromEntries(tiers.map(t => [t, seed[t]])) });
  return { pools: await pools() };
};
A.setPool = async (req, b) => {
  const adm = await who(req); need(adm, 'admin');
  if (!TIERS.includes(b.tier)) throw new Fail('Unknown tier.');
  const value = round2(num(b.value, 0, 1e8, 'Value'));
  await poolUpdate(p => { if (!p[b.group]) throw new Fail('Unknown jackpot.'); p[b.group][b.tier] = value; });
  await audit(adm, 'set_pool', b.group + '.' + b.tier, { value });
  return { pools: await pools() };
};
// ---------- table games (Blackjack, roulette, poker): settings, live poker tables, rounds and chip movements ----------
A.tables = async req => {
  await who(req);
  const TB = await import('./_tables.js'), PK = await import('./_poker.js');
  return { settings: await TB.tableSettings(true), live: await PK.adminTables() };
};
// r37.15: casino games shown or hidden, one switch at a time (Games → Tables, live, instant)
A.casinoGames = async req => { await who(req); return (await import('./_casino.js')).switches(); };
A.casinoShow = async (req, b) => {
  const adm = await who(req); need(adm, 'admin'); const C = await import('./_casino.js'), key = str(b.key, 20);
  await C.setSwitch(key, b.on === true); await audit(adm, b.on === true ? 'casino_show' : 'casino_hide', key); return C.switches();
};
A.tablesSave = async (req, b) => {
  const adm = await who(req); need(adm, 'admin');
  const TB = await import('./_tables.js');
  const cur = await TB.tableSettings(true), val = TB.cleanTables(b.settings || {}, cur);
  await update('cfg', 'tables', d => { Object.keys(d).forEach(k => delete d[k]); Object.assign(d, val); }, { create: () => ({}) });
  TB.dropCache();
  await audit(adm, 'tables_settings', 'tables', { before: cur, after: val });
  return { settings: val };
};
// live multiplayer tables (roulette + blackjack): who is at each table, open/closed and the stake limits
// r36.75: remove a message from a live table's chat (it shows as "removed" to the players)
A.chatDelete = async (req, b) => {
  const adm = await who(req); need(adm, 'support');
  const MP = await import('./_mp.js'); const m = await MP.chatDelete(String(b.table || ''), String(b.id || ''));
  if (m) await audit(adm, 'chat_delete', m.u, { table: b.table, text: m.t });
  return { tables: await MP.adminLive() };
};
// r37.18: free a seat from the admin. The same road as a player who leaves: bets before the cards go back, a hand in play is finished,
// poker chips return to the account. Written to the audit log.
A.tableFree = async (req, b) => {
  const adm = await who(req); need(adm, 'admin');
  const table = String(b.table || '').replace(/[^a-z0-9]/gi, '').slice(0, 8), u = pid(b.username), pk = b.kind === 'poker';
  const MP = await import('./_mp.js'), PK = await import('./_poker.js');
  if (pk) { const t = (await PK.adminTables()).find(x => x.id === table), s = t?.seats.find(x => x?.u === u); if (!s) throw new Fail('This player is not at the table any more.', 404); await PK.leave(u, table, {}); await audit(adm, 'table_free', u, { table, game: 'poker', stack: s.stack / 100 }); }
  else { await MP.leaveTable(u, table, {}); await audit(adm, 'table_free', u, { table }); }
  return { tables: await MP.adminLive(), poker: await PK.adminTables() };
};
A.liveTables = async (req, b) => { await who(req); const MP = await import('./_mp.js'); return { tables: await MP.adminLive(), ...(b?.poker ? { poker: await (await import('./_poker.js')).adminTables() } : {}) }; };
// r36.68: slow rounds kept by the casino API (timings only), newest first
// r36.99: errors on the players' phones, and whether every slot pays what it should
const HL = () => import('./_health.js');
A.errors = async req => { await who(req); const h = await HL(); return { rows: await h.errList(), mail: h.mailOn() }; };
A.errorStatus = async (req, b) => { const adm = await who(req); need(adm, 'admin'); const h = await HL(), id = str(b.id, 16); await h.errStatus(id, b.status); await audit(adm, 'error_' + b.status, id); return { rows: await h.errList(), mail: h.mailOn() }; };
A.watch = async (req, b) => { const adm = await who(req); need(adm, 'admin'); const h = await HL(), w = await h.watch([1, 7, 30].includes(+b.days) ? +b.days : 7); return { ...w, raised: await h.watchAlerts(w) }; };
A.slowRounds = async req => { await who(req); return { rows: ((await getDoc('diag', 'slow'))?.data?.rows || []).slice(0, 80) }; };
A.liveSched = async (req, b) => {   // r37.24 the hours of one live table
  const adm = await who(req); need(adm, 'admin'); const MP = await import('./_mp.js'), id = str(b.id, 8), L = MP.cleanSched(id, b.list || []);
  await update('cfg', 'live', d => { d._sched ||= {}; if (L.length) d._sched[id] = L; else delete d._sched[id]; }, { create: () => ({}) }); MP.dropLive(); await audit(adm, 'live_table_hours', id, { list: L }); return { tables: await MP.adminLive() };
};
A.goal = async (req, b) => { const adm = await who(req); if (b.set) { need(adm, 'admin'); await audit(adm, 'month_goal', String(b.set.off ? 'off' : b.set.kind), { value: b.set.value }); } return (await import('./_extras.js')).goal(b.set, b.fresh); };
A.path = async (req, b) => { const adm = await who(req); need(adm, 'admin'); return (await import('./_extras2.js')).path(b.days); };   // r37.25 new players, step by step
A.searches = async (req, b) => { const adm = await who(req); if (b.del) need(adm, 'admin'); return { rows: await (await import('./_extras2.js')).searchList(b.del ? str(b.del, 40) : null) }; };
A.handover = async (req, b) => { const adm = await who(req), r = await (await import('./_extras3.js')).handover(adm, b); if (b.step === 'add') await audit(adm, 'handover', adm.username); return r; };   // r37.26
A.space = async (req, b) => { const adm = await who(req); need(adm, 'admin'); if (b.gb != null) { need(adm, 'owner'); await audit(adm, 'space_limit', 'space', { gb: Number(b.gb) }); } return (await import('./_extras3.js')).space(b.gb); };
A.campResult = async (req, b) => { const adm = await who(req); need(adm, 'admin'); return (await import('./_extras3.js')).campResult(str(b.id, 40)); };
A.ibanFree = async (req, b) => { const adm = await who(req); need(adm, 'admin'); const why = str(b.why, 200); if (why.length < 3) throw new Fail('Write how you checked that it is really the player.'); const r = await (await CASH()).ibanFree(pid(b.id)); await audit(adm, 'iban_free', pid(b.id), { why }); return r; };
A.news = async (req, b) => {   // r37.27 what the owner writes in What's new
  const adm = await who(req); need(adm, 'admin'); const N = await import('./_news.js'); if (!b.step) return N.admin();
  const r = b.step === 'save' ? await N.save(b, adm.username) : b.step === 'delete' ? await N.remove(str(b.id, 20)) : b.step === 'auto' ? await N.setAuto(b.on) : null; if (!r) throw new Fail('Unknown action.'); await audit(adm, 'news_' + b.step, r.id || str(b.id, 20) || 'auto', { live: !!b.live, on: !!b.on }); return r;
};
A.newsPic = async (req, b) => { const adm = await who(req); need(adm, 'admin'); return (await import('./_news.js')).picture(b.data, adm.username); };
A.likes = async req => { await who(req); return { rows: await (await import('./_extras.js')).likeCounts() }; };
A.ledger = async (req, b) => { const adm = await who(req); need(adm, 'admin'); const r = await (await import('./_extras.js')).ledger(b.month, canBank(adm)); await audit(adm, 'accountant_file', r.month, { deposits: r.dep.length, withdrawals: r.wd.length }); return r; };
A.backupDrill = async (req, b) => { const adm = await who(req); need(adm, 'admin'); const r = await (await SF()).drill(b.id); await audit(adm, 'backup_test', r.id, { ok: r.ok, problems: r.problems.length }); return r; };
A.liveSave = async (req, b) => {
  const adm = await who(req); need(adm, 'admin');
  const MP = await import('./_mp.js'), before = await MP.liveOverrides(), val = MP.cleanLive(b.tables || {});
  await update('cfg', 'live', d => { const h = d._hide, sc = d._sched; Object.keys(d).forEach(k => delete d[k]); Object.assign(d, val); if (h?.length) d._hide = h; if (sc) d._sched = sc; }, { create: () => ({}) });
  MP.dropLive();
  await audit(adm, 'live_tables_settings', 'live', { before, after: val });
  return { tables: await MP.adminLive() };
};
// rounds: one row per Blackjack / roulette round and per player per poker hand
A.tableRounds = async (req, b) => {
  await who(req);
  const rows = await call('events', { username: b.username ? pid(b.username) : null, kind: 'table', game: ['blackjack', 'roulette', 'poker', ...(await import('./_tables.js')).INSTANT_IDS].includes(b.game) ? b.game : null, before: b.before || null, limit: 200 });
  return { rows };
};
// operations: Demo refills, poker buy-ins and cash-outs, plus the settings changes made in the panel
A.tableOps = async (req, b) => {
  await who(req);
  const rows = await call('events', { username: b.username ? pid(b.username) : null, kinds: ['pk_in', 'pk_out', 'tdemo'], before: b.before || null, limit: 200 });
  return { rows };
};
A.audit = async (req, b) => { const adm = await who(req); need(adm, 'admin'); return { rows: await call('audit', { admin: b.admin || null, target: b.target || null, before: b.before || null, limit: 200 }) }; };

// ---------- deposits by transfer ----------
// support: read only · admin and owner: decide · owner: payment details and limits
const CASH = () => import('./_cashier.js');
const canBank = adm => RANK[adm.role] >= RANK.admin;   // full IBANs only for the roles that process payments
A.deposits = async (req, b) => { const adm = await who(req); const C = await CASH(); return C.adminList({ list: b.list, status: b.status, type: b.type, q: b.q, period: b.period, offset: b.offset }, canBank(adm)); };
A.depCount = async req => { await who(req); const C = await CASH(); const c = await C.adminCounts(); return { ...c, review: c.deposits + c.withdrawals + c.toPay }; };
A.deposit = async (req, b) => { const adm = await who(req); const C = await CASH(); return C.adminGet(b.id, canBank(adm), b.kind); };
A.playerDeposits = async (req, b) => {
  const adm = await who(req), C = await CASH();
  const [d, w] = await Promise.all([call('list', { col: 'dep', eq: { username: pid(b.id) }, sort: 'updated', limit: 50 }), call('list', { col: 'wd', eq: { username: pid(b.id) }, sort: 'updated', limit: 50 })]);
  const rows = [...d.rows.map(x => ({ ...x.data, kind: 'dep' })), ...w.rows.map(x => ({ ...x.data, kind: 'wd', dest: canBank(adm) ? x.data.dest : { ...x.data.dest, iban: C.maskIban(x.data.dest?.iban) } }))].sort((x, y) => y.updated - x.updated);
  return { rows };
};
A.wdDecide = async (req, b) => { const adm = await who(req); need(adm, 'admin'); const C = await CASH(); return C.adminWdDecide(adm, b); };
A.depDecide = async (req, b) => { const adm = await who(req); need(adm, 'admin'); const C = await CASH(); return C.adminDecide(adm, b); };
A.cashier = async req => { const adm = await who(req); need(adm, 'admin'); const C = await CASH(); const cfg = await C.cashierConfig(); return { config: cfg, methods: C.methodsOn(cfg), missing: { bank: C.missing(cfg, 'bank'), revolut: C.missing(cfg, 'revolut') }, preview: PREVIEW }; };
A.cashierSave = async (req, b) => { const adm = await who(req); need(adm, 'owner'); const C = await CASH(); const val = await C.saveConfig(b.config || {}); await audit(adm, 'cashier_settings', 'cashier', { value: { ...val, bank: { ...val.bank, iban: val.bank.iban ? '…' + val.bank.iban.slice(-4) : '' } } }); return A.cashier(req); };

// ---------- admins ----------
A.admins = async req => { const adm = await who(req); need(adm, 'owner'); const r = await call('list', { col: 'admin', sort: 'id', limit: 200 }); return { rows: r.rows.map(x => pubAdmin(x.data)) }; };
A.saveAdmin = async (req, b) => {
  const adm = await who(req); need(adm, 'owner');
  const id = pid(b.username), role = ['support', 'admin', 'owner'].includes(b.role) ? b.role : 'support';
  if (!/^[a-z0-9_]{3,20}$/.test(id)) throw new Fail('Username: 3–20 letters, numbers or underscores.');
  const d = await getDoc('admin', id);
  if (!d) {
    checkPw(b.password);
    const salt = randHex(16);
    await putDoc('admin', id, { username: id, role, salt, pass: await hashPw(b.password, salt), created: now(), disabled: false, mustChange: true, allow: role === 'owner' ? null : cleanAllow(b.allow) }, { create: true });
    await audit(adm, 'admin_create', id, { role, allow: role === 'owner' ? null : cleanAllow(b.allow) });
  } else {
    if (id === pid(adm.username) && (role !== 'owner' || b.disabled)) throw new Fail('You can\'t lower or disable your own account.');
    await update('admin', id, a => { a.role = role; a.disabled = !!b.disabled; if (role === 'owner') a.allow = null; else if (b.allow !== undefined) a.allow = cleanAllow(b.allow); if (b.code2Off && id !== pid(adm.username)) a.totp = null; });
    if (b.code2Off && id !== pid(adm.username)) { await endAllSessions('admin', id); await audit(adm, 'code2_reset', id); }
    if (b.password) { checkPw(b.password); const salt = randHex(16), pass = await hashPw(b.password, salt); await update('admin', id, a => { a.salt = salt; a.pass = pass; a.mustChange = true; }); }
    if (b.disabled) await endAllSessions('admin', id);
    await audit(adm, 'admin_update', id, { role, disabled: !!b.disabled, password: !!b.password, ...(b.allow !== undefined ? { allow: cleanAllow(b.allow) } : {}) });
  }
  return A.admins(req);
};

// ---------- support inbox, admin devices, notification centre, alerts ----------
const SUP = () => import('./_support.js');
const fullChat = c => ({ ...c, msgs: c.msgs, history: c.history });
A.inbox = async (req, b) => { await who(req); const S = await SUP(); return S.inbox({ filter: ['all', 'new', 'unread', 'open', 'resolved'].includes(b.filter) ? b.filter : 'all', q: str(b.q, 40) }); };
A.chatGet = async (req, b) => { await who(req); const S = await SUP(); return { chat: fullChat(await S.adminOpen(str(b.id, 80))) }; };
A.chatPic = async (req, b) => { await who(req); return (await import('./_extras2.js')).getPic(str(b.pic, 40), str(b.id, 80)); };   // r37.25
A.chatTake = async (req, b) => { const adm = await who(req); const S = await SUP(); const c = await S.adminTake(str(b.id, 80), adm); await audit(adm, 'support_take', c.id); return { chat: fullChat(c) }; };
A.chatReply = async (req, b) => { const adm = await who(req); const S = await SUP(); const c = await S.adminReply(str(b.id, 80), adm, b.text, b.cid); return { chat: fullChat(c) }; };
A.chatStatus = async (req, b) => { const adm = await who(req); const S = await SUP(); const c = await S.adminStatus(str(b.id, 80), adm, b.status); await audit(adm, 'support_' + c.status, c.id); return { chat: fullChat(c) }; };
A.notes = async (req, b) => { const adm = await who(req); const S = await SUP(); return { rows: (await S.notes({})).filter(n => mayPage(adm, n.url)) }; };
A.devKey = async req => { await who(req); const P = await import('./_push.js'); return { key: await P.publicKey() }; };
A.devGet = async (req, b) => { const adm = await who(req); const S = await SUP(); return S.deviceGet(adm, b.endpoint); };
A.devSave = async (req, b) => { const adm = await who(req); const S = await SUP(); const r = await S.deviceSave(adm, b.sub, b.prefs); await audit(adm, 'device_link', r.id); return r; };
A.devTest = async (req, b) => { const adm = await who(req); const S = await SUP(); return S.deviceTest(adm, b.endpoint); };
A.devDrop = async (req, b) => { await who(req); const S = await SUP(); await S.deviceDrop(b.endpoint); return { ok: true }; };
A.alerts = async req => { await who(req); const S = await SUP(); return { rows: await S.alerts() }; };
A.alert = async (req, b) => { await who(req); const S = await SUP(); return { alert: await S.alertGet(str(b.id, 40)) }; };
A.alertStatus = async (req, b) => { const adm = await who(req); const S = await SUP(); const a = await S.alertStatus(str(b.id, 40), adm, b.status); await audit(adm, 'alert_' + b.status, a.id); return { alert: a }; };
// Demonstration only: no real suspicion source exists yet, so these create events clearly marked TEST.
A.testEvent = async (req, b) => {
  const adm = await who(req); need(adm, 'admin'); const S = await SUP();
  if (b.kind === 'alert') { const a = await S.raiseAlert({ source: 'TEST', reason: 'TEST · Multiple logins from different locations (simulated)', severity: 'high', account: str(b.account, 40) || null, test: true }); await audit(adm, 'test_alert', a.id); return { alert: a }; }
  const n = await S.adminNotify('admin', { title: 'TEST · Admin notice', body: 'TEST notice created from the admin panel', url: '#/notifications', test: true }); await audit(adm, 'test_notice', n.id); return { note: n };
};

export default async function handler(req, res) {
  cors(req, res, req.headers.origin && okOrigin(req.headers.origin) ? [req.headers.origin] : ORIGINS);
  if (req.method === 'OPTIONS') return send(res, 204, {});
  if (req.headers.origin && !okOrigin(req.headers.origin)) return send(res, 403, { error: 'Forbidden origin.' });
  try {
    const b = await body(req);
    const fn = A[b.a];
    if (!Object.hasOwn(A, b.a) || req.method !== 'POST') throw new Fail('Unknown action.', 404);
    GU.throttle(req, 'admin', 20, 80);
    const adm = b.a === 'login' || b.a === 'logout' || b.a === 'me' || b.a === 'password' ? null : await who(req);
    if (adm?.mustChange) throw new Fail('Change your password first.', 428);
    if (adm && !may(adm, b.a, b)) throw new Fail('You do not have the right for this. Ask the owner.', 403, { code: 'right' });   // r37.26
    send(res, 200, await fn(req, b));
  } catch (e) {
    if (!(e instanceof Fail)) console.error(e);
    send(res, e.status || 500, { error: e instanceof Fail ? e.message : 'Something went wrong. Please try again.', code: e instanceof Fail ? e.code : undefined, p: e instanceof Fail ? e.p : undefined, changes: e instanceof Fail ? e.changes : undefined });
  }
}
