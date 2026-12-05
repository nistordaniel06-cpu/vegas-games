import {atlas} from '../public/atlas.js';
import tables from './atlas-data.json' with {type:'json'};
export function atlasRound(index,rng){
 const game=atlas[index],{strips,pay,lines}=tables[index];
 function spin(bonus){
  const stops=strips.map(strip=>Math.floor(rng.next()*strip.length));
  const grid=Array.from({length:15},(_,i)=>{const col=i%5,s=strips[col];return s[(stops[col]+Math.floor(i/5))%s.length]});
  const feature=bonus?game.feature:null,wildSymbol=game.wild[0]??game.count;
  const isWild=s=>s===game.count||game.wild.includes(s);
  if(feature==='expand')for(let c=0;c<5;c++){
   if([0,5,10].some(r=>isWild(grid[r+c])))for(const r of [0,5,10])grid[r+c]=wildSymbol;
  }
  if(feature==='mirror')for(const r of [0,5,10])grid[r+2]=grid[r];
  if(feature==='center')grid[7]=wildSymbol;
  if(feature==='edge')grid[0]=grid[4]=wildSymbol;
  function lineAward(cells){
   let best=0,length=0;
   for(let sym=0;sym<pay.length;sym++){
    if(sym===game.scatter)continue;
    let real=false;
    for(let n=0;n<5;n++){
     const v=grid[cells[n]];if(v!==sym&&!isWild(v))break;
     real ||= v===sym;
     const prize=real?(pay[sym][n]||0)*(feature==='crown'&&n>=3?2:1):0;
     if(prize>best){best=prize;length=n+1}
    }
   }
   return {best,hits:cells.slice(0,length)};
  }
  let units=0;const hits=new Set();
  for(const line of lines){
   const cells=line.map((row,col)=>row*5+col);
   let result=lineAward(cells);
   if(feature==='reverse'){const rev=lineAward(cells.reverse());if(rev.best>result.best)result=rev}
   units+=result.best;result.hits.forEach(i=>hits.add(i));
  }
  const multiplier=bonus?game.mult+(feature==='ladder'?bonus-1:0):1;
  const boost=feature==='echo'&&grid[6]===grid[7]?2:1;
  return {grid,hits:[...hits],pay:Math.round(units*multiplier*boost*100/lines.length)/100,multiplier:multiplier*boost};
 }
 const base=spin(0);
 const free=base.grid.filter(v=>v===game.scatter).length>=(game.trigger??3)?Array.from({length:game.free},(_,i)=>spin(i+1)):[];
 return {base,free,hold:[],totalWin:Math.round(100*free.reduce((sum,s)=>sum+s.pay,base.pay))/100};
}
