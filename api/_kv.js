// Storage for api/club.js, with the calls it already used from @vercel/blob: get, put, head, list, BlobNotFoundError.
// Records (accounts, balances, jackpot, settings) live in Supabase, in the private schema "vegas",
// reached only through the vegas_kv_* functions, which check VEGAS_KV_SECRET.
// A record that is not in Supabase yet is read once from the old Vercel Blob store and copied over,
// so accounts move by themselves once that store works again. Without the Supabase variables
// (local tests) every call goes straight to @vercel/blob.
import * as blob from '@vercel/blob';

const BASE = process.env.VEGAS_SUPABASE_URL, KEY = process.env.VEGAS_SUPABASE_KEY, SECRET = process.env.VEGAS_KV_SECRET;
const ON = !!(BASE && KEY && SECRET);
const LEGACY = !!process.env.BLOB_READ_WRITE_TOKEN && process.env.VEGAS_BLOB_FALLBACK !== 'off';
let legacyPause = 0; // after an error from the old store, leave it alone for a minute

class NotFound extends Error {
  constructor() { super('The requested blob does not exist'); this.name = 'BlobNotFoundError'; }
}
export const BlobNotFoundError = ON ? NotFound : blob.BlobNotFoundError;

async function rpc(fn, args) {
  const r = await fetch(BASE.replace(/\/$/, '') + '/rest/v1/rpc/' + fn, {
    method: 'POST',
    headers: { apikey: KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_secret: SECRET, ...args })
  });
  const text = await r.text();
  if (!r.ok) {
    let msg = text; try { msg = JSON.parse(text).message || text; } catch {}
    const e = new Error(msg);
    e.name = /precondition/i.test(msg) ? 'BlobPreconditionFailedError' : /already exists/i.test(msg) ? 'BlobAlreadyExistsError' : 'StorageError';
    throw e;
  }
  return text ? JSON.parse(text) : null;
}

async function fromLegacy(key) {
  if (!LEGACY || Date.now() < legacyPause) return null;
  try {
    const b = await blob.get(key, { access: 'private', useCache: false });
    return b ? await new Response(b.stream).text() : null;
  } catch (e) {
    if (!(e instanceof blob.BlobNotFoundError)) legacyPause = Date.now() + 60000;
    return null;
  }
}

async function row(key) {
  const rows = await rpc('vegas_kv_get', { p_key: key });
  if (rows?.[0]) return rows[0];
  const old = await fromLegacy(key);
  if (old == null) return null;
  try { await rpc('vegas_kv_put', { p_key: key, p_value: old, p_create: true }); }
  catch (e) { if (e.name !== 'BlobAlreadyExistsError') throw e; }
  return (await rpc('vegas_kv_get', { p_key: key }))?.[0] || null;
}

export async function head(key, opts) {
  if (!ON) return blob.head(key, opts);
  const r = await row(key);
  if (!r) throw new NotFound();
  return { pathname: key, etag: String(r.version) };
}

export async function get(key, opts) {
  if (!ON) return blob.get(key, opts);
  const r = await row(key);
  return r ? { stream: r.value, blob: { pathname: key, etag: String(r.version) } } : null;
}

export async function put(key, body, opts = {}) {
  if (!ON) return blob.put(key, body, opts);
  const version = await rpc('vegas_kv_put', {
    p_key: key, p_value: String(body),
    p_if_version: opts.ifMatch != null ? Number(opts.ifMatch) : null,
    p_create: !opts.allowOverwrite
  });
  return { pathname: key, etag: String(version) };
}

export async function list(opts = {}) {
  if (!ON) return blob.list(opts);
  const prefix = opts.prefix || '', keys = new Set();
  for (let after = null; ;) {
    const page = await rpc('vegas_kv_list', { p_prefix: prefix, p_after: after, p_limit: 5000 });
    page.forEach(r => keys.add(r.key));
    if (page.length < 5000) break;
    after = page[page.length - 1].key;
  }
  if (LEGACY && Date.now() >= legacyPause) {
    try {
      let cursor;
      do {
        const o = await blob.list({ prefix, cursor, limit: 1000 });
        o.blobs.forEach(b => keys.add(b.pathname));
        cursor = o.hasMore ? o.cursor : null;
      } while (cursor && keys.size < 20000);
    } catch { legacyPause = Date.now() + 60000; }
  }
  return { blobs: [...keys].sort().map(pathname => ({ pathname })), hasMore: false, cursor: undefined };
}
