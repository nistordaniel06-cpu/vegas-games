// Storage for the demo API. In production: Supabase project "NOVA Trade", schema vgd, through
// public.vgd_call (checks VGD_SECRET). Without those variables (local tests) an in-memory store
// with the same operations is used, saved to .localdb.json.
import fs from 'node:fs';

const BASE = process.env.VGD_SUPABASE_URL, KEY = process.env.VGD_SUPABASE_KEY, SECRET = process.env.VGD_SECRET;
// Which data function: production uses vgd_call (schema vgd). A preview branch can be pointed at the test
// schema with VGD_RPC=vgd_pv_call (set per branch in Vercel), so test balances never touch production.
const RPC = /^vgd(_pv)?_call$/.test(process.env.VGD_RPC || '') ? process.env.VGD_RPC : 'vgd_call';
export const PREVIEW = process.env.VGD_ENV === 'preview';
if (PREVIEW && BASE && RPC !== 'vgd_pv_call') throw new Error('Preview must use the test data function (VGD_RPC=vgd_pv_call).');
// a Vercel preview of any other branch than the live ones (reel-motion → vegasgames, main → old domains) never
// touches production data: without its branch variables (VGD_RPC=vgd_pv_call) it refuses to start
const LIVE_BRANCHES = ['reel-motion', 'main'];
if (process.env.VERCEL_ENV === 'preview' && !LIVE_BRANCHES.includes(process.env.VERCEL_GIT_COMMIT_REF || '') && RPC !== 'vgd_pv_call') throw new Error('This preview branch has no test-data settings yet (VGD_RPC=vgd_pv_call).');
export const REMOTE = !!(BASE && KEY && SECRET);

export class Conflict extends Error { constructor(m = 'precondition failed') { super(m); this.name = 'Conflict'; } }
// A rule the data function refused (vg:<code>[:detail]), e.g. a deposit decided twice.
export class Refused extends Error { constructor(code, detail) { super(code); this.name = 'Refused'; this.code = code; this.detail = detail; } }
const refused = msg => { const m = /vg:([a-z_]+)(?::(.*))?/.exec(msg || ''); return m ? new Refused(m[1], m[2]) : null; };

// r36.68: how long each storage call took (last 80), so a slow round can say which call it waited for
export const CALLS = [];
async function remote(op, args) {
  const t0 = Date.now();
  try { return await (canRepeat(op, args) ? hedged(() => remote0(op, args), canRepeat(op, args)) : remote0(op, args)); }
  finally { CALLS.push({ at: t0, ms: Date.now() - t0, op: op + (args?.col ? ':' + args.col : '') }); if (CALLS.length > 80) CALLS.splice(0, CALLS.length - 80); }
}
// r36.85: the data service normally answers in a few ms but now and then one call hangs for a second or more. A call that
// has not answered after a moment is sent a second time and the first good answer wins. Only for reads (they change
// nothing) and for writes that name the version they replace: the service accepts each version once, so the second copy
// can never write twice, it is refused. Such a refusal only counts when the other copy was refused too; when the other
// copy's answer was lost, that error is passed on, exactly as with a single call.
const canRepeat = (op, a) => op === 'get' ? 350 : op === 'put' && a?.if_version != null ? 600 : 0;
function hedged(fn, after) {
  return new Promise((res, rej) => {
    let open = 1, tmo = null, err = null;
    const bad = e => { if (!err || err instanceof Conflict) err = e; if (!--open) { clearTimeout(tmo); rej(err); } }, ok = v => { clearTimeout(tmo); res(v); };
    fn().then(ok, bad); tmo = setTimeout(() => { open++; fn().then(ok, bad); }, after);
  });
}
async function remote0(op, args) {
  const r = await fetch(BASE.replace(/\/$/, '') + '/rest/v1/rpc/' + RPC, {
    method: 'POST',
    headers: { apikey: KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_secret: SECRET, p_op: op, p_args: args })
  });
  const text = await r.text();
  if (!r.ok) {
    let msg = text; try { msg = JSON.parse(text).message || text; } catch {}
    if (/precondition|already exists/i.test(msg)) throw new Conflict(msg);
    const rf = refused(msg); if (rf) throw rf;
    throw new Error('Storage error: ' + msg);
  }
  return text ? JSON.parse(text) : null;
}

// ---------- local store (tests) ----------
const FILE = process.env.VGD_LOCAL_FILE || '.localdb.json';
let L = null;
const load = () => { if (!L) { try { L = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { L = { docs: {}, events: [], audit: [], seq: 0 }; } } return L; };
let lazyT = 0; const LAZY = process.env.VGD_LOCAL_LAZY === '1';   // r37.19: the crowd test saves once a second instead of after every call
const persist = () => { if (LAZY) { lazyT ||= setTimeout(() => { lazyT = 0; try { fs.writeFileSync(FILE, JSON.stringify(L)); } catch {} }, 1000); return; } try { fs.writeFileSync(FILE, JSON.stringify(L)); } catch {} };
const k = (c, i) => c + '\u0000' + i;
const iso = () => new Date().toISOString();

function local(op, a) {
  const S = load();
  switch (op) {
    case 'get': { const d = S.docs[k(a.col, a.id)]; return d ? { data: structuredClone(d.data), version: d.version } : null; }
    case 'put': {
      const key = k(a.col, a.id), d = S.docs[key];
      if (a.if_version != null) { if (!d || d.version !== a.if_version) throw new Conflict(); d.data = a.data; d.version++; d.updated_at = iso(); }
      else if (a.create) { if (d) throw new Conflict('already exists'); S.docs[key] = { col: a.col, id: a.id, data: a.data, version: 1, created_at: iso(), updated_at: iso() }; }
      else if (d) { d.data = a.data; d.version++; d.updated_at = iso(); }
      else S.docs[key] = { col: a.col, id: a.id, data: a.data, version: 1, created_at: iso(), updated_at: iso() };
      persist(); return S.docs[key].version;
    }
    case 'put_many': {   // all or nothing, like the SQL op
      for (const x of a.docs) { const d = S.docs[k(x.col, x.id)]; if (x.if_version != null) { if (!d || d.version !== x.if_version) throw new Conflict(); } else if (d) throw new Conflict('already exists'); }
      return a.docs.map(x => { const key = k(x.col, x.id), d = S.docs[key]; if (d) { d.data = x.data; d.version++; d.updated_at = iso(); } else S.docs[key] = { col: x.col, id: x.id, data: x.data, version: 1, created_at: iso(), updated_at: iso() }; persist(); return S.docs[key].version; });
    }
    case 'del': delete S.docs[k(a.col, a.id)]; persist(); return true;
    case 'list': {
      const q = (a.q || '').toLowerCase();
      const has = (o, e) => Object.entries(e || {}).every(([k, v]) => v && typeof v === 'object' ? has(o?.[k], v) : o?.[k] === v);   // jsonb @> for flat/nested objects
      let rows = Object.values(S.docs).filter(d => d.col === a.col && (!q || d.id.toLowerCase().includes(q) || String(d.data.email || '').toLowerCase().includes(q) || String(d.data.display || '').toLowerCase().includes(q) || String(d.data.username || '').toLowerCase().includes(q)) && has(d.data, a.eq));
      const bal = d => (d.data.cash || 0) + (d.data.bonus || 0);
      rows.sort(a.sort === 'balance' ? (x, y) => bal(y) - bal(x) : a.sort === 'vip' ? (x, y) => (y.data.vip || 0) - (x.data.vip || 0) : a.sort === 'id' ? (x, y) => x.id.localeCompare(y.id) : a.sort === 'created' ? (x, y) => y.created_at.localeCompare(x.created_at) : a.sort === 'oldest' ? (x, y) => x.created_at.localeCompare(y.created_at) : (x, y) => y.updated_at.localeCompare(x.updated_at));
      const off = a.offset || 0, lim = a.limit || 50;
      return { total: rows.length, rows: rows.slice(off, off + lim).map(d => ({ id: d.id, data: structuredClone(d.data), version: d.version, created_at: d.created_at, updated_at: d.updated_at })) };
    }
    case 'expire_sessions': for (const [key, d] of Object.entries(S.docs)) if (d.col === 'sess' && d.data.exp < Date.now()) delete S.docs[key]; persist(); return true;
    case 'events_add': for (const e of a.rows) S.events.push({ id: ++S.seq, at: iso(), stake: 0, win: 0, amount: 0, meta: {}, ...e }); persist(); return true;
    case 'events': return S.events.filter(e => (!a.username || e.username === a.username) && (!a.kind || e.kind === a.kind) && (!a.kinds || a.kinds.includes(e.kind)) && (!a.game || e.game === a.game) && (!a.before || e.id < a.before)).slice(-(a.limit || 100)).reverse();
    case 'report': {
      const from = a.from ? Date.parse(a.from) : Date.now() - 14 * 864e5, to = a.to ? Date.parse(a.to) : Date.now() + 1;
      const ev = S.events.filter(e => { const t = Date.parse(e.at); return t >= from && t < to; }), sp = ev.filter(e => e.kind === 'spin');
      const sum = (l, f) => l.reduce((s, e) => s + Number(e[f] || 0), 0), uniq = l => new Set(l.map(e => e.username)).size;
      const group = (l, f) => l.reduce((m, e) => ((m[f(e)] ||= []).push(e), m), {});
      return {
        totals: { spins: sp.length, stake: sum(sp, 'stake'), win: sum(sp, 'win'), players: uniq(sp), credits: sum(ev.filter(e => e.kind === 'credit'), 'amount'), deposits: sum(ev.filter(e => e.kind === 'deposit'), 'amount'), withdrawals: sum(ev.filter(e => e.kind === 'withdrawal'), 'amount'), bonus: sum(ev.filter(e => ['bonus', 'wheel', 'mission'].includes(e.kind)), 'amount'), jackpots: sum(ev.filter(e => e.kind === 'jackpot'), 'amount'), registrations: ev.filter(e => e.kind === 'register').length },
        days: Object.entries(group(ev, e => e.at.slice(0, 10))).sort().map(([day, l]) => { const s = l.filter(e => e.kind === 'spin'); return { day, spins: s.length, stake: sum(s, 'stake'), win: sum(s, 'win'), players: uniq(s), registrations: l.filter(e => e.kind === 'register').length }; }),
        games: Object.entries(group(sp.filter(e => e.game), e => e.game)).map(([game, l]) => ({ game, spins: l.length, stake: sum(l, 'stake'), win: sum(l, 'win'), players: uniq(l) })).sort((x, y) => y.spins - x.spins),
        top_players: Object.entries(group(sp, e => e.username)).map(([username, l]) => ({ username, spins: l.length, stake: sum(l, 'stake'), win: sum(l, 'win') })).sort((x, y) => y.stake - x.stake).slice(0, 20),
        player_count: Object.values(S.docs).filter(d => d.col === 'player').length
      };
    }
    case 'dep_decide': {
      // same rules as the SQL op: one synchronous step here, so it is atomic for the local store
      const dk = k('dep', a.id), D = S.docs[dk]; if (!D) throw new Refused('not_found');
      const dep = structuredClone(D.data), st = dep.status, act = a.action; let nxt, ref = '';
      S.payrefs ||= {};
      if (act === 'approve') {
        if (st !== 'review') throw new Refused('state', st);
        ref = String(a.pay_ref || '').trim().toUpperCase(); if (!ref) throw new Refused('pay_ref_required');
        if (S.payrefs[ref]) throw new Refused('pay_ref_used', S.payrefs[ref].dep);
        nxt = 'approved';
      } else if (act === 'clarify') { if (st !== 'review') throw new Refused('state', st); nxt = 'clarify'; }
      else if (act === 'reject') { if (!['awaiting', 'review', 'clarify'].includes(st)) throw new Refused('state', st); nxt = 'rejected'; }
      else throw new Refused('bad_action');
      const cents = Number(dep.cents); if (!(cents > 0)) throw new Refused('bad_amount');
      const pk = k('player', dep.username), P = S.docs[pk]; if (!P) throw new Refused('no_player');
      const pl = structuredClone(P.data);
      if (nxt === 'approved') { S.payrefs[ref] = { dep: a.id, at: iso(), admin: a.admin }; const c0 = Number(pl.cash || 0), r0 = Math.max(0, Math.min(Number(pl.real || 0), c0)); pl.real = Math.round(r0 * 100 + cents) / 100; pl.cash = Math.round((c0 * 100) + cents) / 100; pl.credits = [...(pl.credits || []), { at: a.at, amount: cents / 100, dep: a.id }]; }
      if ((nxt === 'approved' || nxt === 'rejected') && pl.depOpen === a.id) pl.depOpen = null;
      if (a.player_note) pl.notes = [a.player_note, ...(pl.notes || [])].slice(0, 60);
      P.data = pl; P.version++; P.updated_at = iso();
      dep.status = nxt; dep.history = [...(dep.history || []), { at: a.at, by: a.admin, role: a.role, from: st, to: nxt, note: a.note || '', payRef: ref || null }]; dep.updated = a.at;
      if (nxt === 'approved') Object.assign(dep, { payRef: ref, decidedBy: a.admin, decidedAt: a.at, creditedCents: cents });
      if (nxt === 'rejected') Object.assign(dep, { reason: a.note, decidedBy: a.admin, decidedAt: a.at });
      if (nxt === 'clarify') dep.question = a.note;
      D.data = dep; D.version++; D.updated_at = iso();
      if (nxt === 'approved') S.events.push({ id: ++S.seq, at: iso(), kind: 'deposit', username: dep.username, game: null, stake: 0, win: 0, amount: cents / 100, meta: { dep: a.id, payRef: ref, admin: a.admin, cents } });
      S.audit.push({ id: ++S.seq, at: iso(), admin: a.admin, role: a.role, action: 'deposit_' + act, target: a.id, detail: { player: dep.username, from: st, to: nxt, cents, note: a.note || '', payRef: ref || null } });
      persist(); return { dep: structuredClone(dep), cash: pl.cash };
    }
    case 'wd_create': {
      const pk = k('player', a.username), P = S.docs[pk]; if (!P) throw new Refused('no_player');
      const W = S.docs[k('wd', a.id)];
      if (W) { if (W.data.username !== a.username) throw new Refused('not_found'); return { wd: structuredClone(W.data), again: true, player: structuredClone(P.data) }; }
      const pl = structuredClone(P.data); if (pl.status === 'blocked') throw new Refused('blocked');
      const cents = Number(a.cents); if (!(cents > 0)) throw new Refused('bad_amount');
      const c0 = Number(pl.cash || 0), r0 = Math.max(0, Math.min(Number(pl.real || 0), c0)), elig = Math.floor(r0 * 100 + 1e-6);
      if (cents > elig) throw new Refused('insufficient', String(elig));
      pl.cash = Math.round(c0 * 100 - cents) / 100; pl.real = Math.round(r0 * 100 - cents) / 100; pl.reserved = Math.round(Number(pl.reserved || 0) * 100 + cents) / 100;
      P.data = pl; P.version++; P.updated_at = iso();
      S.docs[k('wd', a.id)] = { col: 'wd', id: a.id, data: structuredClone(a.doc), version: 1, created_at: iso(), updated_at: iso() };
      persist(); return { wd: structuredClone(a.doc), player: structuredClone(pl) };
    }
    case 'wd_decide': {
      const D = S.docs[k('wd', a.id)]; if (!D) throw new Refused('not_found');
      const w = structuredClone(D.data), st = w.status, act = a.action; let nxt, ref = '';
      S.payrefs ||= {};
      if (act === 'approve') { if (st !== 'pending') throw new Refused('state', st); nxt = 'approved'; }
      else if (act === 'reject') { if (!['pending', 'approved'].includes(st)) throw new Refused('state', st); nxt = 'rejected'; }
      else if (act === 'paid') {
        if (st !== 'approved') throw new Refused('state', st);
        ref = String(a.pay_ref || '').trim().toUpperCase(); if (!ref) throw new Refused('pay_ref_required');
        if (S.payrefs['OUT:' + ref]) throw new Refused('pay_ref_used', S.payrefs['OUT:' + ref].dep.slice(2));
        nxt = 'paid';
      } else throw new Refused('bad_action');
      const cents = Number(w.cents), P = S.docs[k('player', w.username)]; if (!P) throw new Refused('no_player');
      const pl = structuredClone(P.data), res = Number(pl.reserved || 0);
      if (nxt === 'rejected' || nxt === 'paid') { if (res * 100 + 1e-6 < cents) throw new Refused('reserve_mismatch'); pl.reserved = Math.round(res * 100 - cents) / 100; }
      if (nxt === 'rejected') { const c0 = Number(pl.cash || 0), r0 = Math.max(0, Math.min(Number(pl.real || 0), c0)); pl.cash = Math.round(c0 * 100 + cents) / 100; pl.real = Math.round(r0 * 100 + cents) / 100; }
      if (nxt === 'paid') S.payrefs['OUT:' + ref] = { dep: 'W:' + a.id, at: iso(), admin: a.admin };
      if (a.player_note) pl.notes = [a.player_note, ...(pl.notes || [])].slice(0, 60);
      P.data = pl; P.version++; P.updated_at = iso();
      w.status = nxt; w.history = [...(w.history || []), { at: a.at, by: a.admin, role: a.role, from: st, to: nxt, note: a.note || '', payRef: ref || null }]; w.updated = a.at;
      if (nxt === 'approved') Object.assign(w, { approvedBy: a.admin, approvedAt: a.at });
      if (nxt === 'rejected') Object.assign(w, { reason: a.note, decidedBy: a.admin, decidedAt: a.at });
      if (nxt === 'paid') Object.assign(w, { payRef: ref, paidBy: a.admin, paidAt: a.at });
      D.data = w; D.version++; D.updated_at = iso();
      if (nxt === 'paid') S.events.push({ id: ++S.seq, at: iso(), kind: 'withdrawal', username: w.username, game: null, stake: 0, win: 0, amount: cents / 100, meta: { wd: a.id, payRef: ref, admin: a.admin, cents, net: w.netCents, fee: w.feeCents } });
      S.audit.push({ id: ++S.seq, at: iso(), admin: a.admin, role: a.role, action: 'withdrawal_' + act, target: a.id, detail: { player: w.username, from: st, to: nxt, cents, note: a.note || '', payRef: ref || null } });
      persist(); return { wd: structuredClone(w), player: structuredClone(pl) };
    }
    case 'audit_add': S.audit.push({ id: ++S.seq, at: iso(), detail: {}, ...a }); persist(); return true;
    case 'audit': return S.audit.filter(t => (!a.admin || t.admin === a.admin) && (!a.target || t.target === a.target) && (!a.before || t.id < a.before)).slice(-(a.limit || 100)).reverse();
  }
  throw new Error('unknown op ' + op);
}

// VGD_LOCAL_LAG (tests only): every local storage call waits that many ms, like a network round trip
const LAG = Number(process.env.VGD_LOCAL_LAG) || 0;
const localCall = async (op, args) => { const t0 = Date.now(); if (LAG) await new Promise(r => setTimeout(r, LAG)); try { return local(op, structuredClone(args)); } finally { CALLS.push({ at: t0, ms: Date.now() - t0, op: op + (args?.col ? ':' + args.col : '') }); if (CALLS.length > 80) CALLS.splice(0, CALLS.length - 80); } };
export const call = (op, args = {}) => REMOTE ? remote(op, args) : localCall(op, args);

export const getDoc = (col, id) => call('get', { col, id });
export const putDoc = (col, id, data, opts = {}) => call('put', { col, id, data, ...opts });
export const delDoc = (col, id) => call('del', { col, id });

// Several documents read, changed and written together (all or nothing). keys: [[col, id], …];
// fn(datas[]) mutates (null = missing; return { create: [i…] } is implied by a non-null value for a missing doc).
// r37.19: when many players change the same table at the same moment, each one that lost the race waits a short random time before
// the next try, so they do not all meet again (measured with 100 players: tests/load-crowd.mjs)
export const apart = i => new Promise(r => setTimeout(r, Math.random() * 18 * (i + 1)));
export async function updateMany(keys, fn) {
  for (let i = 0; i < 12; i++) {
    const ds = await Promise.all(keys.map(([c, id]) => getDoc(c, id)));
    const datas = ds.map(d => d ? d.data : null);
    const out = await fn(datas);
    if (out && out.abort) return out;
    const docs = keys.map(([col, id], j) => datas[j] == null ? null : ({ col, id, data: datas[j], ...(ds[j] ? { if_version: ds[j].version } : { create: true }) })).filter(Boolean);
    try { await call('put_many', { docs }); return { datas, out }; } catch (e) { if (!(e instanceof Conflict)) throw e; await apart(i); }
  }
  throw new Error('Busy, please try again.');
}
// Read-modify-write with optimistic concurrency. fn(data) mutates and may return a value.
// first: a read of the same document already on its way (used for the first try; the version check still guards the write)
export async function update(col, id, fn, { create, first } = {}) {
  for (let i = 0; i < 10; i++) {
    const d = await ((!i && first) || getDoc(col, id));
    if (!d && !create) return { missing: true };
    const data = d ? d.data : create();
    const out = await fn(data);
    if (out && out.abort) return out;
    try {
      if (d) await putDoc(col, id, data, { if_version: d.version }); else await putDoc(col, id, data, { create: true });
      return { data, out };
    } catch (e) { if (!(e instanceof Conflict)) throw e; await apart(i); }
  }
  throw new Error('Busy, please try again.');
}
