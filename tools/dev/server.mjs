// Local preview that mimics the Vercel setup: static public/, /admin rewrite,
// /api/club and /api/game/:route handled by api/club.js with a file-backed Blob.
// Pornire: npm run build, apoi npm run dev (din folderul proiectului). Datele se salvează în .blobdata/.
import {register} from 'node:module';
register('./hooks.mjs',import.meta.url);
import http from 'node:http';
import {extname,join,normalize} from 'node:path';
import {readFile,stat} from 'node:fs/promises';
import {existsSync} from 'node:fs';
const project=process.env.PROJECT||(existsSync(join(process.cwd(),'.build','public'))?join(process.cwd(),'.build'):process.cwd());
process.env.ADMIN_KEY??='cheie-test-locala';
if(process.env.FAKE_WAITUNTIL)globalThis[Symbol.for('@vercel/request-context')]={get:()=>({waitUntil:p=>{p.then?.(()=>{},()=>{})}})};
const {pathToFileURL}=await import('node:url');
const {default:handler}=await import(pathToFileURL(join(project,'api','club.js')).href+'?'+Date.now());
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.json':'application/json','.woff2':'font/woff2','.woff':'font/woff','.txt':'text/plain; charset=utf-8','.mp3':'audio/mpeg','.ogg':'audio/ogg','.wav':'audio/wav'};
let drop=0,delay=0;
const server=http.createServer(async(req,res)=>{
 const url=new URL(req.url,'http://x');
 let body='';for await(const c of req)body+=c;
 if(url.pathname==='/__fault'){const v=JSON.parse(body||'{}');drop=v.drop||0;delay=v.delay||0;return res.end('ok')}
 let route=null;
 if(url.pathname.startsWith('/api/game/'))route=url.pathname.slice(10);
 if(url.pathname==='/api/club'||route){
  req.query=Object.fromEntries(url.searchParams);if(route)req.query.slotRoute=route;
  try{req.body=body?JSON.parse(body):{}}catch{req.body={}}
  const dropThis=route==='spin'&&drop>0&&(drop--,true);
  if(delay)await new Promise(r=>setTimeout(r,delay));
  res.status=c=>{res.statusCode=c;return res};
  res.json=v=>{if(dropThis){res.socket.destroy();return res}res.setHeader('Content-Type','application/json');res.end(JSON.stringify(v));return res};
  const end=res.end.bind(res);
  return handler(req,res);
 }
 let p=url.pathname==='/admin'?'/index.html':decodeURIComponent(url.pathname);
 if(p.endsWith('/'))p+='index.html';
 const f=normalize(join(project,'public',p));
 if(!f.startsWith(join(project,'public')))return res.writeHead(403).end();
 try{const s=await stat(f);if(s.isDirectory())throw 0;res.writeHead(200,{'Content-Type':types[extname(f)]||'application/octet-stream','Cache-Control':'no-store'});res.end(await readFile(f))}
 catch{res.writeHead(404).end('not found')}
});
server.listen(process.env.PORT||4173,()=>console.log('preview on http://localhost:'+(process.env.PORT||4173)));
