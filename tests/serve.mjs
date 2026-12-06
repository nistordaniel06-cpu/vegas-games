// Local test server: static files + /api/* handlers (local JSON store).
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const ROOT = process.argv[2], PORT = +process.argv[3] || 8765;
process.env.VGD_LOCAL_FILE = process.env.VGD_LOCAL_FILE || '/tmp/vgd-local.json';
const API_ROOT = process.argv[4] || ROOT;
const handlers = {};
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname.startsWith('/api/')) {
    const name = u.pathname.slice(5);
    handlers[name] ||= (await import(path.join(API_ROOT, 'api', name + '.js'))).default;
    const chunks = []; for await (const c of req) chunks.push(c);
    req.body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : {};
    return handlers[name](req, res);
  }
  let f = path.join(ROOT, decodeURIComponent(u.pathname)); if (f.endsWith('/')) f += 'index.html';
  fs.readFile(f, (e, d) => { if (e) { res.statusCode = 404; return res.end('nf'); } res.setHeader('Content-Type', types[path.extname(f)] || 'application/octet-stream'); res.end(d); });
}).listen(PORT, () => console.log('on', PORT));
