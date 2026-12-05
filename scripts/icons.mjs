// Vegas Games branding, applied at the end of the Vercel build:
// every logo and app icon is made from public/brand/vegas.avif, and the brand name is swapped in the built pages.
import sharp from 'sharp';
import {readdirSync,readFileSync,writeFileSync,statSync} from 'node:fs';
import {join,extname} from 'node:path';
await import('./vgpatch.mjs');
const dir='public/brand/',bg='#0B0A0C',master=dir+'vegas.avif';

await sharp(master).resize({width:540}).webp({quality:86}).toFile(dir+'logo.webp');
await sharp(master).resize({width:240}).webp({quality:86}).toFile(dir+'mono.webp');
const glow=s=>Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="'+s+'" height="'+s+'"><defs><radialGradient id="g"><stop offset="0" stop-color="#7a1424" stop-opacity=".5"/><stop offset="1" stop-color="#7a1424" stop-opacity="0"/></radialGradient></defs><rect width="100%" height="100%" fill="'+bg+'"/><circle cx="50%" cy="50%" r="48%" fill="url(#g)"/></svg>');
async function square(s,out,format){
 const logo=await sharp(master).resize({width:Math.round(s*.9)}).png().toBuffer();
 const img=sharp(glow(s)).composite([{input:logo,gravity:'center'}]);
 await (format==='webp'?img.webp({quality:88}):img.png({palette:true,quality:92,effort:10})).toFile(dir+out);
}
await square(512,'app-512.png');
await square(192,'app-192.png');
await square(180,'icon.webp','webp');
const spade='<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><path fill="#fff" d="M48 8C40 25 16 37 16 57c0 11 8.5 18 18 18 5.5 0 9.8-2.4 12.3-6-1 8-4.3 14-9.8 19h23c-5.5-5-8.8-11-9.8-19 2.5 3.6 6.8 6 12.3 6 9.5 0 18-7 18-18C80 37 56 25 48 8z"/></svg>';
await sharp(Buffer.from(spade)).png().toFile(dir+'badge.png');

const swaps=[
 ['CrX Casino','Vegas Games'],['CRX CASINO','VEGAS GAMES'],['Jackpot CrX','Jackpot Vegas'],['CrX · ',''],
 ['roata CrX','roata Vegas Games'],['aplicația CrX','aplicația Vegas Games'],['Aplicația CrX','Aplicația Vegas Games'],
 ['pentru CrX.','pentru Vegas Games.'],['alt="CrX"','alt="Vegas Games"'],['<b>CrX</b>','<b>VG</b>'],['>CrX</text>','>VG</text>'],
 ['"short_name": "CrX"','"short_name": "Vegas Games"'],['content="CrX"','content="Vegas Games"'],
 ['width="360" height="179"','width="540" height="360"'],['width="160" height="59"','width="240" height="160"']
];
const types=new Set(['.html','.js','.css','.webmanifest']);
let changed=0;
const walk=d=>{for(const n of readdirSync(d)){const p=join(d,n);if(statSync(p).isDirectory()){if(n!=='node_modules')walk(p);continue}
 if(!types.has(extname(n)))continue;const s=readFileSync(p,'utf8');let t=s;for(const[a,b]of swaps)t=t.split(a).join(b);
 if(t!==s){writeFileSync(p,t);changed++}}};
walk('public');walk('api');
// Logo sizes for the wider Vegas Games artwork.
writeFileSync('public/crx.css',readFileSync('public/crx.css','utf8')+'\n.brand .logoFull{width:104px}.top{padding-top:calc(env(safe-area-inset-top) + 10px);padding-bottom:10px}.top .brand .logoFull{width:108px}.brand .logoMono{width:60px}.footLogo{width:48px}@media (max-width:440px){.top:has(.balancePill) .brand .logoFull{width:96px}}@media (max-width:899px){.top{justify-content:center}.top #account{display:none}.top .brand .logoFull,.top:has(.balancePill) .brand .logoFull{width:120px}}\n');
console.log('Vegas Games branding applied to '+changed+' files.');
