// Vegas Crown: 5 reels, 3 rows, 10 fixed lines. Shared by the server (dealing) and the game page (demo and drawing).
// Symbols: 0 seven, 1 melon, 2 grapes, 3 bell, 4 plum, 5 orange, 6 lemon, 7 cherry, 8 crown (wild, reels 2-4, expands), 9 dollar (scatter), 10 star (scatter, reels 1, 3, 5).
export const SYMBOLS=['seven','melon','grapes','bell','plum','orange','lemon','cherry','crown','dollar','star'];
export const NAMES=['Șeptar','Pepene','Struguri','Clopot','Prună','Portocală','Lămâie','Cireșe','Coroană','Dolar','Stea'];
export const WILD=8,DOLLAR=9,STAR=10;
// Line pays in line bets (total bet / 10), by symbol count.
export const PAY={0:{2:10,3:50,4:250,5:5000},1:{3:40,4:120,5:700},2:{3:40,4:120,5:700},3:{3:20,4:40,5:200},4:{3:10,4:30,5:150},5:{3:10,4:30,5:150},6:{3:10,4:30,5:150},7:{3:10,4:30,5:150}};
// Scatter pays in total bets.
export const DOLLAR_PAY={3:5,4:20,5:100},STAR_PAY={3:20};
// Rows per reel for each line, top row 0.
export const LINES=[[1,1,1,1,1],[0,0,0,0,0],[2,2,2,2,2],[0,1,2,1,0],[2,1,0,1,2],[0,0,1,2,2],[2,2,1,0,0],[1,2,2,2,1],[1,0,0,0,1],[0,1,1,1,0]];
export const STRIPS=[[2,4,0,5,4,5,3,4,6,4,9,5,4,7,5,4,3,5,7,10,6,4,7,5,3,5,4,3,5,1,6,5,4,5,4,0,2,1],[6,7,6,7,4,7,6,4,2,7,0,3,6,8,5,6,7,6,5,7,1,4,3,7,6,3,2,0,6,3,6,9,7,5,1,7,6,7],[4,6,3,7,3,2,5,10,6,2,4,5,1,5,1,6,0,7,3,5,6,7,4,3,8,7,6,5,9,4,0,6,4,7,5,4,3,7],[4,6,5,3,5,3,5,4,9,2,4,5,8,4,6,7,5,6,5,4,3,2,4,7,5,4,0,4,0,3,5,1,5,6,4,7,4,5,1,7],[3,6,1,5,2,6,1,7,6,3,2,7,4,7,6,7,3,7,4,3,5,6,7,6,7,6,0,5,6,4,6,7,6,10,4,5,7,0,9,7]];
export function evaluate(stops){
  const grid=STRIPS.map((s,c)=>[0,1,2].map(r=>s[(stops[c]+r)%s.length]));
  const expanded=[false,false,false,false,false];
  const shown=grid.map((col,c)=>{if(c>=1&&c<=3&&col.includes(WILD)){expanded[c]=true;return [WILD,WILD,WILD]}return col});
  const lines=[];let total=0;
  for(let l=0;l<LINES.length;l++){
    const rows=LINES[l],s0=shown[0][rows[0]];
    if(s0===DOLLAR||s0===STAR||s0===WILD)continue;
    let n=1;while(n<5){const s=shown[n][rows[n]];if(s===s0||s===WILD)n++;else break}
    const pay=PAY[s0][n];
    if(pay){const win=pay/10;total+=win;lines.push({line:l+1,symbol:s0,count:n,win,cells:rows.slice(0,n).map((r,c)=>[c,r])})}
  }
  const scatters=[];
  const dollars=[];shown.forEach((col,c)=>col.forEach((s,r)=>{if(s===DOLLAR)dollars.push([c,r])}));
  if(DOLLAR_PAY[dollars.length]){const win=DOLLAR_PAY[dollars.length];total+=win;scatters.push({symbol:DOLLAR,count:dollars.length,win,cells:dollars})}
  const stars=[];[0,2,4].forEach(c=>shown[c].forEach((s,r)=>{if(s===STAR)stars.push([c,r])}));
  if(STAR_PAY[stars.length]){const win=STAR_PAY[stars.length];total+=win;scatters.push({symbol:STAR,count:stars.length,win,cells:stars})}
  return {stops,grid,expanded,shown,lines,scatters,totalWin:Math.round(total*1000)/1000};
}
export function crownRound(rng){return evaluate(STRIPS.map(s=>Math.floor(rng.next()*s.length)))}
