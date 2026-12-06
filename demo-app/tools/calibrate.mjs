// Finds, for each game, the pay scale that gives about 95.5% return, and the Buy Bonus price.
import {GAMES} from '../js/data.js';
import {buildReels, drawGrid, evaluate, freeRoundValue, FREE_SPINS} from '../js/engine.js';
let s=12345;const rand=()=>(s=(s*16807)%2147483647)/2147483647;
const N=+process.argv[2]||200000, TARGET=0.955, out={};
for(const g of GAMES){
  const game={...g,scale:1},reels=buildReels(game);
  let base=0,fsTriggers=0,fsVal=0;
  for(let i=0;i<N;i++){const r=evaluate(game,drawGrid(reels,rand),1);base+=r.total;if(r.freeSpins){fsTriggers++;}}
  if(game.freeSpins){for(let i=0;i<4000;i++)fsVal+=freeRoundValue(game,reels,1,rand);fsVal/=4000}
  const rtp1=(base+fsTriggers*fsVal)/N; const scale=TARGET/rtp1;
  const buy=game.buy?Math.round(fsVal*scale/TARGET):0;
  out[g.id]={scale:+scale.toFixed(4),buy,hit:null};
  console.log(g.id.padEnd(20),'rtp@1',rtp1.toFixed(3),'scale',scale.toFixed(3),'fsEV',(fsVal*scale).toFixed(1),'buy',buy,'fsFreq',fsTriggers?Math.round(N/fsTriggers):'-');
}
console.log(JSON.stringify(out));
