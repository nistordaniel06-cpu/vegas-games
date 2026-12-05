// Inside a game, in the Vegas Crown layout (loaded by vgc.js):
// - winning lines for the 3-reel and 4-reel Arcade games,
// - winning lines for the Originals in demo mode (credits rounds are drawn by vg-game.js),
// - the Originals' paytable and bet lines for the Info page.
(()=>{
if(window.__vgcGame)return;window.__vgcGame=1;
const d=document,demo=/[?&]demo\b/.test(location.search);
const money=v=>(Math.round(v*100)/100).toFixed(2).replace('.',',').replace(/^(\d+)(?=,)/,m=>m.replace(/\B(?=(\d{3})+(?!\d))/g,'.'))+' cr.';
let timer=0;
function clear(){clearInterval(timer);timer=0;d.querySelectorAll('.vgcL').forEach(e=>e.remove());d.querySelectorAll('.cell.vgOn').forEach(e=>e.classList.remove('vgOn'))}
function cycle(items,show){let k=0;const step=()=>{show(items[k%items.length]);k++};step();if(items.length>1)timer=setInterval(step,1100)}

// Arcade (fewer than 15 cells): lines and colour groups announced by the reel player.
addEventListener('vg:lines',e=>setTimeout(()=>{
 const s=d.querySelector('section#reels');if(!s)return;const cols=s.querySelectorAll('.reel-column');const n=s.querySelectorAll('.cell').length;
 if(!cols.length||n>=15)return;clear();const det=e.detail||{};if(!det.lines?.length)return;
 const C=cols.length,cell=o=>cols[o%C]?.querySelectorAll('.cell')[Math.floor(o/C)];
 const svg=d.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('class','vgLines vgcL');s.appendChild(svg);
 const lab=d.createElement('p');lab.className='vgLineLabel vgcL';s.appendChild(lab);
 const R=s.getBoundingClientRect();svg.setAttribute('viewBox','0 0 '+R.width+' '+R.height);s.classList.add('vgLineOn');
 cycle(det.lines,l=>{
  d.querySelectorAll('.cell.vgOn').forEach(x=>x.classList.remove('vgOn'));
  svg.innerHTML=l.path?'<polyline points="'+l.path.map(o=>{const b=cell(o).getBoundingClientRect();return (b.left-R.left+b.width/2).toFixed(1)+','+(b.top-R.top+b.height/2).toFixed(1)}).join(' ')+'"/>':'';
  l.cells.forEach(o=>cell(o)?.classList.add('vgOn'));
  lab.textContent=(l.path?'Linia '+l.n+' · ':'')+l.cells.length+(l.path?' simboluri':' cristale')+(det.bet?' = '+money(l.pay*det.bet/100):'');
 });
},80));
// The reels move again: remove the arcade lines.
new MutationObserver(m=>{if(m.some(x=>x.attributeName==='src')&&d.querySelector('section#reels .vgcL'))clear()}).observe(d.documentElement,{subtree:true,attributes:true,attributeFilter:['src']});

// Originals in demo: the game announces each presented win.
addEventListener('vg:round',e=>{
 if(!demo)return;const sp=e.detail?.spin,bet=e.detail?.bet||0,wins=sp?.lineWins;const st=d.getElementById('stage');
 if(!wins?.length||!st)return;clear();
 const cols=sp.grid?.length||5,rows=sp.grid?.[0]?.length||3,R=st.getBoundingClientRect(),w=R.width/cols,h=R.height/rows;
 const svg=d.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('class','vgCLines vgcL');svg.setAttribute('viewBox','0 0 '+R.width+' '+R.height);st.appendChild(svg);
 const lab=d.createElement('p');lab.className='vgCLabel vgcL';lab.style.top=Math.round(R.bottom+10)+'px';d.body.appendChild(lab);
 cycle(wins,l=>{
  svg.innerHTML='<polyline points="'+l.positions.map(([c,r])=>((c+.5)*w).toFixed(1)+','+((r+.5)*h).toFixed(1)).join(' ')+'"/>'+l.positions.map(([c,r])=>'<rect x="'+(c*w+3).toFixed(1)+'" y="'+(r*h+3).toFixed(1)+'" width="'+(w-6).toFixed(1)+'" height="'+(h-6).toFixed(1)+'" rx="8"/>').join('');
  lab.textContent=(l.line!=null?'Linia '+(l.line+1)+' · ':'')+l.count+' simboluri'+(bet?' = '+money(l.amount*bet):'');
 });
});
// A new spin starts: remove the demo lines.
const sb=()=>d.getElementById('spin-btn');
new MutationObserver(()=>{const b=sb();if(b&&b.disabled&&d.querySelector('#stage .vgcL'))clear()}).observe(d.documentElement,{subtree:true,attributes:true,attributeFilter:['disabled']});

// Originals: paytable at the current bet and bet lines, read from the game's own info panel.
window.__vgcInfo=()=>{
 const g=d.getElementById('gameinfo'),btn=d.getElementById('info-btn');if(!g||!btn)return null;
 d.documentElement.classList.add('vgcPeek');
 try{
  if(!g.querySelector('.gi-paytable'))btn.click();
  const syms=[...g.querySelectorAll('.gi-sym:not(.gi-note)')].map(s=>({img:s.querySelector('img')?.src||'',name:s.querySelector('img')?.alt||'',pays:[...s.querySelectorAll('.gi-pay')].map(p=>[p.querySelector('b')?.textContent.trim()||'',p.querySelector('span')?.textContent.trim()||''])}));
  const lines=[...g.querySelectorAll('.gi-line .gi-grid')].map(gr=>{const cells=[...gr.children];return {n:cells.length,on:cells.map(c=>c.classList.contains('on'))}});
  return {syms,lines};
 }finally{d.getElementById('gi-close')?.click();g.hidden=true;setTimeout(()=>d.documentElement.classList.remove('vgcPeek'),50)}
};
})();
