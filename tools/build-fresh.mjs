// Build local curat: scripturile de build modifică fișierele pe loc (pe Vercel fiecare build pornește
// de la sursa neatinsă). Aici sursa se copiază întâi în .build/ și build-ul rulează acolo,
// așa că poți edita sursa și reconstrui de câte ori vrei.
import {cpSync,rmSync,symlinkSync,readFileSync,readdirSync,mkdirSync} from 'node:fs';
import {execSync} from 'node:child_process';
import {resolve} from 'node:path';
const root=process.cwd(),out=resolve(root,'.build');
const skip=new Set(['node_modules','.build','.blobdata','.git','.vercel']);
rmSync(out,{recursive:true,force:true});
mkdirSync(out);
for(const name of readdirSync(root))if(!skip.has(name))cpSync(resolve(root,name),resolve(out,name),{recursive:true});
symlinkSync(resolve(root,'node_modules'),resolve(out,'node_modules'),'junction');
const cmd=JSON.parse(readFileSync(resolve(root,'vercel.json'),'utf8')).buildCommand;
execSync(cmd,{cwd:out,stdio:'inherit'});
console.log('Gata: site-ul construit este în .build/public. Pornește-l cu: npm run dev');
