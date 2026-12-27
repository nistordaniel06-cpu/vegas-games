// r36.99: errors from the players' phones, the watch over what every slot pays, and the password reset by email.
// Everything is kept in the existing document store (collections 'diag', 'sess', 'cfg', 'album'); no database change.
import crypto from 'node:crypto';
import { Fail, call, getDoc, putDoc, update, delDoc, now, hashPw, randHex, checkPw, note, endAllSessions, devLabel, settings, payouts, gameFor, afterAnswer, round2 } from './_core.js';
import { ipOf, deviceOf, take, gid } from './_guard.js';
import { targetRtp } from './_dayreport.js';
import { roDay } from './_period.js';
import { SPREAD } from './_spread.js';
const sha = s => crypto.createHash('sha256').update(String(s)).digest('hex'), H = 36e5;

// ---------- 1. errors on the players' phones ----------
/** no addresses, codes, tokens, long numbers or quoted content ever reach the store */
export const clean = (s, n = 200) => String(s ?? '').replace(/[^\s@"'<>]+@[^\s@"'<>]+/g, '<email>').replace(/(["'`])(?:(?!\1).){25,}\1/g, '<text>').replace(/\bBearer\s+\S+/gi, '<token>').replace(/\b[A-Za-z0-9_-]{24,}\b/g, '<code>').replace(/\d{5,}/g, '<n>').replace(/[?#][^\s:)]*/g, '').replace(/[\u0000-\u001f<>]/g, m => m === '<' || m === '>' ? m : ' ').slice(0, n);
export async function errReport(req, b, user) {
  const msg = clean(b.msg), at = clean(b.at, 120); if (msg.trim().length < 3) return { ok: true };
  const sig = sha(msg.replace(/<?\d+>?/g, '#') + '|' + at.replace(/:\d+(:\d+)?/g, '')).slice(0, 16), t = now(), who = sha('who:' + (user || deviceOf(b) || ipOf(req))).slice(0, 10); let ring = null;
  await update('diag', 'errs', d => {
    const x = d.rows[sig] ||= { id: sig, msg, at, first: t, n: 0, who: [], hour: [], games: {}, phones: {}, days: {}, kind: 'error', status: 'new' };
    x.n++; x.last = t; x.build = clean(b.build, 30); x.page = clean(b.page, 40); x.who = [who, ...x.who.filter(w => w !== who)].slice(0, 200);
    const add = (o, k) => { if (k && (o[k] || Object.keys(o).length < 12)) o[k] = (o[k] || 0) + 1; };
    add(x.games, String(b.game || '').replace(/[^\w-]/g, '').slice(0, 40)); add(x.phones, [clean(b.phone, 40).trim(), devLabel(req)].filter(Boolean).join(' · ').slice(0, 80));
    x.kind = ['error', 'file', 'freeze'].includes(b.kind) ? b.kind : 'error'; const st = clean(b.steps, 160).trim(); if (st) x.steps = st;   // r37.25: what kind, and the last pages before it
    const dk = roDay(t); (x.days ||= {})[dk] = (x.days[dk] || 0) + 1; for (const k of Object.keys(x.days).sort().slice(0, -14)) delete x.days[k];
    if (x.status === 'done') { x.status = 'back'; }                                    // it was marked solved and came again
    x.hour = [...x.hour.filter(h => t - h.t < H && h.w !== who), { w: who, t }].slice(-30);
    ring = x.hour.length >= 3 && !(t - (x.rang || 0) < 24 * H) ? { msg: x.msg, n: x.hour.length } : null; if (ring) x.rang = t;
    const ids = Object.keys(d.rows); if (ids.length > 120) for (const k of ids.sort((p, q) => d.rows[p].last - d.rows[q].last).slice(0, ids.length - 120)) delete d.rows[k];
  }, { create: () => ({ rows: {} }) });
  if (ring) await (await import('./_support.js')).raiseAlert({ source: 'App errors', reason: `The same error on ${ring.n} players' phones within one hour: ${ring.msg}`, severity: 'medium' }).catch(() => {});
  return { ok: true };
}
export async function errList() { const d = await getDoc('diag', 'errs'); return Object.values(d?.data?.rows || {}).map(({ who, hour, ...x }) => ({ ...x, players: who.length })).sort((a, b) => b.last - a.last); }
export async function errStatus(id, status) { if (!['done', 'new'].includes(status)) throw new Fail('Unknown status.'); const r = await update('diag', 'errs', d => { if (!d.rows[id]) throw new Fail('This error is no longer in the list.', 404); d.rows[id].status = status; if (status === 'done') d.rows[id].hour = []; }); if (r.missing) throw new Fail('This error is no longer in the list.', 404); }

// ---------- 2. does every slot pay what it should? ----------
const CLASS_SD = { low: 3, med: 6, high: 12 }, r4 = v => Math.round(v * 1e4) / 1e4; export const MIN_ROUNDS = 300;
const spreadOf = (id, m, vol) => { const S = SPREAD[id]; return (S && (m.bought ? S['buy:' + (m.feature || 'free')] || S.buy : m.way ? S['way:' + m.way] : null)) || S?.base || CLASS_SD[vol] || 6; };
/** rows of the round log → one line per slot. Each round counts with its own stake, its own payout setting and the spread of the way it was played */
export function watchRows(ev, info) {
  const G = {}, open = new Map();
  for (const e of [...ev].reverse()) {                                                       // oldest first
    const m = e.meta || {}, g = e.game && info(e.game); if (!g || m.free) continue; const stake = Number(e.stake) || 0, win = Number(e.win) || 0;
    if (m.settles) { const o = open.get(m.settles); if (o) { o.x.win += win; o.x.top = Math.max(o.x.top, win); open.delete(m.settles); } continue; }   // the open bonus of an earlier round
    if (!(stake > 0)) continue;
    const x = G[e.game] ||= { game: e.game, title: g.title, rounds: 0, stake: 0, win: 0, want: 0, var: 0, top: 0 }, k = (Number(m.pf) || g.payout || 100) / 100, sd = spreadOf(e.game, m, g.vol) * k;
    x.rounds++; x.stake += stake; x.win += win; x.want += stake * targetRtp(e.game, 100) * k; x.var += (stake * sd) ** 2; x.top = Math.max(x.top, win); if (m.pending && m.nonce) open.set(m.nonce, { x });
  }
  const st = (z, n) => n < MIN_ROUNDS ? 'few' : Math.abs(z) <= 3 ? 'ok' : Math.abs(z) <= 4 ? 'edge' : 'bad';
  return Object.values(G).map(x => { const se = Math.sqrt(x.var) || 1, z = (x.win - x.want) / se; let status = st(z, x.rounds); const lucky = z > 3 && (x.win - x.top - x.want) / se <= 3; if (status === 'bad' && lucky) status = 'edge';   // one single very large win explains it
    return { game: x.game, title: x.title, rounds: x.rounds, stake: round2(x.stake), win: round2(x.win), paid: r4(x.win / x.stake), want: r4(x.want / x.stake), margin: r4(3 * se / x.stake), z: Math.round(z * 10) / 10, status, ...(lucky ? { lucky: round2(x.top) } : {}) }; })
    .sort((a, b) => ['bad', 'edge', 'ok', 'few'].indexOf(a.status) - ['bad', 'edge', 'ok', 'few'].indexOf(b.status) || b.rounds - a.rounds);
}
export async function watch(days = 7, pages = 20) {
  const from = now() - days * 864e5, ev = []; let before = null, whole = false;
  for (let i = 0; i < pages && !whole; i++) { const p = await call('events', { kinds: ['spin'], limit: 1000, ...(before ? { before } : {}) }); for (const e of p) { if (Date.parse(e.at) < from) { whole = true; break; } ev.push(e); } if (p.length < 1000) whole = true; else before = Number(p[p.length - 1].id); }
  const [s, pay] = await Promise.all([settings(), payouts()]), cache = {}, info = id => cache[id] ??= (() => { const g = gameFor({ ...s, payouts: pay }, id); return g ? { title: g.title, vol: g.vol, payout: g.payout } : false; })();
  return { days, rows: watchRows(ev, info), rounds: ev.length, since: whole ? null : ev[ev.length - 1]?.at || null, minRounds: MIN_ROUNDS };
}
/** a red slot raises one alert a day; nothing about the slot itself is ever changed */
export async function watchAlerts(w) {
  const day = new Date(now()).toISOString().slice(0, 10), p = v => (v * 100).toFixed(1) + '%'; let raised = 0;
  for (const g of w.rows.filter(x => x.status === 'bad')) { try { await putDoc('cfg', `watch-${day}-${g.game}`, { at: now() }, { create: true }); } catch (e) { if (e?.name === 'Conflict') continue; throw e; }
    await (await import('./_support.js')).raiseAlert({ source: 'Game watch', reason: `${g.title} paid ${p(g.paid)} over ${g.rounds} rounds; expected ${p(g.want)} ± ${p(g.margin)}.`, severity: 'high' }); raised++; }
  return raised;
}
/** called by the scheduler that already runs every 15 minutes; does its work every 6 hours */
export async function watchTick() { const r = await update('cfg', 'watchrun', d => { if (now() - d.at < 6 * H) return { abort: true }; d.at = now(); }, { create: () => ({ at: 0 }) }); if (r.abort) return null; return watchAlerts(await watch(7)); }

// ---------- 3. password reset by email (off until the owner sets VGD_MAIL_KEY and VGD_MAIL_FROM) ----------
const TESTBOX = process.env.VGD_MAIL_TEST || '', SITE = (process.env.VGD_SITE_URL || 'https://vegasgames.vercel.app').replace(/\/$/, '');
export const mailOn = () => !!TESTBOX || !!(process.env.VGD_MAIL_KEY && process.env.VGD_MAIL_FROM);
export const RESET_MIN = 30;
async function sendMail(to, subject, text, html) {
  if (TESTBOX) { (await import('node:fs')).appendFileSync(TESTBOX, JSON.stringify({ to, subject, text }) + '\n'); return; }
  const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + process.env.VGD_MAIL_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: process.env.VGD_MAIL_FROM, to: [to], subject, text, html }), signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error('mail ' + r.status);
}
/** the same answer whether the address is known or not; the work goes on after the answer, so its time tells nothing either */
export async function forgot(req, b) {
  if (!mailOn()) throw new Fail('Contact support to reset your password.');
  const email = String(b.email || '').trim().toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) throw new Fail('Enter a valid email address.');
  const [ip, em] = await Promise.all([take(gid('forgot|' + ipOf(req)), 8), take(gid('forgot-mail|' + email), 3)]); if (ip.wait != null) throw new Fail('Too many requests. Try again in 15 minutes.', 429, { code: 'slow' });
  if (em.wait == null) await afterAnswer((async () => {
    const row = (await call('list', { col: 'player', q: email, limit: 20 })).rows.find(r => String(r.data.email).toLowerCase() === email && !['blocked', 'closed'].includes(r.data.status)); if (!row) return;
    const token = randHex(32), id = 'reset:' + sha(token); let old = null;
    await putDoc('sess', id, { kind: 'reset', u: row.id, exp: now() + RESET_MIN * 6e4, used: 0 }, { create: true });
    await update('player', row.id, a => { old = a.resetId; a.resetId = id; }); if (old) await delDoc('sess', old).catch(() => {});       // only the newest link works
    const link = `${SITE}/#/reset?t=${token}`, name = String(row.data.display || row.id).replace(/[<>&"]/g, '');
    await sendMail(row.data.email, 'Reset your Vegas Games password', `Hello ${name},\n\nUse this link to choose a new password. It works once, for ${RESET_MIN} minutes:\n${link}\n\nIf you did not ask for it, ignore this email. Your password stays as it is.\n\nVegas Games`,
      `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px;color:#222"><h2 style="margin:0 0 12px">Reset your password</h2><p>Hello ${name},</p><p>Tap the button to choose a new password. It works once, for ${RESET_MIN} minutes.</p><p style="margin:24px 0"><a href="${link}" style="background:#a30f1b;color:#fff;padding:14px 22px;border-radius:8px;text-decoration:none;font-weight:bold">Choose a new password</a></p><p style="color:#666;font-size:13px">If you did not ask for it, ignore this email. Your password stays as it is.</p></div>`);
  })().catch(e => console.error('reset-mail', e.message)));
  return { ok: true };
}
const dead = () => new Fail('This link is no longer valid. Ask for a new one.', 400, { code: 'reset' });
export async function resetPw(b) {
  const tk = String(b.token || ''); if (!/^[a-f0-9]{64}$/.test(tk)) throw dead(); checkPw(b.password, 'New password');
  const id = 'reset:' + sha(tk), d = await getDoc('sess', id); if (!d || d.data.kind !== 'reset' || d.data.used || d.data.exp < now()) throw dead();
  const p = await getDoc('player', d.data.u); if (!p || p.data.resetId !== id || ['blocked', 'closed'].includes(p.data.status)) throw dead();
  const pass = await hashPw(String(b.password), p.data.salt), r = await update('sess', id, x => { if (x.used || x.exp < now()) return { abort: true }; x.used = now(); }); if (r.abort || r.missing) throw dead();   // two taps: only one wins
  await update('player', d.data.u, a => { a.pass = pass; a.resetId = null; a.pk = []; note(a, 'Your password was changed with a link sent to your email. If this was not you, contact support now.'); });
  await endAllSessions('player', d.data.u); await delDoc('sess', id).catch(() => {});
  await afterAnswer(import('./_push.js').then(P => P.notifyUser(d.data.u, { title: 'Password changed', body: 'Your Vegas Games password was changed. If this was not you, contact support.', url: '/#/notifications', tag: 'security' })).catch(() => {}));
  return { ok: true };
}

// ---------- 4. a player's best rounds ----------
/** keeps the 20 best paid rounds by win ÷ price; only the rounds added since the last visit are read */
export async function album(u, title) {
  // r37.20: tables and instant games too, and the 20 biggest amounts next to the 20 best multiples (an album from before is read again once)
  const had = (await getDoc('album', u))?.data, old = had?.v === 2 ? had : { last: 0, lastT: 0, rows: had?.rows || [] }, found = [], settled = new Map(); let before = null, last = old.last, done = false;
  for (let i = 0; i < 6 && !done; i++) {
    const p = await call('events', { username: u, kind: 'spin', limit: 1000, ...(before ? { before } : {}) });
    for (const e of p) { const id = Number(e.id), m = e.meta || {}; if (id <= old.last) { done = true; break; } last = Math.max(last, id); if (m.settles) { settled.set(m.settles, { win: Number(e.win) || 0, id }); continue; } const s = Number(e.stake) || 0, z = m.nonce && settled.get(m.nonce), w = (Number(e.win) || 0) + (z?.win || 0); if (s > 0 && w > s && !m.free) found.push({ id, at: e.at, game: e.game, stake: round2(s), win: round2(w), x: Math.round(w / s * 100) / 100, ...(z ? { more: z.id } : {}), ...(m.pending && !z ? { open: true } : {}) }); }
    if (p.length < 1000) done = true; else before = Number(p[p.length - 1].id);
  }
  let lastT = old.lastT || 0; before = null; done = false;
  for (let i = 0; i < 6 && !done; i++) {
    const p = await call('events', { username: u, kind: 'table', limit: 1000, ...(before ? { before } : {}) });
    for (const e of p) { const id = Number(e.id); if (id <= (old.lastT || 0)) { done = true; break; } lastT = Math.max(lastT, id); const s = Number(e.stake) || 0, w = Number(e.win) || 0; if (s > 0 && w > s) found.push({ id, at: e.at, game: e.game, stake: round2(s), win: round2(w), x: Math.round(w / s * 100) / 100, tb: true }); }
    if (p.length < 1000) done = true; else before = Number(p[p.length - 1].id);
  }
  const all = [...found.filter(r => !r.open), ...old.rows].filter((r, i, a) => a.findIndex(q => q.id === r.id) === i), byX = [...all].sort((a, b) => b.x - a.x || b.id - a.id).slice(0, 20), byW = [...all].sort((a, b) => b.win - a.win || b.id - a.id).slice(0, 20), rows = [...new Set([...byX, ...byW])];
  if (had?.v !== 2 || last > old.last || lastT > (old.lastT || 0)) await putDoc('album', u, { v: 2, last, lastT, rows }).catch(() => {});
  const out = l => l.map(r => ({ ...r, title: r.tb ? null : title(r.game) })); return { rows: out(byX), big: out(byW) };
}
/** the stored screens of one of the player's own rounds, for the replay; it pays nothing */
export async function albumRound(u, id) {
  const one = async n => { const [e] = await call('events', { username: u, kind: 'spin', before: n + 1, limit: 1 }); return e && Number(e.id) === n ? e : null; };
  const row = ((await getDoc('album', u))?.data?.rows || []).find(r => r.id === Number(id) && !r.tb); if (!row) throw new Fail('This round is not in your album.', 404);
  const [a, b] = await Promise.all([one(row.id), row.more ? one(row.more) : null]); if (!a) throw new Fail('This round is no longer stored.', 404);
  return { row, event: { id: a.id, at: a.at, game: a.game, stake: row.stake, win: row.win, meta: { ...a.meta, pending: undefined, steps: [...(a.meta?.steps || []), ...(b?.meta?.steps || [])] } } };
}
