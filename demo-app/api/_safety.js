// r37.03 Safety: age, sign-in code for players, backups, identity checks and linked accounts.
// Nothing here is shown to players or staff in the clear that does not have to be: devices and connections are kept only
// as keyed hashes, identity pictures and backups are encrypted, and every look at a picture goes to the audit log.
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { Fail, getDoc, putDoc, update, delDoc, call, now, note, randHex, round2, DAY, listSessions, endSession, publicAccount, devLabel } from './_core.js';
import * as GU from './_guard.js';

const PEPPER = process.env.VGD_SECRET || 'local-tests';
const sha = b => crypto.createHash('sha256').update(b).digest('hex');

// ---------- 1. age ----------
/** whole years on the calendar, or null for a date that does not exist */
export function ageOf(dob, at = now()) {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(String(dob || '')); if (!m) return null;
  const [y, mo, d] = m.slice(1).map(Number), t = new Date(Date.UTC(y, mo - 1, d)); if (t.getUTCFullYear() !== y || t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d) return null;
  // the day in Romania, so a birthday starts at local midnight
  const [Y, M, D] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Bucharest', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(at)).split('-').map(Number);
  return Y - y - (M < mo || (M === mo && D < d) ? 1 : 0);
}
export function checkDob(dob) {
  const a = ageOf(dob); if (a == null || a < 0 || a > 120) throw new Fail('Enter your date of birth.', 400, { code: 'dob' });
  if (a < 18) throw new Fail('You must be 18 or older.', 403, { code: 'under18' });
  return String(dob);
}

// ---------- 4. code from the phone, for players (the same codes as in the admin panel) ----------
const ID = u => 'player2|' + u;
async function myPass(req, u, a, pw) { if (!(await GU.guarded(req, 'playerpw', u, () => GU.checkPass(a, pw)))) throw new Fail('Your current password is not correct.', 400, { code: 'pw' }); }
const badCode = () => new Fail('Wrong code. Use the newest one from your phone.', 400, { code: 'bad2' });
export async function code2(req, ses, b) {
  const u = ses.u, d = await getDoc('player', u), a = d.data;
  if (b.step === 'start') {
    await myPass(req, u, a, b.password); if (a.totp?.on) throw new Fail('The phone code is already on.');
    const secret = GU.newSecret(); await update('player', u, x => { x.totp = { on: false, sec: GU.seal(secret), at: now() }; });
    return { secret, uri: `otpauth://totp/${encodeURIComponent('Vegas Games:' + a.username)}?secret=${secret}&issuer=${encodeURIComponent('Vegas Games')}&digits=6&period=30` };
  }
  if (b.step === 'on') {
    const codes = GU.newCodes(), ok = await GU.guarded(req, ID(u), u, async () => !(await update('player', u, x => {
      if (!x.totp || x.totp.on || now() - x.totp.at > 30 * 60e3) return { abort: true };
      const s = GU.totpStep(GU.open(x.totp.sec), b.code); if (!s) return { abort: true };
      x.totp = { on: true, sec: x.totp.sec, at: now(), last: s, codes: codes.map(GU.codeHash) }; note(x, 'The phone code is on. It is asked at sign-in and for withdrawals.');
    })).abort);
    if (!ok) throw badCode();
    for (const s of await listSessions('player', u)) if (s.id !== ses.id) await endSession(s.id);   // other devices sign in again, with the code
    return { codes, account: publicAccount((await getDoc('player', u)).data) };
  }
  if (b.step === 'off') {
    await myPass(req, u, a, b.password); await useCode2(req, u, b.code, x => { x.totp = null; note(x, 'The phone code was switched off.'); });
    return { account: publicAccount((await getDoc('player', u)).data) };
  }
  throw new Fail('Unknown step.');
}
/** uses up one code; every wrong one counts towards the pause after 5 tries */
export async function useCode2(req, u, code, then) {
  const ok = await GU.guarded(req, ID(u), u, async () => { const r = await update('player', u, x => { if (!GU.useCode(x, code)) return { abort: true }; then?.(x); }); return !r.abort && !r.missing; });
  if (!ok) throw badCode();
}

// ---------- 7. linked accounts ----------
export function seeNet(a, req) {
  const h = GU.ipOf(req), L = a.nets ||= [], x = L.find(n => n.h === h); if (x) x.last = now(); else L.unshift({ h, first: now(), last: now() });
  a.nets = L.filter(n => now() - n.last < 90 * DAY).sort((p, q) => q.last - p.last).slice(0, 8);
}
const allOf = async (col, max = 20000) => { const out = []; for (let off = 0; off < max; off += 500) { const p = await call('list', { col, q: '', sort: 'id', limit: 500, offset: off }); out.push(...p.rows); if (p.rows.length < 500) break; } return out; };
export const linkKey = ids => sha([...ids].sort().join('|')).slice(0, 24);
export async function links() {
  const rows = (await allOf('player')).map(r => ({ id: r.id, ...r.data })), G = new Map(), put = (kind, h, id) => { if (!h) return; const k = kind + ':' + h; if (!G.has(k)) G.set(k, new Set()); G.get(k).add(id); };
  for (const a of rows) { (a.devs || []).forEach(d => put('device', d.h, a.id)); (a.nets || []).forEach(n => put('net', n.h, a.id)); if (a.payout?.iban) put('payout', sha(a.payout.iban), a.id); }
  // one card per set of people, with every reason they share
  const sets = new Map(); for (const [k, ids] of G) { if (ids.size < 2) continue; const list = [...ids].sort(), key = linkKey(list), s = sets.get(key) || { key, ids: list, why: new Set() }; s.why.add(k.split(':')[0]); sets.set(key, s); }
  const seen = (await getDoc('cfg', 'linkok'))?.data || {}, by = Object.fromEntries(rows.map(a => [a.id, a]));
  const score = s => (s.why.has('payout') ? 4 : 0) + (s.why.has('device') ? 2 : 0) + (s.why.has('net') ? 1 : 0);
  const groups = [...sets.values()].filter(s => !(s.why.size === 1 && s.why.has('net') && s.ids.length > 8)).sort((x, y) => score(y) - score(x)).slice(0, 200)
    .map(s => ({ key: s.key, why: ['payout', 'device', 'net'].filter(w => s.why.has(w)), ok: seen[s.key] || null, players: s.ids.map(id => ({ id, name: by[id].display || id, status: by[id].status || 'active', created: by[id].created || 0, last: by[id].lastSeen || 0, total: round2((by[id].cash || 0) + (by[id].bonus || 0)), invited: s.ids.includes(by[id].refBy) ? by[id].refBy : null })) }));
  // money in and out again with hardly any play in between
  const wds = (await allOf('wd', 2000)).map(r => r.data).filter(w => now() - w.created < 30 * DAY && !['rejected'].includes(w.status)), quick = [];
  for (const w of wds) {
    const a = by[w.username]; if (!a) continue; const deps = (await Promise.all((a.deps || []).slice(0, 5).map(id => getDoc('dep', id)))).map(x => x?.data).filter(x => x?.status === 'approved' && x.wag0 != null && x.created < w.created); const last = deps.sort((x, y) => y.created - x.created)[0]; if (!last || w.wag == null) continue;
    const played = round2(w.wag - last.wag0); if (played < last.cents / 100) quick.push({ id: w.id, player: a.id, name: a.display || a.id, dep: last.cents / 100, wd: w.cents / 100, played: Math.max(0, played), at: w.created, status: w.status });
  }
  return { groups, quick: quick.sort((x, y) => y.at - x.at).slice(0, 100), players: rows.length };
}
export async function linkOk(adm, key, on, why) {
  if (!/^[a-f0-9]{24}$/.test(String(key || ''))) throw new Fail('Unknown group.');
  await update('cfg', 'linkok', d => { if (on) d[key] = { by: adm.username, at: now(), why: String(why || '').trim().slice(0, 200) }; else delete d[key]; }, { create: () => ({}) }); return { ok: true };
}

// ---------- 6. identity check (off until the owner turns it on) ----------
export const KYC_DEF = { on: false, overCents: 50000, keepDays: 30 };
export const kycConf = async () => ({ ...KYC_DEF, ...((await getDoc('cfg', 'kyc'))?.data || {}) });
export async function kycSave(v) {
  const n = { on: !!v.on, overCents: Math.round(Number(v.over) * 100), keepDays: Math.round(Number(v.keepDays)) };
  if (!(n.overCents >= 0 && n.overCents <= 1e8)) throw new Fail('Enter an amount between €0 and €1,000,000.'); if (!(n.keepDays >= 1 && n.keepDays <= 1825)) throw new Fail('Keep pictures between 1 and 1,825 days.');
  await putDoc('cfg', 'kyc', n); return n;
}
const KEY = crypto.createHash('sha256').update('kyc:' + PEPPER).digest();
const sealB = (buf, key = KEY) => { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key, iv), e = Buffer.concat([c.update(buf), c.final()]); return Buffer.concat([iv, c.getAuthTag(), e]).toString('base64'); };
const openB = (s, key = KEY) => { const b = Buffer.from(s, 'base64'), d = crypto.createDecipheriv('aes-256-gcm', key, b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28)); return Buffer.concat([d.update(b.subarray(28)), d.final()]); };
const MAX_IMG = 900e3;
export const kycPublic = a => a.kyc ? { st: a.kyc.st, at: a.kyc.at, why: a.kyc.st === 'no' ? a.kyc.why || '' : '' } : null;
export async function kycPlayer(ses, b) {
  const cfg = await kycConf(), d = await getDoc('player', ses.u), a = d.data, info = x => ({ on: cfg.on, over: cfg.overCents / 100, keepDays: cfg.keepDays, kyc: kycPublic(x) });
  if (b.step !== 'send') return info(a);
  if (!cfg.on) throw new Fail('Verification is not needed right now. Please do not send documents.', 409, { code: 'kycoff' });
  if (['sent', 'ok'].includes(a.kyc?.st)) throw new Fail(a.kyc.st === 'ok' ? 'Your account is already verified.' : 'Your document is being checked.', 409);
  const day = new Date(now()).toISOString().slice(0, 10); if (a.kyc?.day === day && a.kyc.tries >= 3) throw new Fail('You sent 3 documents today. Please try again tomorrow or contact support.', 429);
  const imgs = [b.front, b.back].filter(Boolean).map(x => { const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(x)); const buf = m && Buffer.from(m[1], 'base64'); if (!buf || buf.length > MAX_IMG || buf.length < 2000 || buf[0] !== 0xff || buf[1] !== 0xd8) throw new Fail('Choose a clear photo of the document.', 400, { code: 'img' }); return buf; });
  if (!b.front || !imgs.length) throw new Fail('Choose a clear photo of the document.', 400, { code: 'img' });
  const ids = []; for (const buf of imgs) { const id = 'K-' + randHex(12); await putDoc('kyc', id, { u: ses.u, at: now(), img: sealB(buf), del: now() + (cfg.keepDays + 30) * DAY }, { create: true }); ids.push(id); }
  let clash = false; const r = await update('player', ses.u, x => { clash = ['sent', 'ok'].includes(x.kyc?.st); if (clash) return { abort: true }; x.kyc = { st: 'sent', at: now(), ids, day, tries: (x.kyc?.day === day ? x.kyc.tries : 0) + 1 }; });
  if (clash) { for (const id of ids) await delDoc('kyc', id); throw new Fail('Your document is being checked.', 409); }
  import('./_support.js').then(S => S.adminNotify('admin', { title: 'Document to check', body: `${ses.u} sent an identity document`, url: '#/safety', ref: 'kyc-' + ses.u })).catch(() => {});
  return info(r.data);
}
/** throws when this withdrawal (with the others of the last 30 days) passes the sum and the account is not verified */
export async function kycGate(a, cents) {
  const cfg = await kycConf(); if (!cfg.on || a.kyc?.st === 'ok') return;
  const old = (await Promise.all((a.wds || []).map(id => getDoc('wd', id)))).map(x => x?.data).filter(w => w && w.status !== 'rejected' && now() - w.created < 30 * DAY).reduce((t, w) => t + w.cents, 0);
  if (old + cents > cfg.overCents) throw new Fail('Please verify your account first. Withdrawals above the limit need it.', 403, { code: 'kyc', p: { overCents: cfg.overCents } });
}
export async function kycList() { return (await allOf('player')).filter(r => r.data.kyc).map(r => ({ id: r.id, name: r.data.display || r.id, dob: r.data.dob || '', holder: r.data.payout?.holder || '', st: r.data.kyc.st, at: r.data.kyc.at, by: r.data.kyc.by || '', why: r.data.kyc.why || '', ids: r.data.kyc.ids || [] })).sort((x, y) => (y.st === 'sent') - (x.st === 'sent') || y.at - x.at); }
export async function kycImage(id) { const d = /^K-[a-f0-9]{24}$/.test(String(id)) && await getDoc('kyc', id); if (!d) throw new Fail('This picture was deleted.', 404); return { u: d.data.u, img: 'data:image/jpeg;base64,' + openB(d.data.img).toString('base64') }; }
export async function kycDecide(adm, b) {
  const ok = b.ok === true, why = String(b.why || '').trim().slice(0, 300), cfg = await kycConf(); if (!ok && why.length < 3) throw new Fail('Write why it is refused; the player sees it.');
  const u = String(b.id || ''), r = await update('player', u, x => { if (x.kyc?.st !== 'sent') return { abort: true }; x.kyc = { ...x.kyc, st: ok ? 'ok' : 'no', by: adm.username, dec: now(), why }; note(x, ok ? 'Your account is verified.' : `Your document was not accepted: ${why}`); });
  if (r.abort || r.missing) throw new Fail('This document was already decided.', 409);
  for (const id of r.data.kyc.ids || []) await update('kyc', id, x => { x.del = now() + cfg.keepDays * DAY; }).catch(() => {});
  return { ok: true };
}
/** pictures past their date are deleted for good */
export async function kycClean() { let n = 0; for (const r of await allOf('kyc', 5000)) if (r.data.del < now()) { await delDoc('kyc', r.id); if (r.data.u) await update('player', r.data.u, x => { if (!x.kyc?.ids?.includes(r.id)) return { abort: true }; x.kyc.ids = x.kyc.ids.filter(i => i !== r.id); if (x.kyc.st === 'sent' && !x.kyc.ids.length) x.kyc = null; }).catch(() => {}); n++; } return n; }

// ---------- 3. backups ----------
// Once a day: every account, balance, payment, setting and table is read, packed, encrypted and stored in parts. The copy is
// read back at once and its money is counted again. 30 copies are kept. Sign-ins, pictures and round history are not in it.
export const BAK_COLS = ['player', 'dep', 'wd', 'cfg', 'admin', 'tour', 'tg', 'mpt', 'pkt', 'crr', 'mpown', 'album', 'alert', 'drops', 'evs'], KEEP = 30, PART = 500e3;
const BKEY = crypto.createHash('sha256').update('backup:' + PEPPER).digest();
const cents = v => Math.round((Number(v) || 0) * 100);
export const moneyOf = cols => (cols.player || []).reduce((t, r) => { t.cash += cents(r.data.cash); t.bonus += cents(r.data.bonus); t.reserved += cents(r.data.reserved); t.players++; return t; }, { cash: 0, bonus: 0, reserved: 0, players: 0 });
export const bakList = async () => ((await getDoc('cfg', 'backups'))?.data || { rows: [], err: null });
async function readParts(row) { const P = []; for (let i = 0; i < row.parts; i++) { const d = await getDoc('bak', `${row.id}.${i}`); if (!d) throw new Error('part ' + i + ' is missing'); P.push(openB(d.data.b, BKEY)); } const z = Buffer.concat(P); if (sha(z) !== row.sha) throw new Error('checksum'); return z; }
export async function backup(by = 'schedule') {
  const id = new Date(now()).toISOString().replace(/[-:T]/g, '').slice(0, 12), cols = {}; let docs = 0;
  for (const c of BAK_COLS) { cols[c] = (await allOf(c, 1e6)).filter(r => !(c === 'cfg' && r.id === 'backups')).map(r => ({ id: r.id, data: r.data })); docs += cols[c].length; }
  const money = moneyOf(cols), z = zlib.gzipSync(JSON.stringify({ v: 1, at: now(), cols })), parts = Math.max(1, Math.ceil(z.length / PART));
  for (let i = 0; i < parts; i++) await putDoc('bak', `${id}.${i}`, { b: sealB(z.subarray(i * PART, (i + 1) * PART), BKEY) });
  const row = { id, at: now(), by, parts, bytes: z.length, docs, money, sha: sha(z) }, back = JSON.parse(zlib.gunzipSync(await readParts(row)));
  if (JSON.stringify(moneyOf(back.cols)) !== JSON.stringify(money)) throw new Error('the copy does not add up');
  row.ok = true; let drop = [];
  await update('cfg', 'backups', d => { const all = [row, ...(d.rows || []).filter(x => x.id !== id)]; drop = all.slice(KEEP); d.rows = all.slice(0, KEEP); d.err = null; }, { create: () => ({ rows: [], err: null }) });
  for (const x of drop) for (let i = 0; i < x.parts; i++) await delDoc('bak', `${x.id}.${i}`).catch(() => {});
  return row;
}
/** every 15 minutes from the scheduler: one copy a day after 02:00 UTC, one try an hour when it fails */
export async function backupTick() {
  const H = new Date(now()).getUTCHours(), day = new Date(now()).toISOString().slice(0, 10).replace(/-/g, ''); if (H < 2) return null;
  const L = await bakList(); if ((L.rows || []).some(x => x.id.startsWith(day))) return null;
  const r = await update('cfg', 'bakrun', d => { if (now() - d.at < 36e5) return { abort: true }; d.at = now(); }, { create: () => ({ at: 0 }) }); if (r.abort) return null;
  try { const row = await backup(); await kycClean().catch(() => {}); return { id: row.id, docs: row.docs }; }
  catch (e) { await update('cfg', 'backups', d => { d.err = { at: now(), text: String(e.message).slice(0, 200) }; }, { create: () => ({ rows: [], err: { at: now(), text: String(e.message).slice(0, 200) } }) }); await import('./_support.js').then(S => S.raiseAlert({ source: 'Backup', reason: 'The daily backup failed: ' + String(e.message).slice(0, 120), severity: 'high' })).catch(() => {}); return { error: true }; }
}
export async function bakCheck(id) {
  const row = (await bakList()).rows.find(x => x.id === String(id)); if (!row) throw new Fail('This copy no longer exists.', 404);
  let c; try { c = JSON.parse(zlib.gunzipSync(await readParts(row))); } catch (e) { throw new Fail('This copy is damaged: ' + e.message, 500); }
  const m = moneyOf(c.cols); return { ok: JSON.stringify(m) === JSON.stringify(row.money), money: m, docs: Object.values(c.cols).reduce((t, x) => t + x.length, 0) };
}
/** r37.24 the full test: the copy is opened and rebuilt in memory as it would be after a loss, and looked at from every side. Nothing is written to the casino. */
export async function drill(id) {
  const L = (await bakList()).rows, row = id ? L.find(x => x.id === String(id)) : L[0]; if (!row) throw new Fail('There is no copy yet.', 404); const t0 = now(), P = [], bad = (t, n = 1) => P.push({ t, n }); let c = null;
  try { c = JSON.parse(zlib.gunzipSync(await readParts(row))); } catch (e) { return { id: row.id, at: row.at, ok: false, problems: [{ t: 'open', n: 1, x: String(e.message).slice(0, 80) }], ms: now() - t0, counts: [] }; }
  const C = c.cols || {}, db = new Map(), counts = []; let docs = 0, dup = 0, empty = 0;
  for (const k of BAK_COLS) { const R = C[k]; if (!Array.isArray(R)) { bad('missing:' + k); continue; } counts.push([k, R.length]); for (const r of R) { docs++; if (!r?.id || !r.data || typeof r.data !== 'object') { empty++; continue; } const key = k + '|' + r.id; if (db.has(key)) dup++; db.set(key, r.data); } }
  if (dup) bad('twice', dup); if (empty) bad('empty', empty); if (docs !== row.docs) bad('count', Math.abs(docs - row.docs)); if (JSON.stringify(moneyOf(C)) !== JSON.stringify(row.money)) bad('money');
  const pl = C.player || [], neg = pl.filter(r => !(Number(r.data?.cash || 0) >= 0) || !(Number(r.data?.bonus || 0) >= 0) || !(Number(r.data?.reserved || 0) >= 0)).length, nopass = pl.filter(r => !r.data?.pass || !r.data?.salt).length; if (neg) bad('negative', neg); if (nopass) bad('nopass', nopass);
  const gone = [...(C.dep || []), ...(C.wd || [])].filter(r => r.data?.username && !db.has('player|' + r.data.username)).length;   // payments whose account was deleted: kept on purpose, only told
  const held = {}; for (const w of C.wd || []) if (['pending', 'approved'].includes(w.data?.status)) held[w.data.username] = (held[w.data.username] || 0) + Number(w.data.cents || 0); const off = pl.filter(r => cents(r.data.reserved) !== (held[r.id] || 0)).length;   // only told: a request made in the seconds while the copy was written can differ
  for (const k of ['settings']) if (!db.has('cfg|' + k)) bad('missing:cfg/' + k); if (!(C.admin || []).some(r => r.data?.role === 'owner' && !r.data.disabled)) bad('owner');
  const live = await call('list', { col: 'player', limit: 1 }), r = { id: row.id, at: row.at, ok: !P.length, problems: P, docs, players: pl.length, livePlayers: live.total, money: row.money, gone, held: off, counts, ms: now() - t0 };
  await update('cfg', 'backups', d => { d.test = { id: r.id, at: now(), ok: r.ok }; }, { create: () => ({ rows: [], err: null }) }); return r;
}
/** once a week by itself, on the oldest copy that is kept: it shows that old copies stay readable too */
export async function drillTick() {
  const L = await bakList(); if (!L.rows?.length || now() - (L.auto || 0) < 7 * DAY) return null; const r0 = await update('cfg', 'backups', d => { if (now() - (d.auto || 0) < 7 * DAY) return { abort: true }; d.auto = now(); }); if (r0.abort || r0.missing) return null;
  for (const x of [L.rows[0], L.rows.length > 1 ? L.rows[L.rows.length - 1] : null].filter(Boolean)) { const r = await drill(x.id).catch(e => ({ ok: false, problems: [{ t: String(e.message) }] })); if (!r.ok) { await import('./_support.js').then(S => S.raiseAlert({ source: 'Backup', reason: `The weekly test of the copy ${x.id} found a problem: ${r.problems.map(p => p.t).join(', ').slice(0, 120)}`, severity: 'high' })).catch(() => {}); return { error: true }; } } return { ok: true };
}
/** one part of a copy, locked with a password the owner types; the file opens with tools/restore-backup.mjs even without this server */
export async function bakPart(id, i, pw) {
  const row = (await bakList()).rows.find(x => x.id === String(id)); if (!row || !(i >= 0 && i < row.parts)) throw new Fail('This copy no longer exists.', 404);
  if (String(pw || '').length < 10) throw new Fail('Use at least 10 characters for the file password.');
  const d = await getDoc('bak', `${row.id}.${i}`), key = crypto.scryptSync(String(pw), 'vegas-games-backup:' + row.id, 32); return { line: sealB(openB(d.data.b, BKEY), key), parts: row.parts, sha: row.sha, money: row.money };
}
