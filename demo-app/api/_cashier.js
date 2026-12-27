// Cashier: deposits by transfer (IBAN or payment link) and withdrawals, both checked by hand in the admin panel.
// Withdrawals: only withdrawable Cash (from approved deposits and what it won) can be requested; the amount
// is reserved in the same transaction that checks it (data op wd_create), so it can't be played or requested
// twice. pending → approved (to pay) → paid (reserve cleared) · pending|approved → rejected (reserve back to Cash).
// Money is in whole cents. A request saves its amount and the payment details and limits valid when it
// was created; later changes to the cashier settings do not change open requests. States:
//   awaiting (created, money not sent yet) → review (player says it was sent) → approved | clarify | rejected
//   clarify → review (player answers) · awaiting → cancelled (player) · awaiting|review|clarify → rejected
// Cash is credited only by the data op dep_decide (approve), in one transaction with the state change,
// the payment-record reservation, the event and the audit row (see supabase/templates/vgd_call.sql.tpl).
import crypto from 'node:crypto';
import { Fail, getDoc, putDoc, update, call, now, DAY, round2, topupUsed, applyPendingLimits, publicAccount, eligible, note as say } from './_core.js';
import { PREVIEW, Refused } from './_db.js';
import { t, moneyCents, pickLang } from '../js/i18n.js';

export const OPEN = ['awaiting', 'review', 'clarify'];
export const STATES = ['awaiting', 'review', 'clarify', 'approved', 'rejected', 'cancelled'];

// Preview only: clearly fake payment details so the whole flow can be tried without real money.
const TEST_CFG = {
  enabled: true, test: true, currency: 'EUR', minCents: 1000, maxCents: 100000, presets: [1000, 2500, 5000, 10000, 20000],
  bank: { on: true, beneficiary: 'VEGAS GAMES TEST SRL', iban: 'RO49AAAA1B31007593840000', bic: 'TESTROBU', bank: 'Test Bank (not real)' },
  revolut: { on: true, link: 'https://revolut.me/vegasgames-test', label: 'Revolut' },
  wdOn: true, minWithdrawCents: 1000, feeBp: 0,
  hours: 'Test requests are checked by the Vegas Games team.', rev: 1
};
const OFF_CFG = { enabled: false, test: false, currency: 'EUR', minCents: 1000, maxCents: 100000, presets: [1000, 2500, 5000, 10000], bank: { on: false, beneficiary: '', iban: '', bic: '', bank: '' }, revolut: { on: false, link: '', label: 'Revolut' }, wdOn: false, minWithdrawCents: 1000, feeBp: 0, hours: '', rev: 0 };

export async function cashierConfig() {
  const d = await getDoc('cfg', 'cashier');
  const base = PREVIEW ? TEST_CFG : OFF_CFG;
  return d ? { ...base, ...d.data, bank: { ...base.bank, ...d.data.bank }, revolut: { ...base.revolut, ...d.data.revolut } } : structuredClone(base);
}

// IBAN: country, check digits, 11–30 characters, mod-97 = 1
export function ibanOk(v) {
  const s = String(v || '').replace(/\s/g, '').toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(s)) return false;
  const r = (s.slice(4) + s.slice(0, 4)).replace(/[A-Z]/g, c => String(c.charCodeAt(0) - 55));
  let m = 0; for (const ch of r) m = (m * 10 + Number(ch)) % 97;
  return m === 1;
}
const linkOk = v => /^https:\/\/(revolut\.me\/[\w.-]{2,40}|checkout\.revolut\.com\/[\w/-]+|revolut\.com\/pay\/[\w/-]+)\/?$/i.test(String(v || ''));
// what is missing for each method (keys translated by the client)
export function missing(cfg, method) {
  if (method === 'bank') return [!cfg.bank?.beneficiary && 'beneficiary', !ibanOk(cfg.bank?.iban) && 'iban'].filter(Boolean);
  if (method === 'revolut') return [!linkOk(cfg.revolut?.link) && 'link'].filter(Boolean);
  return ['method'];
}
export const methodsOn = cfg => ['bank', 'revolut'].filter(m => cfg[m]?.on && !missing(cfg, m).length);

// what players see of the settings (never staff notes)
export function publicCashier(cfg) {
  return {
    enabled: !!cfg.enabled, test: !!cfg.test, currency: 'EUR', minCents: cfg.minCents, maxCents: cfg.maxCents, presets: cfg.presets,
    methods: methodsOn(cfg), missing: Object.fromEntries(['bank', 'revolut'].filter(m => cfg[m]?.on).map(m => [m, missing(cfg, m)])),
    bank: cfg.bank?.on ? { beneficiary: cfg.bank.beneficiary, iban: fmtIban(cfg.bank.iban), bic: cfg.bank.bic, bank: cfg.bank.bank } : null,
    revolut: cfg.revolut?.on ? { link: cfg.revolut.link, label: cfg.revolut.label || 'Revolut', beneficiary: cfg.bank?.beneficiary || '' } : null,
    hours: cfg.hours || '', wdOn: !!(cfg.enabled && cfg.wdOn), minWithdrawCents: cfg.minWithdrawCents, feeBp: cfg.feeBp || 0
  };
}
// IBAN shown in lists and notifications: country + check digits and the last 4 characters
export const maskIban = v => { const s = String(v || '').replace(/\s/g, '').toUpperCase(); return s.length > 8 ? `${s.slice(0, 4)} •••• ${s.slice(-4)}` : s ? '••••' : ''; };
export const feeOf = (cents, bp) => Math.round(cents * (bp || 0) / 10000);
export const fmtIban = v => String(v || '').replace(/\s/g, '').toUpperCase().replace(/(.{4})/g, '$1 ').trim();

// a request as its owner sees it (no staff names, no payment record)
export function playerView(d) {
  if (!d) return null;
  const { payRef, decidedBy, idem, ...rest } = d;
  return { ...rest, history: (d.history || []).map(h => ({ at: h.at, from: h.from, to: h.to, who: h.by === d.username ? 'you' : 'team', note: h.to === 'clarify' || h.to === 'rejected' || h.by === d.username ? h.note : '' })) };
}

const ALPH = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const newRef = () => 'VG-' + Array.from(crypto.randomBytes(7), b => ALPH[b % 32]).join('');
const fail = (code, p = {}, status = 400, msg) => new Fail(msg || t('e.' + code, p, 'en'), status, { code, p });
const note = (text, k, p) => ({ at: now(), text, read: false, k, p });
const limitPeriods = ['daily', 'weekly', 'monthly'];

// ---------- player ----------
export async function playerGet(u) {
  const cfg = await cashierConfig(), d = await getDoc('player', u);
  const a = d.data, ids = (a.deps || []).slice(0, 10);
  const rows = (await Promise.all(ids.map(id => getDoc('dep', id)))).map(x => x?.data).filter(x => x && x.username === u);
  let open = a.depOpen ? rows.find(r => r.id === a.depOpen) || (await getDoc('dep', a.depOpen))?.data : null;
  if (open && (open.username !== u || !OPEN.includes(open.status))) open = null;
  const wids = (a.wds || []).slice(0, 10);
  const wds = (await Promise.all(wids.map(id => getDoc('wd', id)))).map(x => x?.data).filter(x => x && x.username === u).map(wdView);
  return { cashier: publicCashier(cfg), open: playerView(open), recent: rows.map(playerView), withdrawals: wds, account: publicAccount(a) };
}

export async function playerCreate(u, b) {
  const cfg = await cashierConfig();
  if (!cfg.enabled) throw fail('dep_off');
  const method = ['bank', 'revolut'].includes(b.method) ? b.method : null;
  if (!method || !cfg[method]?.on) throw fail('no_method', { missing: 'method' });
  const miss = missing(cfg, method); if (miss.length) throw fail('no_method', { missing: miss.join(', '), list: miss });
  const cents = Number.isInteger(b.cents) ? b.cents : null;
  if (cents == null || cents <= 0) throw fail('bad_amount');
  if (cfg.presets?.length && !cfg.presets.includes(cents)) throw fail('not_package', { list: cfg.presets.map(x => moneyCents(x, 'en')).join(', '), cents: cfg.presets });
  if (cents < cfg.minCents) throw fail('below_min', { min: moneyCents(cfg.minCents, 'en'), minCents: cfg.minCents });
  if (cents > cfg.maxCents) throw fail('above_max', { max: moneyCents(cfg.maxCents, 'en'), maxCents: cfg.maxCents });
  const idem = /^[\w-]{8,64}$/.test(b.idem || '') ? b.idem : null;
  let id = null, existing = null, wag0 = 0;
  // reserve on the player record first (one open request per player; the same idem returns the same request)
  const r = await update('player', u, a => {
    if (a.status === 'blocked') throw fail('blocked', {}, 403);
    if (!a.dob) throw fail('dob');   // r37.03: older accounts add it once, before the next deposit
    wag0 = round2(a.wagT || 0);
    if (idem && a.depIdem?.[idem]) { existing = a.depIdem[idem]; return { abort: true }; }
    if (a.depOpen) { existing = a.depOpen; return { abort: true }; }
    applyPendingLimits(a);
    for (const p of limitPeriods) { const lim = a.limits?.[p]; if (lim && Math.round(topupUsed(a, p) * 100) + cents > Math.round(lim * 100)) throw fail('limit', { period: p, lim: moneyCents(Math.round(lim * 100), 'en'), limCents: Math.round(lim * 100) }); }
    id = newRef();
    a.depOpen = id; a.deps = [id, ...(a.deps || [])].slice(0, 30);
    a.depIdem = Object.fromEntries([...Object.entries(a.depIdem || {}).slice(-9), ...(idem ? [[idem, id]] : [])]);
  });
  if (r.missing) throw fail('not_found', {}, 404);
  if (existing) { const e = await getDoc('dep', existing); if (e && OPEN.includes(e.data.status)) return { dep: playerView(e.data), existing: true }; if (e) return { dep: playerView(e.data), existing: true }; }
  const at = now();
  const terms = {
    currency: 'EUR', method, minCents: cfg.minCents, maxCents: cfg.maxCents, rev: cfg.rev || 0, test: !!cfg.test, hours: cfg.hours || '',
    ...(method === 'bank' ? { beneficiary: cfg.bank.beneficiary, iban: fmtIban(cfg.bank.iban), bic: cfg.bank.bic || '', bank: cfg.bank.bank || '' } : { link: cfg.revolut.link, label: cfg.revolut.label || 'Revolut', beneficiary: cfg.bank?.beneficiary || '' })
  };
  const dep = { id, username: u, cents, currency: 'EUR', method, status: 'awaiting', created: at, updated: at, terms, idem, wag0, history: [{ at, by: u, role: 'player', from: null, to: 'awaiting', note: '' }] };
  await putDoc('dep', id, dep, { create: true });
  return { dep: playerView(dep) };
}

async function ownStep(u, id, fn) {
  id = String(id || '').slice(0, 20);
  const r = await update('dep', id, d => { if (d.username !== u) throw fail('not_found', {}, 404); return fn(d); });
  if (r.missing) throw fail('not_found', {}, 404);
  return r;
}
// the player says the transfer was sent (or answers our question): awaiting|clarify → review
export async function playerSent(u, b) {
  const text = String(b.note || '').trim(); if (text.length > 300) throw fail('note_long');
  let same = false;
  const r = await ownStep(u, b.id, d => {
    if (d.status === 'review') { same = true; return { abort: true }; }                  // repeated tap / retry: nothing changes
    if (!['awaiting', 'clarify'].includes(d.status)) throw fail('state', { state: d.status, s: d.status }, 409);
    if (d.status === 'clarify' && !text) throw fail('reply_needed');
    const at = now();
    d.history.push({ at, by: u, role: 'player', from: d.status, to: 'review', note: text, kind: d.status === 'clarify' ? 'reply' : 'sent' });
    if (d.status === 'awaiting') d.sentAt = at;
    d.status = 'review'; d.updated = at; if (text) d.playerNote = text;
  });
  const cur = same ? (await getDoc('dep', b.id)).data : r.data;
  if (!same) import('./_support.js').then(S => S.adminNotify('admin', { title: 'Deposit to check', body: `${u} · ${cur.id} · €${(cur.cents / 100).toFixed(2)}`, url: `#/deposits/${cur.id}`, ref: 'dep-' + cur.id + '-' + cur.history.length })).catch(() => {});
  return { dep: playerView(cur) };
}
export async function playerCancel(u, b) {
  let same = false;
  const r = await ownStep(u, b.id, d => {
    if (d.status === 'cancelled') { same = true; return { abort: true }; }
    if (d.status !== 'awaiting') throw fail('state', { state: d.status, s: d.status }, 409);
    const at = now(); d.history.push({ at, by: u, role: 'player', from: 'awaiting', to: 'cancelled', note: '' }); d.status = 'cancelled'; d.updated = at;
  });
  await update('player', u, a => { if (a.depOpen === b.id) a.depOpen = null; });
  return { dep: playerView(same ? (await getDoc('dep', b.id)).data : r.data) };
}

// a withdrawal as its owner sees it (no staff names, no outgoing payment record)
export function wdView(w) {
  if (!w) return null;
  const { paidBy, approvedBy, decidedBy, payRef, idem, wag, ...rest } = w;
  return { ...rest, kind: 'wd', history: (w.history || []).map(h => ({ at: h.at, from: h.from, to: h.to, who: h.by === w.username ? 'you' : 'team', note: h.to === 'rejected' ? h.note : '' })) };
}
// the account that receives withdrawals; a change applies to new requests only (open ones keep theirs)
export const IBAN_WAIT = 24 * 36e5;
/** the staff checked with the player: the new account can be used now */
export async function ibanFree(u) { const r = await update('player', u, a => { if (!(a.payout?.hold > now())) return { abort: true }; delete a.payout.hold; say(a, 'Withdrawals to your new account are open.'); }); if (r.missing) throw new Fail('Player not found.', 404); return { ok: true }; }
export async function playerPayout(u, b) {
  const holder = String(b.holder || '').trim().replace(/\s+/g, ' ').slice(0, 70), iban = String(b.iban || '').replace(/\s/g, '').toUpperCase();
  if (holder.length < 3) throw fail('payout_holder');
  if (!ibanOk(iban)) throw fail('payout_iban');
  let held = false;
  await update('player', u, a => {   // r37.26: another account than the last one waits a day, so stolen access cannot send the money away at once
    const was = a.payout?.iban, hold = was && was !== iban ? now() + IBAN_WAIT : a.payout?.hold > now() ? a.payout.hold : 0; held = !!was && was !== iban;
    a.payout = { holder, iban, updated: now(), ...(hold ? { hold } : {}) };
    if (held) say(a, `Your account for withdrawals was changed to ${maskIban(iban)}. New withdrawals open in 24 hours. If it was not you, change your password and write to support.`);
  });
  if (held) import('./_push.js').then(P => P.notifyUser(u, { title: 'Withdrawal account changed', body: 'If it was not you, change your password and write to support.', url: '/#/wallet', tag: 'iban' })).catch(() => {});
  return { ok: true };
}
const wdId = (u, idem) => 'VW-' + Array.from(crypto.createHash('sha256').update(u + '|' + (idem || crypto.randomBytes(8).toString('hex'))).digest().subarray(0, 7), x => ALPH[x % 32]).join('');
export async function playerWithdraw(u, b) {
  const cfg = await cashierConfig();
  if (!cfg.enabled || !cfg.wdOn) throw fail('wd_off');
  const d = await getDoc('player', u); if (!d) throw fail('not_found', {}, 404);
  const a = d.data;
  if (a.status === 'blocked') throw fail('blocked', {}, 403);
  if (!a.payout?.iban) throw fail('payout_missing');
  if (a.payout.hold > now()) throw fail('payout_wait', { at: a.payout.hold }, 409, 'Your account for withdrawals was changed a short time ago. Withdrawals open again 24 hours after the change.');
  const cents = Number.isInteger(b.cents) ? b.cents : null;
  if (cents == null || cents <= 0) throw fail('bad_amount');
  if (cents < cfg.minWithdrawCents) throw fail('wd_min', { min: moneyCents(cfg.minWithdrawCents, 'en'), minCents: cfg.minWithdrawCents });
  const fee = feeOf(cents, cfg.feeBp), net = cents - fee;
  if (net <= 0) throw fail('bad_amount');
  const idem = /^[\w-]{8,64}$/.test(b.idem || '') ? b.idem : null, id = wdId(u, idem), at = now();
  const doc = { id, kind: 'wd', username: u, cents, feeCents: fee, netCents: net, feeBp: cfg.feeBp || 0, currency: 'EUR', status: 'pending', created: at, updated: at, wag: round2(a.wagT || 0),
    dest: { holder: a.payout.holder, iban: a.payout.iban }, terms: { minWithdrawCents: cfg.minWithdrawCents, feeBp: cfg.feeBp || 0, rev: cfg.rev || 0, test: !!cfg.test }, idem,
    history: [{ at, by: u, role: 'player', from: null, to: 'pending', note: '' }] };
  let out;
  try { out = await call('wd_create', { id, username: u, cents, at, doc }); }
  catch (e) {
    if (e instanceof Refused && e.code === 'insufficient') throw fail('insufficient', { elig: moneyCents(Number(e.detail), 'en'), eligCents: Number(e.detail) }, 409);
    if (e instanceof Refused && e.code === 'blocked') throw fail('blocked', {}, 403);
    throw e;
  }
  if (!out.again) {
    await update('player', u, x => { x.wds = [id, ...(x.wds || []).filter(y => y !== id)].slice(0, 30); });
    import('./_support.js').then(S => S.adminNotify('admin', { title: 'Withdrawal to approve', body: `${u} · ${id} · €${(cents / 100).toFixed(2)}`, url: `#/cashier/wd/${id}`, ref: 'wd-' + id })).catch(() => {});
  }
  return { wd: wdView(out.wd), again: !!out.again };
}

// ---------- admin ----------
// The four cashier lists: deposits to check, withdrawals to approve, approved withdrawals to pay, history.
// Open lists are oldest first; history is newest first and filters by type, state, period and search.
export async function adminCounts() {
  const n = (col, status) => call('list', { col, eq: { status }, limit: 1 }).then(r => r.total);
  const [dep, depClarify, wdPending, wdApproved, hd, hw] = await Promise.all([n('dep', 'review'), n('dep', 'clarify'), n('wd', 'pending'), n('wd', 'approved'), call('list', { col: 'dep', limit: 1 }), call('list', { col: 'wd', limit: 1 })]);
  return { deposits: dep, clarify: depClarify, withdrawals: wdPending, toPay: wdApproved, history: hd.total + hw.total };
}
export async function adminList({ list = 'deposits', status, type, q, period, offset }, canBank) {
  // lists always show the IBAN masked; the full IBAN is only on the request page, for roles that pay
  const mask = r => ({ ...r, dest: r.dest ? { ...r.dest, iban: maskIban(r.dest.iban) } : r.dest });
  const one = (col, eq, sort) => call('list', { col, q: String(q || '').slice(0, 40), eq, sort, limit: 200, offset: +offset || 0 }).then(r => r.rows.map(x => ({ ...x.data, kind: col })));
  let rows;
  if (list === 'deposits') rows = await one('dep', { status: 'review' }, 'oldest');
  else if (list === 'withdrawals') rows = await one('wd', { status: 'pending' }, 'oldest');
  else if (list === 'topay') rows = await one('wd', { status: 'approved' }, 'oldest');
  else {
    const st = typeof status === 'string' && /^[a-z]{3,12}$/.test(status) ? { status } : undefined;
    const [d, w] = await Promise.all([type === 'wd' ? [] : one('dep', st), type === 'dep' ? [] : one('wd', st)]);
    const since = { '7d': 7, '30d': 30, '90d': 90 }[period];
    rows = [...d, ...w].filter(r => !since || r.updated >= now() - since * DAY).sort((x, y) => y.updated - x.updated);
  }
  return { rows: rows.map(mask).map(r => ({ ...r, terms: r.terms ? { ...r.terms, iban: r.terms.iban ? maskIban(r.terms.iban) : r.terms.iban } : r.terms })), counts: await adminCounts() };
}
export async function adminGet(id, canBank, kind = 'dep') {
  const col = kind === 'wd' ? 'wd' : 'dep';
  const d = await getDoc(col, String(id || '').slice(0, 20)); if (!d) throw fail('not_found', {}, 404);
  const p = await getDoc('player', d.data.username);
  const aud = await call('audit', { target: d.data.id, limit: 50 });
  const doc = { ...d.data, kind: col };
  if (!canBank && doc.dest) doc.dest = { ...doc.dest, iban: maskIban(doc.dest.iban) };
  if (!canBank && doc.terms?.iban) doc.terms = { ...doc.terms, iban: maskIban(doc.terms.iban) };
  return { dep: doc, player: p ? { username: p.data.username, display: p.data.display, cash: p.data.cash, bonus: p.data.bonus, eligible: eligible(p.data), reserved: round2(p.data.reserved || 0), status: p.data.status || 'active', lang: p.data.lang || 'en' } : null, audit: aud };
}
export async function adminWdDecide(adm, b) {
  const action = ['approve', 'reject', 'paid'].includes(b.action) ? b.action : null;
  if (!action) throw new Fail('Choose approve, reject or paid.');
  const text = String(b.note || '').trim().slice(0, 300);
  if (action === 'reject' && !text) throw new Fail('Write the reason for the rejection.', 400, { code: 'note_needed' });
  const payRef = String(b.payRef || '').trim().slice(0, 60);
  if (action === 'paid' && payRef.length < 4) throw new Fail('Enter the reference of the transfer you made.', 400, { code: 'pay_ref_required' });
  const cur = await getDoc('wd', String(b.id || '').slice(0, 20)); if (!cur) throw fail('not_found', {}, 404);
  const w = cur.data, pl = await getDoc('player', w.username), L = pickLang(pl?.data.lang);
  const nxt = { approve: 'approved', reject: 'rejected', paid: 'paid' }[action];
  const p = { ref: w.id, amount: moneyCents(w.cents, L), net: moneyCents(w.netCents, L), iban: maskIban(w.dest?.iban), note: text };
  const pnote = note(t('n.wd_' + nxt, p, L), 'n.wd_' + nxt, { ref: w.id, cents: w.cents, note: text });
  let out;
  try { out = await call('wd_decide', { id: w.id, action, admin: adm.username, role: adm.role, note: text, pay_ref: payRef, at: now(), player_note: pnote }); }
  catch (e) {
    if (e instanceof Refused) {
      if (e.code === 'state') { const last = (await getDoc('wd', w.id))?.data?.history?.at(-1); throw new Fail(`Already ${e.detail}${last?.by ? ' by ' + last.by : ''}. Nothing was changed.`, 409, { code: 'state', p: { state: e.detail, by: last?.by } }); }
      if (e.code === 'pay_ref_used') throw new Fail(`This transfer reference was already used for ${e.detail}.`, 409, { code: 'pay_ref_used', p: { other: e.detail } });
      throw new Fail('This request can\'t be changed (' + e.code + ').', 409, { code: e.code });
    }
    throw e;
  }
  import('./_push.js').then(P => P.notifyUser(w.username, { title: t('n.wdTitle_' + nxt, {}, L), body: pnote.text.slice(0, 180), url: '/#/wallet', tag: 'wd-' + w.id })).catch(() => {});
  return { wd: out.wd };
}
export async function adminDecide(adm, b) {
  const action = ['approve', 'clarify', 'reject'].includes(b.action) ? b.action : null;
  if (!action) throw new Fail('Choose approve, clarify or reject.');
  const text = String(b.note || '').trim().slice(0, 300);
  if ((action === 'clarify' || action === 'reject') && !text) throw new Fail(action === 'clarify' ? 'Write the question for the player.' : 'Write the reason for the rejection.', 400, { code: 'note_needed' });
  const payRef = String(b.payRef || '').trim().slice(0, 60);
  if (action === 'approve' && payRef.length < 4) throw new Fail('Enter the payment record (bank reference or Revolut id) you checked.', 400, { code: 'pay_ref_required' });
  const cur = await getDoc('dep', String(b.id || '').slice(0, 20)); if (!cur) throw fail('not_found', {}, 404);
  const pl = await getDoc('player', cur.data.username), L = pickLang(pl?.data.lang);
  const amount = moneyCents(cur.data.cents, L), nxt = { approve: 'approved', clarify: 'clarify', reject: 'rejected' }[action];
  const p = { ref: cur.data.id, amount, note: text };
  const pnote = note(t('n.' + nxt, p, L), 'n.' + nxt, { ref: cur.data.id, cents: cur.data.cents, note: text });
  let out;
  try {
    out = await call('dep_decide', { id: cur.data.id, action, admin: adm.username, role: adm.role, note: text, pay_ref: payRef, at: now(), player_note: pnote });
  } catch (e) {
    if (e instanceof Refused) {
      if (e.code === 'state' && e.detail === 'awaiting') throw new Fail('The player has not said the money was sent yet.', 409, { code: 'not_sent' });
      if (e.code === 'state') { const who = (await getDoc('dep', cur.data.id))?.data; const last = who?.history?.at(-1); throw new Fail(`Already ${e.detail}${last?.by ? ' by ' + last.by : ''}. Nothing was changed.`, 409, { code: 'state', p: { state: e.detail, by: last?.by } }); }
      if (e.code === 'pay_ref_used') throw new Fail(`This payment record already settled request ${e.detail}. One payment can settle one request only.`, 409, { code: 'pay_ref_used', p: { other: e.detail } });
      if (e.code === 'pay_ref_required') throw new Fail('Enter the payment record you checked.', 400, { code: 'pay_ref_required' });
      throw new Fail('This request can\'t be changed (' + e.code + ').', 409, { code: e.code });
    }
    throw e;
  }
  import('./_push.js').then(P => P.notifyUser(cur.data.username, { title: t({ approved: 'n.titleApproved', rejected: 'n.titleRejected', clarify: 'n.titleClarify' }[nxt], {}, L), body: pnote.text.slice(0, 180), url: '/#/wallet', tag: 'dep-' + cur.data.id })).catch(() => {});
  return { dep: out.dep, cash: out.cash };
}

// owner: payment details and limits
export function cleanConfig(v, cur) {
  const cents = (x, label) => { const n = Math.round(Number(x)); if (!Number.isFinite(n) || n < 100 || n > 10_000_000) throw new Fail(`${label} must be between €1 and €100,000.`); return n; };
  const out = {
    enabled: !!v.enabled, test: !!v.test, currency: 'EUR',
    minCents: cents(v.minCents, 'Minimum'), maxCents: cents(v.maxCents, 'Maximum'),
    presets: (Array.isArray(v.presets) ? v.presets : []).slice(0, 6).map(x => cents(x, 'Quick amount')),
    bank: { on: !!v.bank?.on, beneficiary: String(v.bank?.beneficiary || '').trim().slice(0, 70), iban: String(v.bank?.iban || '').replace(/\s/g, '').toUpperCase().slice(0, 34), bic: String(v.bank?.bic || '').trim().toUpperCase().slice(0, 11), bank: String(v.bank?.bank || '').trim().slice(0, 60) },
    revolut: { on: !!v.revolut?.on, link: String(v.revolut?.link || '').trim().slice(0, 120), label: String(v.revolut?.label || 'Revolut').trim().slice(0, 30) },
    wdOn: !!v.wdOn, minWithdrawCents: cents(v.minWithdrawCents ?? 1000, 'Minimum withdrawal'),
    feeBp: (() => { const f = Math.round(Number(v.feeBp ?? 0)); if (!(f >= 0 && f <= 2000)) throw new Fail('Withdrawal fee must be between 0% and 20%.'); return f; })(),
    hours: String(v.hours || '').trim().slice(0, 160), rev: (cur.rev || 0) + 1
  };
  if (!out.presets.length) throw new Fail('Add at least one deposit package.');
  if (out.maxCents < out.minCents) throw new Fail('Maximum must be at least the minimum.');
  if (out.bank.on && out.bank.iban && !ibanOk(out.bank.iban)) throw new Fail('This IBAN is not valid (check digits).');
  if (out.revolut.on && out.revolut.link && !linkOk(out.revolut.link)) throw new Fail('Use a Revolut link like https://revolut.me/yourname.');
  if (out.enabled && !methodsOn(out).length) throw new Fail('Turn on at least one method with all its details before enabling deposits.');
  return out;
}
export const saveConfig = async (v) => { const cur = await cashierConfig(); const val = cleanConfig(v, cur); await putDoc('cfg', 'cashier', val); return val; };
export { DAY, round2 };
