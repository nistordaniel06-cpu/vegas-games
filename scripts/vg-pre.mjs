// Runs before scripts/update.mjs. Adds the list of paying lines to each round of the HTML reel engines
// (Nights and Atlas). scripts/vg-site.mjs then lets the game page announce them, so they can be shown one after another.
// Outcomes, pays and odds are unchanged: the existing totals are computed exactly as before.
import {readFileSync,writeFileSync} from 'node:fs';
const patch=(f,list)=>{let s=readFileSync(f,'utf8');for(const [a,b] of list){if(s.includes(b))continue;const n=s.split(a).length-1;if(n!==1)throw Error('vg-pre: '+f+' match '+n+' for '+a.slice(0,70));s=s.replace(a,()=>b)}writeFileSync(f,s)};
patch('scripts/night-math.js',[
 ['  let units=0;\n  const hits=new Set();','  let units=0;\n  const hits=new Set(),wins=[];'],
 ['   if(length>=3){\n    units+=([0,0,0,2,8,27][length])*(face<0?6:2+face);','   if(length>=3){\n    const u=([0,0,0,2,8,27][length])*(face<0?6:2+face);units+=u;\n    wins.push({n:paths.indexOf(path)+1,path,cells:path.slice(0,length),pay:Math.round(100*u*mult/config.lines)/100});'],
 ['return {grid,hits:[...hits],pay:Math.round(100*units*mult/config.lines)/100};','return {grid,hits:[...hits],pay:Math.round(100*units*mult/config.lines)/100,lines:wins};']
]);
patch('scripts/atlas-math.js',[
 ['let units=0;const hits=new Set();','let units=0;const hits=new Set(),wins=[];let ln=0;'],
 ['units+=result.best;result.hits.forEach(i=>hits.add(i));','ln++;units+=result.best;result.hits.forEach(i=>hits.add(i));if(result.best)wins.push({n:ln,path:line.map((row,col)=>row*5+col),cells:result.hits,best:result.best});'],
 ['multiplier:multiplier*boost};','multiplier:multiplier*boost,lines:wins.map(w=>({n:w.n,path:w.path,cells:w.cells,pay:Math.round(w.best*multiplier*boost*100/lines.length)/100}))};']
]);
patch('scripts/arcade-math.js',[
 [' const hits=new Set();let pay=0;\n for(const line of [[0,1,2],[3,4,5],[6,7,8],[0,4,8],[6,4,2]]){',' const hits=new Set(),lines=[];let pay=0,ln=0;\n for(const line of [[0,1,2],[3,4,5],[6,7,8],[0,4,8],[6,4,2]]){ln++;'],
 ['  const win=calc_line(...line.map(i=>grid[i]));if(win){pay+=win;line.forEach(i=>hits.add(i))}','  const win=calc_line(...line.map(i=>grid[i]));if(win){pay+=win;line.forEach(i=>hits.add(i));lines.push({n:ln,path:line,cells:line,pay:Math.round(win/5*100)/100})}'],
 [' return {base:{grid,hits:[...hits],pay},free:[],hold:[],totalWin:pay};',' return {base:{grid,hits:[...hits],pay,lines},free:[],hold:[],totalWin:pay};'],
 [' let pay=0;const hits=[];',' let pay=0;const hits=[],lines=[];'],
 ['  if(cells.length>=4){pay+=[1,3,9,18,36,72,144,288,576][cells.length-4];hits.push(...cells)}','  if(cells.length>=4){pay+=[1,3,9,18,36,72,144,288,576][cells.length-4];hits.push(...cells);lines.push({n:id+1,cells,pay:[1,3,9,18,36,72,144,288,576][cells.length-4]})}'],
 [' return {base:{grid,hits,pay},free:[],hold:[],totalWin:pay};',' return {base:{grid,hits,pay,lines},free:[],hold:[],totalWin:pay};']
]);
console.log('Vegas Games line display prepared.');
// Rules data for the help pages of the HTML reel games: Atlas pay tables and lines, Nights line shapes.
{
 const {pathToFileURL}=await import('node:url');const {resolve}=await import('node:path');
 const {atlas}=await import(pathToFileURL(resolve('public/atlas.js')).href);
 const tables=JSON.parse(readFileSync('scripts/atlas-data.json','utf8'));
 const night=readFileSync('scripts/night-math.js','utf8');
 const shapes=JSON.parse((/const shapes=(\[[^\]]*\])/.exec(night)||[])[1].replace(/'/g,'"'));
 const out={atlas:Object.fromEntries(atlas.map((g,i)=>[g.slug,{pay:tables[i].pay,lines:tables[i].lines}])),nights:{shapes}};
 writeFileSync('public/vg-rules.json',JSON.stringify(out));
 console.log('Rules data for '+atlas.length+' Atlas games and '+shapes.length+' Nights lines.');
}
