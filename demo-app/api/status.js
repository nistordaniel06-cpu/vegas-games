// Public status page data: GET /api/status. No personal data. Reports whether the store answers and the build in use.
import { cors, send, now } from './_core.js';
import { getDoc } from './_db.js';
export default async function handler(req, res) {
  cors(req, res, '*');
  const t0 = now(); let db = 'ok';
  try { await getDoc('cfg', 'settings'); } catch { db = 'down'; }
  res.setHeader('Cache-Control', 'no-store');
  send(res, db === 'ok' ? 200 : 503, { ok: db === 'ok', db, ms: now() - t0, at: new Date().toISOString(), build: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || 'local', env: process.env.VERCEL_ENV || 'local' });
}
