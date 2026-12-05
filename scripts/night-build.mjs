import {readFileSync,writeFileSync,mkdirSync,cpSync} from 'node:fs';
import {buildSync} from 'esbuild';
import {nights} from '../public/nights.js';
const dir='public/night-assets';
mkdirSync(dir,{recursive:true});
buildSync({entryPoints:['scripts/night-player.js'],bundle:true,format:'esm',minify:true,outfile:dir+'/player.js'});
const doubleCss=readFileSync('scripts/mobile.css','utf8').split('.cg-double{').slice(1).join('.cg-double{');
writeFileSync(dir+'/player.css',readFileSync('scripts/night.css','utf8')+'\n.cg-double{'+doubleCss);
for(const {slug,art,symbols} of nights){
 const target='public/play/'+slug;
 mkdirSync(target,{recursive:true});
 const name=slug.split('-').map(p=>p[0].toUpperCase()+p.slice(1)).join(' ');
 writeFileSync(target+'/index.html',readFileSync('scripts/night.html','utf8').replaceAll('GAME_TITLE',name));
 cpSync('public/play/'+art+'/assets/art/symbols/'+symbols[5]+'.webp','public/tiles/'+slug+'.webp');
}

const {arcade}=await import('../public/arcade.js');
const icons=JSON.parse(readFileSync('scripts/arcade-art.json','utf8'));
for(const game of arcade){
 const folder='public/arcade-art/'+game.slug;mkdirSync(folder,{recursive:true});
 icons[game.slug].forEach((data,i)=>writeFileSync(folder+'/'+i+'.webp',Buffer.from(data,'base64')));
 mkdirSync('public/play/'+game.slug,{recursive:true});
 writeFileSync('public/play/'+game.slug+'/index.html',readFileSync('scripts/night.html','utf8').replaceAll('GAME_TITLE',game.title));
 cpSync(folder+'/'+(game.slug==='karma-club'?10:2)+'.webp','public/tiles/'+game.slug+'.webp');
}
for(const name of ['karma-notice.txt','reel-notice.txt'])cpSync('scripts/'+name,'public/credits/'+name);

mkdirSync('public/fonts/dm-serif-display/files',{recursive:true});
mkdirSync('public/fonts/dm-sans/files',{recursive:true});
cpSync('node_modules/@fontsource-variable/dm-sans/wght.css','public/fonts/dm-sans/wght.css');
cpSync('node_modules/@fontsource-variable/dm-sans/LICENSE','public/fonts/dm-sans/LICENSE');
cpSync('node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2','public/fonts/dm-sans/files/dm-sans-latin-wght-normal.woff2');
cpSync('node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-ext-wght-normal.woff2','public/fonts/dm-sans/files/dm-sans-latin-ext-wght-normal.woff2');
cpSync('node_modules/@fontsource/dm-serif-display/400.css','public/fonts/dm-serif-display/400.css');
cpSync('node_modules/@fontsource/dm-serif-display/LICENSE','public/fonts/dm-serif-display/LICENSE');
cpSync('node_modules/@fontsource/dm-serif-display/files/dm-serif-display-latin-ext-400-normal.woff2','public/fonts/dm-serif-display/files/dm-serif-display-latin-ext-400-normal.woff2');
cpSync('node_modules/@fontsource/dm-serif-display/files/dm-serif-display-latin-400-normal.woff2','public/fonts/dm-serif-display/files/dm-serif-display-latin-400-normal.woff2');
cpSync('node_modules/@fontsource/dm-serif-display/files/dm-serif-display-latin-ext-400-normal.woff','public/fonts/dm-serif-display/files/dm-serif-display-latin-ext-400-normal.woff');
cpSync('node_modules/@fontsource/dm-serif-display/files/dm-serif-display-latin-400-normal.woff','public/fonts/dm-serif-display/files/dm-serif-display-latin-400-normal.woff');
