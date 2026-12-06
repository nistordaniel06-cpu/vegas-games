// Storage for the demo API. In production: Supabase project "NOVA Trade", schema vgd, through
// public.vgd_call (checks VGD_SECRET). Without those variables (local tests) an in-memory store
// with the same operations is used, saved to .localdb.json.
import fs from 'node:fs';

const BASE = process.env.VGD_SUPABASE_URL, KEY = process.env.VGD_SUPABASE_KEY, SECRET = process.env.VGD_SECRET;
export const REMOTE = !!(BASE && KEY && SECRET);

export class Conflict extends Error { constructor(m = 'precondition failed') { super(m); this.name = 'Conflict'; } }

async function remote(op, args) {
  const r = await fetch(BASE.replace(/\/$/, '') + '/rest/v1/rpc/vgd_call', {
    method: 'POST',
    headers: { apikey: KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_secret: SECRET, p_op: op, p_args: args })
  });
  const text = await r.text();
  if (!r.ok) {
    let msg = text; try { msg = JSON.parse(text).message || text; } catch {}
    if (/precondition|already exists/i.test(msg)) throw new Conflict(msg);
    throw new Error('Storage error: ' + msg);
  }
  return text ? JSON.parse(text) : null;
}

// ---------- local store (tests) ----------
const FILE = process.env.VGD_LOCAL_FILE || '.localdb.json';
let L = null;
const load = () => { if (!L) { try { L = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { L = { docs: {}, events: [], audit: [], seq: 0 }; } } return L; };
const persist = () => { try { fs.writeFileSync(FILE, JSON.stringify(L)); } catch {} };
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
    case 'del': delete S.docs[k(a.col, a.id)]; persist(); return true;
    case 'list': {
      const q = (a.q || '').toLowerCase();
      let rows = Object.values(S.docs).filter(d => d.col === a.col && (!q || d.id.includes(q) || String(d.data.email || '').toLowerCase().includes(q) || String(d.data.display || '').toLowerCase().includes(q)));
      const bal = d => (d.data.cash || 0) + (d.data.bonus || 0);
      rows.sort(a.sort === 'balance' ? (x, y) => bal(y) - bal(x) : a.sort === 'vip' ? (x, y) => (y.data.vip || 0) - (x.data.vip || 0) : a.sort === 'id' ? (x, y) => x.id.localeCompare(y.id) : a.sort === 'created' ? (x, y) => y.created_at.localeCompare(x.created_at) : (x, y) => y.updated_at.localeCompare(x.updated_at));
      const off = a.offset || 0, lim = a.limit || 50;
      return { total: rows.length, rows: rows.slice(off, off + lim).map(d => ({ id: d.id, data: structuredClone(d.data), version: d.version, created_at: d.created_at, updated_at: d.updated_at })) };
    }
    case 'expire_sessions': for (const [key, d] of Object.entries(S.docs)) if (d.col === 'sess' && d.data.exp < Date.now()) delete S.docs[key]; persist(); return true;
    case 'events_add': for (const e of a.rows) S.events.push({ id: ++S.seq, at: iso(), stake: 0, win: 0, amount: 0, meta: {}, ...e }); persist(); return true;
    case 'events': return S.events.filter(e => (!a.username || e.username === a.username) && (!a.kind || e.kind === a.kind) && (!a.game || e.game === a.game) && (!a.before || e.id < a.before)).slice(-(a.limit || 100)).reverse();
    case 'report': {
      const from = a.from ? Date.parse(a.from) : Date.now() - 14 * 864e5, to = a.to ? Date.parse(a.to) : Date.now() + 1;
      const ev = S.events.filter(e => { const t = Date.parse(e.at); return t >= from && t < to; }), sp = ev.filter(e => e.kind === 'spin');
      const sum = (l, f) => l.reduce((s, e) => s + Number(e[f] || 0), 0), uniq = l => new Set(l.map(e => e.username)).size;
      const group = (l, f) => l.reduce((m, e) => ((m[f(e)] ||= []).push(e), m), {});
      return {
        totals: { spins: sp.length, stake: sum(sp, 'stake'), win: sum(sp, 'win'), players: uniq(sp), credits: sum(ev.filter(e => e.kind === 'credit'), 'amount'), bonus: sum(ev.filter(e => ['bonus', 'wheel', 'mission'].includes(e.kind)), 'amount'), jackpots: sum(ev.filter(e => e.kind === 'jackpot'), 'amount'), registrations: ev.filter(e => e.kind === 'register').length },
        days: Object.entries(group(ev, e => e.at.slice(0, 10))).sort().map(([day, l]) => { const s = l.filter(e => e.kind === 'spin'); return { day, spins: s.length, stake: sum(s, 'stake'), win: sum(s, 'win'), players: uniq(s), registrations: l.filter(e => e.kind === 'register').length }; }),
        games: Object.entries(group(sp.filter(e => e.game), e => e.game)).map(([game, l]) => ({ game, spins: l.length, stake: sum(l, 'stake'), win: sum(l, 'win'), players: uniq(l) })).sort((x, y) => y.spins - x.spins),
        top_players: Object.entries(group(sp, e => e.username)).map(([username, l]) => ({ username, spins: l.length, stake: sum(l, 'stake'), win: sum(l, 'win') })).sort((x, y) => y.stake - x.stake).slice(0, 20),
        player_count: Object.values(S.docs).filter(d => d.col === 'player').length
      };
    }
    case 'audit_add': S.audit.push({ id: ++S.seq, at: iso(), detail: {}, ...a }); persist(); return true;
    case 'audit': return S.audit.filter(t => (!a.admin || t.admin === a.admin) && (!a.target || t.target === a.target) && (!a.before || t.id < a.before)).slice(-(a.limit || 100)).reverse();
  }
  throw new Error('unknown op ' + op);
}

export const call = (op, args = {}) => REMOTE ? remote(op, args) : Promise.resolve().then(() => local(op, structuredClone(args)));

export const getDoc = (col, id) => call('get', { col, id });
export const putDoc = (col, id, data, opts = {}) => call('put', { col, id, data, ...opts });
export const delDoc = (col, id) => call('del', { col, id });

// Read-modify-write with optimistic concurrency. fn(data) mutates and may return a value.
export async function update(col, id, fn, { create } = {}) {
  for (let i = 0; i < 6; i++) {
    const d = await getDoc(col, id);
    if (!d && !create) return { missing: true };
    const data = d ? d.data : create();
    const out = await fn(data);
    if (out && out.abort) return out;
    try {
      if (d) await putDoc(col, id, data, { if_version: d.version }); else await putDoc(col, id, data, { create: true });
      return { data, out };
    } catch (e) { if (!(e instanceof Conflict)) throw e; }
  }
  throw new Error('Busy, please try again.');
}
