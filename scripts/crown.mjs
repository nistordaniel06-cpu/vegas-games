// Adds Vegas Crown to the Cassanova catalog. It is appended after every other game so the game indexes
// stay the same as on the server (favourites and hidden games are stored by index).
import {readFileSync,writeFileSync} from 'node:fs';
const edit=(path,fn)=>{const s=readFileSync(path,'utf8'),t=fn(s);if(t===s)throw Error('Vegas Crown: no change in '+path);writeFileSync(path,t)};
const need=(s,a,f)=>{if(s.split(a).length!==2)throw Error('Vegas Crown: anchor missing in '+f+': '+a);return s};
edit('public/arcade.js',s=>need(s,'\n];','arcade.js').replace('\n];',",\n {slug:'vegas-crown',title:'Vegas Crown',cols:5,count:11,accent:'#c8102e',tag:'Fructe clasice · 10 linii',late:true,help:'Cinci role și zece linii fixe. Coroana apare pe rolele 2, 3 și 4, se extinde pe toată rola și înlocuiește fructele. Dolarul plătește oriunde, iar trei stele pe rolele 1, 3 și 5 plătesc de 20 de ori miza. După un câștig poți dubla la cărți, roșu sau negru.'}\n];"));
const loop='for(const game of arcade){slugs.push(game.slug);games.push(game.title)}';
edit('public/catalog.js',s=>need(s,loop,'catalog.js').replace(loop,'for(const game of arcade)if(!game.late){slugs.push(game.slug);games.push(game.title)}')+'\nfor(const game of arcade)if(game.late){slugs.push(game.slug);games.push(game.title)}\n');
edit('public/index.html',s=>need(s,'</head>','index.html').replace('</head>','<link rel="stylesheet" href="/crown-shell.css"><script src="/crown-shell.js" defer></script></head>'));
const {slugs}=await import('../public/catalog.js?'+Date.now());
if(slugs.at(-1)!=='vegas-crown'||slugs.length!==51)throw Error('Vegas Crown: catalog order '+slugs.length);
console.log('Vegas Crown added to the catalog at index '+(slugs.length-1)+'.');
