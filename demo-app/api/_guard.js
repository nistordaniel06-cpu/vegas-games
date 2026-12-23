// r36.93 Sign-in protection: limits on wrong passwords, a request limit, known devices and the authenticator code (TOTP).
// Counters live next to the sessions (collection 'sess', kind 'guard'), so the existing clean-up removes them when they
// expire. No IP address, device id or authenticator key is ever stored in the clear.
import crypto from 'node:crypto';
import { Fail, getDoc, update, delDoc, now, devLabel, safeEq, hashPw, randHex } from './_core.js';
import { REMOTE } from './_db.js';

const PEPPER = process.env.VGD_SECRET || 'local-tests';
const mac = s => crypto.createHmac('sha256', PEPPER).update('guard:' + s).digest('hex').slice(0, 32);
const ON = REMOTE || process.env.VGD_LIMITS === '1';   // request and sign-up limits are off in local tests unless asked for
// the address set by the platform itself; never the part of a header that the caller can write
export const ipOf = req => mac('ip:' + (req.headers['x-real-ip'] || req.socket?.remoteAddress || 'none'));
export const deviceOf = b => /^[a-f0-9]{32}$/.test(b?.did || '') ? mac('dev:' + b.did) : null;

// ---------- wrong passwords ----------
export const LOCK = { tries: 5, minutes: 15, ipTries: 30, accountTries: 60 };
const WIN = LOCK.minutes * 60e3; export const gid = s => 'guard:' + mac(s);
// The try is counted BEFORE the password is checked, so many guesses sent at once can't slip under the limit.
export async function take(key, max) {
  let left = 0;
  const r = await update('sess', key, d => {
    if (d.exp < now()) { d.n = 0; d.exp = now() + WIN; }
    if (d.n >= max) { left = d.exp - now(); return { abort: true }; }
    d.n++; if (d.n >= max) d.exp = now() + WIN;
  }, { create: () => ({ kind: 'guard', n: 0, exp: now() + WIN }) });
  return r.abort ? { wait: left } : { n: r.data.n, last: r.data.n >= max };
}
const wait = ms => { const m = Math.max(1, Math.ceil(ms / 60e3)); return new Fail(`Too many wrong attempts. Try again in ${m} minute${m === 1 ? '' : 's'}.`, 429, { code: 'locked', p: { m } }); };
// Runs check() (→ true when the secret was right). Limits: 5 per account and connection, 30 per connection over all
// accounts, 60 per account over all connections; the last one never stops a device the owner already used.
export async function guarded(req, kind, id, check, { known = false, onLock } = {}) {
  const ip = ipOf(req), K = [gid(`${kind}|${id}|${ip}`), gid(`${kind}|${ip}`), gid(`${kind}|${id}`)];
  const T = await Promise.all([take(K[0], LOCK.tries), take(K[1], LOCK.ipTries), known ? {} : take(K[2], LOCK.accountTries)]);
  const stop = T.find(x => x.wait != null); if (stop) throw wait(stop.wait);
  const res = await check();
  // 'more' = right so far, a second secret is still missing: the try is given back, the count of wrong ones stays
  if (res === 'more') { await Promise.all(K.map((k, i) => i === 2 && known ? null : update('sess', k, d => { d.n = Math.max(0, d.n - 1); }))).catch(() => {}); return true; }
  if (res) {
    // a right answer clears this account's own counter and gives the shared ones their try back
    await Promise.all([delDoc('sess', K[0]), ...K.slice(1).map((k, i) => i === 1 && known ? null : update('sess', k, d => { d.n = Math.max(0, d.n - 1); }))]).catch(() => {});
    return true;
  }
  if (T[0].last) await Promise.resolve(onLock?.()).catch(() => {});
  return false;
}
// the same work for a name that does not exist, so the answer time does not tell which names are real
export const checkPass = async (d, pw) => { const ok = safeEq(await hashPw(String(pw || '').slice(0, 200), d?.salt || 'no-such-account'), d?.pass || 'x'); return ok && !!d; };

// ---------- sign-ups per connection ----------
export async function signupLimit(req) {
  if (!ON) return;
  const r = await take(gid('signup|' + ipOf(req)), 20); if (r.wait != null) throw new Fail('Too many new accounts from this connection. Please try again later.', 429, { code: 'slow' });
}

// ---------- request limit (per server instance, in memory: adds no waiting time to a round) ----------
const B = new Map();
export function throttle(req, cls = 'play', rate = 20, burst = 60) {
  if (!ON) return;
  const k = cls + '|' + ((req.headers.authorization || '').slice(-64) || ipOf(req)), t = now(), b = B.get(k) || { v: burst, t };
  b.v = Math.min(burst, b.v + (t - b.t) / 1000 * rate); b.t = t;
  if (B.size > 5000) for (const [x, y] of B) if (t - y.t > 60e3 || B.size > 9000) B.delete(x);
  B.set(k, b);
  if (b.v < 1) throw new Fail('Too many requests. Please slow down.', 429, { code: 'slow' });
  b.v--;
}

// ---------- known devices ----------
// → true when this device is new for an account that already has known ones. a.devs: [{ h, label, first, last }]
export function seeDevice(a, req, b) {
  const h = deviceOf(b), had = (a.devs || []).length > 0, list = a.devs ||= [];
  const x = h && list.find(d => d.h === h);
  if (x) { x.last = now(); x.label = devLabel(req); return false; }
  if (h) { list.unshift({ h, label: devLabel(req), first: now(), last: now() }); a.devs = list.sort((p, q) => q.last - p.last).slice(0, 20); }
  return had;
}
export const knows = (a, b) => { const h = deviceOf(b); return !!h && (a?.devs || []).some(d => d.h === h); };

// ---------- authenticator code (RFC 6238: SHA-1, 6 digits, 30 s) ----------
const A32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export const newSecret = () => [...crypto.randomBytes(32)].map(x => A32[x & 31]).join('');
const un32 = s => { let v = 0, n = 0; const o = []; for (const c of s) { v = v << 5 | A32.indexOf(c); n += 5; if (n >= 8) { n -= 8; o.push(v >> n & 255); v &= (1 << n) - 1; } } return Buffer.from(o); };
export function totp(secret, step) {
  const m = Buffer.alloc(8); m.writeBigUInt64BE(BigInt(step));
  const h = crypto.createHmac('sha1', un32(secret)).update(m).digest(), o = h[19] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0');
}
// the step a code belongs to (one step of clock difference allowed), or null; a step can be used once
export function totpStep(secret, code, last = 0) {
  const c = String(code || '').replace(/\s/g, ''); if (!/^\d{6}$/.test(c)) return null;
  const s = Math.floor(now() / 30e3); for (const x of [s, s - 1, s + 1]) if (x > last && safeEq(totp(secret, x), c)) return x;
  return null;
}
const KEY = crypto.createHash('sha256').update('totp:' + PEPPER).digest();
export const seal = s => { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', KEY, iv), e = Buffer.concat([c.update(s, 'utf8'), c.final()]); return Buffer.concat([iv, c.getAuthTag(), e]).toString('base64'); };
export const open = s => { try { const b = Buffer.from(s, 'base64'), d = crypto.createDecipheriv('aes-256-gcm', KEY, b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28)); return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8'); } catch { return ''; } };
export const newCodes = () => Array.from({ length: 10 }, () => { const s = newSecret().slice(0, 10); return s.slice(0, 5) + '-' + s.slice(5); });
export const codeHash = c => mac('code:' + String(c || '').toUpperCase().replace(/[^A-Z2-7]/g, ''));
// uses up a phone code or a recovery code of admin account a (call inside update()); → 'app' | 'recovery' | null
export function useCode(a, code) {
  const T = a.totp; if (!T?.on) return null;
  const sec = open(T.sec), s = sec && totpStep(sec, code, T.last); if (s) { T.last = s; return 'app'; }
  const h = codeHash(code), i = (T.codes || []).indexOf(h); if (i >= 0 && String(code).replace(/[^A-Za-z2-7]/g, '').length === 10) { T.codes.splice(i, 1); return 'recovery'; }
  return null;
}
