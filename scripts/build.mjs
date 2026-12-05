import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { build } from 'vite';
import { buildSync } from 'esbuild';
import { slugs as allSlugs, originalCount } from '../public/catalog.js';

const slugs=allSlugs.slice(0,originalCount);
const revision = 'e4d379ccd701df2c7a39db330089ad538f520258';
const root = resolve('.collection');
if (!existsSync(root)) {
  mkdirSync(root);
  execFileSync('curl', ['-fsSL','--retry','3','-o','.collection/source.tar.gz',
    'https://codeload.github.com/Z1000k/open-source-slots/tar.gz/' + revision]);
  execFileSync('tar', ['-xzf','.collection/source.tar.gz','-C',root,'--strip-components=1']);
}
mkdirSync('public/credits', {recursive:true});
for (const file of ['LICENSE','LICENSE-ART.md']) cpSync(root+'/'+file,'public/credits/'+file);
cpSync(root+'/tiles','public/tiles',{recursive:true});
let engines = '';
for (const [index,slug] of slugs.entries()) {
  const dir = root + '/' + slug;
  for (const name of ['LICENSE-slotopol','slotopol/LICENSE']) if (existsSync(dir+'/'+name)) cpSync(dir+'/'+name,'public/credits/'+slug+'.txt');
  const wallet = dir+'/src/game/wallet.ts';
  let source = readFileSync(wallet,'utf8');
  source = source.replace("window.location.pathname.startsWith('/play/');","window.location.pathname.startsWith('/play/') && !new URLSearchParams(location.search).has('demo');")
    .replace("window.location.href = '/login/';","window.parent.postMessage({type:'club:login'},location.origin);");
  writeFileSync(wallet,source);
  await build({root:dir,configFile:false,base:'/play/'+slug+'/',logLevel:'error',
    build:{outDir:resolve('public/play',slug),emptyOutDir:true,target:'es2022'}});
  engines += 'import {playRound as game'+index+'} from "./.collection/'+slug+'/src/engine/round.ts";\n';
}
engines += 'import {nightRound} from "./scripts/night-math.js";import {nights} from "./public/nights.js";\n';
engines += 'import {karmaRound,prismRound} from "./scripts/arcade-math.js";\n';
engines += 'import {atlasRound} from "./scripts/atlas-math.js";import {atlas} from "./public/atlas.js";\n';
engines += 'export const engines = ['+slugs.map((_,i)=>'game'+i).join(',')+',...nights.map(config=>rng=>nightRound(config,rng)),karmaRound,prismRound,...atlas.map((_,i)=>rng=>atlasRound(i,rng))];';
mkdirSync('lib',{recursive:true});
buildSync({stdin:{contents:engines,resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',outfile:'lib/engines.js'});
