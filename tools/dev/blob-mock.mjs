// Local stand-in for @vercel/blob, used only by the dev server.
import {mkdirSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname,join} from 'node:path';
const root=process.env.BLOB_DIR||(process.cwd()+'/.blobdata');
const file=p=>join(root,p);
const LAT=+process.env.BLOB_LAT||0;const lag=()=>LAT?new Promise(r=>setTimeout(r,LAT)):0;
const etagOf=s=>'"'+createHash('md5').update(s).digest('hex')+'"';
export class BlobNotFoundError extends Error{constructor(){super('Blob not found');this.name='BlobNotFoundError'}}
export class BlobPreconditionFailedError extends Error{constructor(){super('Precondition failed');this.name='BlobPreconditionFailedError'}}
export async function head(path){
 await lag();
 if(!existsSync(file(path)))throw new BlobNotFoundError();
 return {etag:etagOf(readFileSync(file(path),'utf8')),pathname:path};
}
export async function get(path){
 await lag();
 if(!existsSync(file(path)))return null;
 const body=readFileSync(file(path),'utf8');
 return {stream:new Response(body).body,blob:{etag:process.env.BLOB_WEAK?'W/"zz'+etagOf(body).slice(1):etagOf(body),pathname:path}};
}
export async function put(path,body,opts={}){
 await lag();
 const exists=existsSync(file(path));
 if(exists&&!opts.allowOverwrite)throw Object.assign(new Error('Blob already exists'),{name:'BlobError'});
 if(opts.ifMatch){
  if(!exists||etagOf(readFileSync(file(path),'utf8'))!==opts.ifMatch)throw new BlobPreconditionFailedError();
 }
 mkdirSync(dirname(file(path)),{recursive:true});
 writeFileSync(file(path),body);
 return {pathname:path,etag:etagOf(body)};
}
export async function list({prefix='',cursor,limit=1000}={}){
 const {readdirSync,statSync}=await import('node:fs');
 const walk=d=>{try{return readdirSync(d).flatMap(n=>{const p=join(d,n);return statSync(p).isDirectory()?walk(p):[p]})}catch{return []}};
 const all=walk(root).map(p=>p.slice(root.length+1)).filter(p=>p.startsWith(prefix)).sort();
 const start=cursor?+cursor:0,page=all.slice(start,start+limit);
 return {blobs:page.map(pathname=>({pathname})),hasMore:start+limit<all.length,cursor:String(start+limit)};
}
