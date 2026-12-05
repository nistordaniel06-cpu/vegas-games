// The first cell sits just above the window. Each full step feeds it into view.
// Reel speed chosen in the club's player bar: 1x, 2x or 3x.
export const reelSpeed = () => { try { const v = Number(localStorage.getItem('cg-speed')); return v >= 1 && v <= 3 ? v : 1; } catch { return 1; } };
export function startReels(columns, makeCell, draw, symbolCount, onStop) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const factor = reelSpeed();
  const speed = (reduced ? 4 : 13) * factor; // symbols per second
  let hurried = false;
  const start = performance.now();
  const sample = () => Math.floor(Math.random() * symbolCount);
  let landing, raf, finish, previous = start;
  const reels = columns.map(column => {
    const track = document.createElement('div');
    track.className = 'reel-track';
    track.setAttribute('aria-hidden', 'true');
    const lead = makeCell();
    draw(lead, sample());
    track.append(lead, ...Array.from(column.children, node => node.cloneNode(true)));
    column.append(track);
    return {track, position:0, whole:0, stop:null, done:false};
  });
  function tick(now) {
    const dt = Math.min((now - previous) / 1000, 0.06);
    previous = now;
    reels.forEach((r,col) => {
      if(r.done)return;
      if(landing && !r.stop && now >= landing.time + (hurried ? 0 : col * (reduced ? 40 : 135) / factor)){
        const end=Math.ceil(r.position)+4;
        r.stop={from:r.position,end,at:now,duration:(hurried?700:2000)*(end-r.position)/speed};
      }
      if(r.stop){
        const t=Math.min(1,(now-r.stop.at)/r.stop.duration);
        r.position=r.stop.end-(r.stop.end-r.stop.from)*(1-t)**2;
      }else{
        r.position+=dt*speed*Math.min(1,0.35+(now-start)/200);
      }
      const whole=Math.floor(r.position);
      while(r.whole<whole){
        r.whole++;
        const cell=r.track.lastElementChild;
        // At the stop the visible cells follow the hidden lead: top, middle, bottom.
        const row=r.stop ? r.stop.end-r.whole-1 : -1;
        draw(cell,row>=0&&row<=2 ? landing.grid[col+columns.length*row] : sample());
        r.track.prepend(cell);
      }
      const offset=(r.position-whole-1)/3;
      r.track.style.transform='translateY(calc('+offset*100+'% + '+offset*3+'px))';
      if(r.stop&&whole===r.stop.end){
        for(let row=0;row<3;row++)draw(columns[col].children[row],landing.grid[row*columns.length+col]);
        r.done=true;r.track.remove();onStop?.(col);
      }
    });
    if(reels.every(r=>r.done)){finish?.();return}
    raf=requestAnimationFrame(tick);
  }
  raf=requestAnimationFrame(tick);
  return {
    land(grid){
      return new Promise(resolve=>{
        finish=resolve;
        landing={grid,time:hurried?performance.now():Math.max(performance.now(),start+(reduced?50:320)/factor)};
      });
    },
    // Stop button: the reels stop as soon as the result is known.
    hurry(){hurried=true;if(landing)landing.time=Math.min(landing.time,performance.now());reels.forEach(r=>{if(r.stop&&!r.done){const left=(r.stop.end-r.position);r.stop={from:r.position,end:r.stop.end,at:performance.now(),duration:Math.min(r.stop.duration,700*left/speed)}}})},
    cancel(){cancelAnimationFrame(raf);reels.forEach(r=>r.track.remove());finish?.()}
  };
}
