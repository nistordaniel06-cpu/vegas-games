// Adapted from johakr/html5-slot-machine Reel.js (MIT; see public/credits/reel-notice.txt).
// Cycle the strip while the wallet is pending, then feed the recorded symbols into its end.
import {reelSpeed} from './night-reels.js';
export function prismReels(columns,makeCell,draw,count,onStop){
 const factor=reelSpeed();let hurried=false,wake=null;
 const sample=()=>Math.floor(Math.random()*count);
 const views=columns.map((column,idx)=>{
  const track=document.createElement('div');track.className='prism-strip';track.setAttribute('aria-hidden','true');
  Array.from(column.children).forEach(el=>track.append(el.cloneNode(true)));
  const add=id=>{const cell=makeCell();draw(cell,id);track.append(cell)};
  for(let n=0;n<7;n++)add(sample());
  Array.from(track.children).slice(0,3).forEach(el=>track.append(el.cloneNode(true)));
  column.append(track);
  const duration=matchMedia('(prefers-reduced-motion:reduce)').matches?1600:730;
  const frame=k=>'translateY(calc('+(-k*100/3)+'% - '+k+'px))';
  const animation=track.animate([{transform:frame(0)},{transform:frame(10)}],{duration,iterations:Infinity});
  return {track,add,animation,frame,duration,idx};
 });
 return {
  async land(grid){
   if(!hurried)await new Promise(r=>{wake=r;setTimeout(r,220/factor)});
   await Promise.all(views.map(async v=>{
    const offset=(Number(v.animation.currentTime||0)%v.duration)*10/v.duration;
    v.animation.cancel();
    for(let row=0;row<3;row++)v.add(grid[row*columns.length+v.idx]);
    v.animation=v.track.animate([{transform:v.frame(offset)},{transform:v.frame(13)}],{duration:hurried?260:(520+v.idx*155)/factor,easing:'cubic-bezier(.14,.58,.28,1)',fill:'forwards'});
    await v.animation.finished;onStop?.(v.idx);
    for(let row=0;row<3;row++)draw(columns[v.idx].children[row],grid[row*columns.length+v.idx]);
    v.animation.cancel();v.track.remove();
   }));
  },
  hurry(){hurried=true;wake?.()},
  cancel(){for(const v of views){v.animation.cancel();v.track.remove()}}
 };
}
