// Deposits by transfer (IBAN or Revolut link), checked by hand in the admin panel.
// Money is in whole cents. A request saves its amount and the payment details and limits valid when it
// was created; later changes to the cashier settings do not change open requests. States:
//   awaiting (created, money not sent yet) → review (player says it was sent) → approved | clarify | rejected
//   clarify → review (player answers) · awaiting → cancelled (player) · awaiting|review|clarify → rejected
// Cash is credited only by the data op dep_decide (approve), in one transaction with the state change,
// the payment-record reservation, the event and the audit row (see supabase/templates/vgd_call.sql.tpl).
import crypto from 'node:crypto';
import { Fail, getDoc, putDoc, update, call, now, DAY, round2, topupUsed, applyPendingLimits, publicAccount } from './_core.js';
import { PREVIEW, Refused } from './_db.js';
import { t, moneyCents, pickLang } from '../js/i18n.js';

export const OPEN = ['awaiting', 'review', 'clarify'];
export const STATES = ['awaiting', 'review', 'clarify', 'approved', 'rejected', 'cancelled'];

// Preview only: clearly fake payment details so the whole flow can be tried without real money.
const TEST_CFG = {
  enabled: true, test: true, currency: 'EUR', minCents: 1000, maxCents: 100000, presets: [1000, 2000, 5000, 10000],
  bank: { on: true, beneficiary: 'VEGAS GAMES TEST SRL', iban: 'RO49AAAA1B31007593840000', bic: 'TESTROBU', bank: 'Test Bank (not real)' },
  revolut: { on: true, link: 'https://revolut.me/vegasgames-test', label: 'Revolut' },
  hours: 'Test requests are checked by the Vegas Games team.', rev: 1
};
const OFF_CFG = { enabled: false, test: false, currency: 'EUR', minCents: 1000, maxCents: 100000, presets: [1000, 2000, 5000, 10000], bank: { on: false, beneficiary: '', iban: '', bic: '', bank: '' }, revolut: { on: false, link: '', label: 'Revolut' }, hours: '', rev: 0 };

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
    hours: cfg.hours || ''
  };
}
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
  return { cashier: publicCashier(cfg), open: playerView(open), recent: rows.map(playerView), account: publicAccount(a) };
}

export async function playerCreate(u, b) {
  const cfg = await cashierConfig();
  if (!cfg.enabled) throw fail('dep_off');
  const method = ['bank', 'revolut'].includes(b.method) ? b.method : null;
  if (!method || !cfg[method]?.on) throw fail('no_method', { missing: 'method' });
  const miss = missing(cfg, method); if (miss.length) throw fail('no_method', { missing: miss.join(', '), list: miss });
  const cents = Number.isInteger(b.cents) ? b.cents : null;
  if (cents == null || cents <= 0) throw fail('bad_amount');
  if (cents < cfg.minCents) throw fail('below_min', { min: moneyCents(cfg.minCents, 'en'), minCents: cfg.minCents });
  if (cents > cfg.maxCents) throw fail('above_max', { max: moneyCents(cfg.maxCents, 'en'), maxCents: cfg.maxCents });
  const idem = /^[\w-]{8,64}$/.test(b.idem || '') ? b.idem : null;
  let id = null, existing = null;
  // reserve on the player record first (one open request per player; the same idem returns the same request)
  const r = await update('player', u, a => {
    if (a.status === 'blocked') throw fail('blocked', {}, 403);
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
  const dep = { id, username: u, cents, currency: 'EUR', method, status: 'awaiting', created: at, updated: at, terms, idem, history: [{ at, by: u, role: 'player', from: null, to: 'awaiting', note: '' }] };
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

// ---------- admin ----------
export async function adminList({ status, q, offset }) {
  const eq = STATES.includes(status) ? { status } : undefined;
  const [page, ...counts] = await Promise.all([
    call('list', { col: 'dep', q: String(q || '').slice(0, 40), eq, sort: 'updated', limit: 50, offset: +offset || 0 }),
    ...['review', 'clarify', 'awaiting'].map(s => call('list', { col: 'dep', eq: { status: s }, limit: 1 }))
  ]);
  return { total: page.total, rows: page.rows.map(x => x.data), counts: { review: counts[0].total, clarify: counts[1].total, awaiting: counts[2].total } };
}
export async function adminGet(id) {
  const d = await getDoc('dep', String(id || '').slice(0, 20)); if (!d) throw fail('not_found', {}, 404);
  const p = await getDoc('player', d.data.username);
  const aud = await call('audit', { target: d.data.id, limit: 50 });
  return { dep: d.data, player: p ? { username: p.data.username, display: p.data.display, cash: p.data.cash, bonus: p.data.bonus, status: p.data.status || 'active', lang: p.data.lang || 'en' } : null, audit: aud };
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
    hours: String(v.hours || '').trim().slice(0, 160), rev: (cur.rev || 0) + 1
  };
  if (out.maxCents < out.minCents) throw new Fail('Maximum must be at least the minimum.');
  if (out.bank.on && out.bank.iban && !ibanOk(out.bank.iban)) throw new Fail('This IBAN is not valid (check digits).');
  if (out.revolut.on && out.revolut.link && !linkOk(out.revolut.link)) throw new Fail('Use a Revolut link like https://revolut.me/yourname.');
  if (out.enabled && !methodsOn(out).length) throw new Fail('Turn on at least one method with all its details before enabling deposits.');
  return out;
}
export const saveConfig = async (v) => { const cur = await cashierConfig(); const val = cleanConfig(v, cur); await putDoc('cfg', 'cashier', val); return val; };
export { DAY, round2 };
