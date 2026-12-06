import {GAMES} from '../js/data.js';import {buildReels,spin,freeRoundValue} from '../js/engine.js';
let s=987;const rand=()=>(s=(s*16807)%2147483647)/2147483647;
for(const g of GAMES){const R=buildReels(g);let tot=0,hits=0,N=200000;
 for(let i=0;i<N;i++){const r=spin(g,R,1,{rand});tot+=r.total;if(r.total>0)hits++;if(r.freeSpins)tot+=freeRoundValue(g,R,1,rand);}
 console.log(g.id.padEnd(20),(tot/N*100).toFixed(1)+'%','hit 1/'+(N/hits).toFixed(1))}
