import zlib from 'node:zlib';
// Local test server: static files + /api/* handlers (local JSON store).
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const ROOT = process.argv[2], PORT = +process.argv[3] || 8765;
process.env.VGD_LOCAL_FILE = process.env.VGD_LOCAL_FILE || '/tmp/vgd-local.json';
const API_ROOT = process.argv[4] || ROOT;
const handlers = {};
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const ZC = new Map();   // compressed copies (VG_GZIP)
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname.startsWith('/api/')) {
    const name = u.pathname.slice(5);
    if (name.startsWith('_') || !/^[a-z0-9-]+$/i.test(name)) { res.statusCode = 404; return res.end('nf'); }   // like the real host: files starting with _ are helpers, never routes
    try { handlers[name] ||= (await import(path.join(API_ROOT, 'api', name + '.js'))).default; } catch { res.statusCode = 404; return res.end('nf'); }
    const chunks = []; for await (const c of req) chunks.push(c);
    req.body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : {};
    return handlers[name](req, res);
  }
  let f = path.join(ROOT, decodeURIComponent(u.pathname)); if (f.endsWith('/')) f += 'index.html';
  fs.readFile(f, (e, d) => { if (e) { res.statusCode = 404; return res.end('nf'); } res.setHeader('Content-Type', types[path.extname(f)] || 'application/octet-stream');
    // VG_GZIP=1: compress text like the real host does (for the load-time test)
    if (process.env.VG_GZIP && /\.(js|css|html|json|webmanifest|svg)$/.test(f)) { const br = /\bbr\b/.test(req.headers['accept-encoding'] || ''); res.setHeader('Content-Encoding', br ? 'br' : 'gzip'); res.setHeader('Vary', 'Accept-Encoding'); const key = (br ? 'br:' : 'gz:') + f + ':' + d.length; let z = ZC.get(key); if (!z) ZC.set(key, z = br ? zlib.brotliCompressSync(d, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 6 } }) : zlib.gzipSync(d)); return res.end(z); }
    res.end(d); });
}).listen(PORT, () => console.log('on', PORT));
