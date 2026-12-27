// r37.20 GET /api/cover?g=<game>&v=<version>: a cover the owner uploaded from the admin (Games → Cover). Public picture, no
// personal data. Only pictures checked at upload are stored; the address changes with every new picture, so it is kept for a year.
import { getDoc } from './_db.js';
export default async function handler(req, res) {
  const g = String(new URL(req.url, 'http://x').searchParams.get('g') || ''), none = () => { res.statusCode = 404; res.setHeader('Cache-Control', 'no-store'); res.end('not found'); };
  if (req.method !== 'GET' || !/^(t:|n:)?[a-z0-9-]{2,60}$/.test(g)) return none();
  let d; try { d = await getDoc('cover', g); } catch { return none(); } if (!d?.data?.b64) return none();
  res.statusCode = 200; res.setHeader('Content-Type', d.data.type === 'image/webp' ? 'image/webp' : 'image/jpeg'); res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable'); res.end(Buffer.from(d.data.b64, 'base64'));
}
