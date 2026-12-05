// Vegas Games layer inside every game frame (loaded by the site player).
// 1. Red/black double-up as in the reference film: history, one card on a podium with the Vegas Games medallion,
//    current and doubled amount, tries left, ♠ Black · Collect · ♥ Red, WIN with the amount, the next card turns
//    face down and the three choices come back; after a loss the card stays visible, then the reels return.
// 2. Brand integration: the medallion on the reel frame, frame material and light in the tone of each game.
// 3. Paying lines shown one after another with the line pay, for the HTML reel engine.
(()=>{
 if(window.__vgGame)return;window.__vgGame=1;
 const doc=document,root=doc.documentElement;
 const HKEY='vg-dbl-hist',MEDAL='/brand/vg-medal.svg';
 const hist=()=>{try{return JSON.parse(localStorage.getItem(HKEY)||'[]')}catch{return []}};
 const pushHist=c=>{const h=hist();h.unshift(c);try{localStorage.setItem(HKEY,JSON.stringify(h.slice(0,5)))}catch{}};
 const wait=ms=>new Promise(r=>setTimeout(r,matchMedia('(prefers-reduced-motion: reduce)').matches?Math.min(ms,200):ms));
 const ICON={tray:'<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M28 6h8v26l9-9 5.6 5.6L32 47.2 13.4 28.6 19 23l9 9zM6 40h8v12h36V40h8v20H6z"/></svg>'};

 function jackpotBar(){
  let j=null;try{j=parent.VGapp?.state?.()?.jackpot}catch{}
  if(!j?.pools)return '';
  const f=v=>{try{return parent.VGapp&&new Intl.NumberFormat('ro-RO',{minimumFractionDigits:2,maximumFractionDigits:2}).format(v/100).replace(/\s/g,'.').replace(/^(\d+)(?=,)/,m=>m.replace(/\B(?=(\d{3})+(?!\d))/g,'.'))}catch{return ''}};
  return '<div class="vgtJp">'+[['gold','♠'],['ruby','♥'],['silver','♦'],['bronze','♣']].map(([t,s])=>'<span class="'+t+'"><i>'+s+'</i>'+f(j.pools[t]||0)+'</span>').join('')+'</div>';
 }
 function table(d){
  if(d.dataset.vgt)return;d.dataset.vgt='1';d.classList.add('vgTable');
  const head=d.querySelector('header');head.querySelector('small').textContent='VEGAS GAMES';
  head.insertAdjacentHTML('afterbegin',jackpotBar());
  const felt=d.querySelector('.felt'),card=d.querySelector('.playing-card'),stakes=d.querySelector('.stakes');
  card.querySelector('.back').innerHTML='<img src="'+MEDAL+'" alt="">';
  felt.insertAdjacentHTML('beforebegin','<div class="vgtHist"><small>ISTORIC</small><div></div></div>');
  felt.insertAdjacentHTML('beforeend','<div class="vgtPodium" aria-hidden="true"></div><div class="vgtWin" hidden><b>WIN</b><span></span></div>');
  stakes.querySelectorAll('small')[0].textContent='Sumă curentă';stakes.querySelectorAll('small')[1].textContent='La dublare';
  felt.after(stakes);
  stakes.insertAdjacentHTML('afterend','<p class="vgtTries">ÎNCERCĂRI RĂMASE <b>3</b></p><div class="vgtBtns"></div>');
  const row=d.querySelector('.vgtBtns'),red=d.querySelector('[data-choice=red]'),black=d.querySelector('[data-choice=black]'),collect=d.querySelector('[data-choice=collect]');
  black.innerHTML='<i>♠</i><span>Negru</span>';red.innerHTML='<i>♥</i><span>Roșu</span>';collect.innerHTML=ICON.tray+'<span>Încasează</span>';
  black.classList.add('vgtBlack');red.classList.add('vgtRed');collect.classList.add('vgtCollect');
  row.append(black,collect,red);
  const histEl=d.querySelector('.vgtHist div');
  const drawHist=()=>{histEl.innerHTML='<span class="back"><img src="'+MEDAL+'" alt=""></span>'+hist().map(c=>'<span class="'+c+'">'+(c==='red'?'♥':'♠')+'</span>').join('')};
  drawHist();
  const tries=d.querySelector('.vgtTries b'),step=d.querySelector('.round-step'),win=d.querySelector('.vgtWin');
  const sync=()=>{const n=+(/(\d)\s*din/.exec(step.textContent)||[0,1])[1];const v=String(Math.max(0,4-n-(card.classList.contains('revealed')&&collect.textContent.includes('Continuă')?1:0)));if(tries.textContent!==v)tries.textContent=v};
  let busy=false;
  new MutationObserver(async()=>{
   sync();
   if(!card.classList.contains('revealed')||busy||card.dataset.vgSeen===card.dataset.color+step.textContent)return;
   busy=true;card.dataset.vgSeen=card.dataset.color+step.textContent;
   pushHist(card.dataset.color);drawHist();
   await wait(520);
   const finished=collect.textContent.includes('Continuă');
   const amount=d.querySelector('.amount').textContent.trim();
   const won=!/^0,00/.test(amount);
   if(won){
    win.querySelector('span').textContent=amount;win.hidden=false;row.classList.add('vgtWait');
    await wait(1300);win.hidden=true;
    if(finished){collect.click();busy=false;return}
    card.classList.remove('revealed');await wait(450);row.classList.remove('vgtWait');
   }else{
    row.classList.add('vgtWait');await wait(1500);d.classList.add('vgtOut');await wait(450);collect.click();
   }
   busy=false;
  }).observe(d,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['class','data-color']});
  sync();
 }

 // ---------- brand on the reel frame ----------
 function frame(){
  const reels=doc.querySelector('section#reels')||doc.querySelector('#machine');
  if(!reels||reels.querySelector('.vgBadge'))return;
  reels.classList.add('vgFrame');
  const b=doc.createElement('span');b.className='vgBadge';b.setAttribute('aria-hidden','true');b.innerHTML='<img src="'+MEDAL+'" alt="">';
  reels.appendChild(b);
 }

 // ---------- paying lines one after another (HTML reel engine) ----------
 let lineTimer=0;
 function lines(detail){
  clearLines();
  const reels=doc.querySelector('section#reels');if(!reels||!detail?.lines?.length)return;
  const cells=[...reels.querySelectorAll('.cell')];if(cells.length<15)return;
  // cells are rendered column by column; the engine counts left to right, then top to bottom
  const cellAt=i=>{const col=i%5,row=Math.floor(i/5);return reels.querySelectorAll('.reel-column')[col]?.querySelectorAll('.cell')[row]};
  const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('class','vgLines');reels.appendChild(svg);
  const label=doc.createElement('p');label.className='vgLineLabel';reels.appendChild(label);
  const box=reels.getBoundingClientRect();svg.setAttribute('viewBox','0 0 '+box.width+' '+box.height);
  const bet=detail.bet||0,fmt=v=>(v/100).toFixed(2).replace('.',',')+' cr.';
  let k=0;
  const show=()=>{
   const L=detail.lines[k%detail.lines.length];k++;
   doc.querySelectorAll('.cell.vgOn').forEach(c=>c.classList.remove('vgOn'));
   const pts=L.path.map(i=>{const c=cellAt(i),r=c.getBoundingClientRect();return [(r.left-box.left+r.width/2).toFixed(1),(r.top-box.top+r.height/2).toFixed(1)].join(',')});
   svg.innerHTML='<polyline points="'+pts.join(' ')+'"/>';
   L.cells.forEach(i=>cellAt(i)?.classList.add('vgOn'));
   label.textContent='Linia '+L.n+' · '+L.cells.length+' simboluri'+(bet?' = '+fmt(Math.round(L.pay*bet)):'');
   reels.classList.add('vgLineOn');
  };
  show();if(detail.lines.length>1)lineTimer=setInterval(show,1100);
 }
 // the engine announces the lines right after painting the symbols; draw them once that paint has settled
 addEventListener('vg:lines',e=>setTimeout(()=>lines(e.detail),40));
 const clearLines=()=>{clearInterval(lineTimer);doc.querySelector('.vgLines')?.remove();doc.querySelector('.vgLineLabel')?.remove();doc.querySelectorAll('.cell.vgOn').forEach(c=>c.classList.remove('vgOn'));doc.querySelector('section#reels')?.classList.remove('vgLineOn')};
 // a new spin changes the symbols: the lines of the previous round go away
 let watched=null;const watch=()=>{const r=doc.querySelector('section#reels');if(!r||r===watched)return;watched=r;new MutationObserver(m=>{if(m.some(x=>x.attributeName==='src'))clearLines()}).observe(r,{subtree:true,attributes:true,attributeFilter:['src']})};


 // ---------- paying lines for the canvas engine (Originals): taken from the server's round ----------
 let cTimer=0;
 const clearCanvasLines=()=>{clearInterval(cTimer);doc.querySelector('.vgCLines')?.remove();doc.querySelector('.vgCLabel')?.remove()};
 function canvasLines(wins,cols,rows,bet){
  clearCanvasLines();const stage=doc.querySelector('#stage');if(!stage||!wins.length)return;
  const box=stage.getBoundingClientRect(),cw=box.width/cols,ch=box.height/rows;
  const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('class','vgCLines');svg.setAttribute('viewBox','0 0 '+box.width+' '+box.height);stage.appendChild(svg);
  const label=doc.createElement('p');label.className='vgCLabel';doc.body.appendChild(label);label.style.top=Math.round(box.bottom+10)+'px';
  const fmt=v=>(v/100).toFixed(2).replace('.',',').replace(/^(\d+)(?=,)/,m=>m.replace(/\B(?=(\d{3})+(?!\d))/g,'.'))+' cr.';
  let k=0;
  const show=()=>{
   const w=wins[k%wins.length];k++;
   const pts=w.positions.map(([c,r])=>((c+.5)*cw).toFixed(1)+','+((r+.5)*ch).toFixed(1));
   svg.innerHTML='<polyline points="'+pts.join(' ')+'"/>'+w.positions.map(([c,r])=>'<rect x="'+(c*cw+3).toFixed(1)+'" y="'+(r*ch+3).toFixed(1)+'" width="'+(cw-6).toFixed(1)+'" height="'+(ch-6).toFixed(1)+'" rx="8"/>').join('');
   label.textContent=(w.line!=null?'Linia '+(w.line+1)+' · ':'')+w.count+' simboluri'+(bet?' = '+fmt(Math.round(w.amount*bet)):'');
  };
  show();if(wins.length>1)cTimer=setInterval(show,1100);
 }
 const baseFetch=window.fetch;
 window.fetch=function(input,init){
  const url=String(input&&input.url||input),p=baseFetch.apply(this,arguments);
  if(/\/api\/game\/spin/.test(url)){
   clearCanvasLines();
   let bet=0;try{bet=JSON.parse(init?.body||'{}').betCents||0}catch{}
   p.then(r=>r.clone().json()).then(d=>{
    const base=d?.round?.baseSpin;if(!base?.lineWins?.length||!doc.querySelector('#stage'))return;
    const cols=base.grid?.length||5,rows=base.grid?.[0]?.length||3;
    // wait for the reels to stop: the game re-enables its spin button when the round is shown
    const t0=Date.now(),btn=doc.getElementById('spin-btn');
    const ready=()=>{if(Date.now()-t0>9000)return;if(btn&&btn.disabled&&Date.now()-t0<9000)return setTimeout(ready,150);setTimeout(()=>canvasLines(base.lineWins,cols,rows,bet),350)};
    setTimeout(ready,600);
   }).catch(()=>{});
  }
  return p;
 };

 const rebrand=()=>{const s=doc.querySelector('header .titles small');if(s&&/CRX/i.test(s.textContent))s.textContent=s.textContent.replace(/CRX CASINO/i,'VEGAS GAMES')};
 const scan=()=>{rebrand();doc.querySelectorAll('dialog.cg-double').forEach(table);frame();watch()};
 new MutationObserver(scan).observe(doc.documentElement,{childList:true,subtree:true});
 scan();
})();

// Rules page: real symbols, pays at the current bet and line diagrams, added to the game's own rules dialog.
(()=>{
 let data=null,nights=null;
 const slug=()=>document.documentElement.dataset.vgGame||location.pathname.split('/').filter(Boolean).pop();
 const fmt=v=>v.toLocaleString('ro-RO',{minimumFractionDigits:2,maximumFractionDigits:2})+' cr.';
 const bet=()=>{try{const t=parent.document.querySelector('[data-vg-betv]')?.textContent||'';const v=parseFloat(t.replace(/\./g,'').replace(',','.'));return v>0?v:1}catch{return 1}};
 const diag=(rows,n)=>{const c=rows.map((r,i)=>(i*14+7)+','+(+r*14+7)).join(' ');let g='';for(let x=0;x<5;x++)for(let y=0;y<3;y++)g+='<rect x="'+(x*14+1)+'" y="'+(y*14+1)+'" width="12" height="12" rx="2" class="'+(+rows[x]===y?'on':'')+'"/>';return '<figure class="vgrLine"><svg viewBox="0 0 70 42">'+g+'<polyline points="'+c+'"/></svg><figcaption>'+n+'</figcaption></figure>'};
 async function load(){
  if(!data)data=await fetch('/vg-rules.json').then(r=>r.json()).catch(()=>({}));
  if(!nights)nights=await import('/nights.js').then(m=>m.nights).catch(()=>[]);
 }
 async function build(dlg){
  await load();const s=slug(),b=bet();let html='';
  const a=data.atlas?.[s];
  if(a){
   let g=null;try{g=(await import('/atlas.js')).atlas.find(x=>x.slug===s)}catch{}
   const L=a.lines.length;
   html+='<h3>Plăți la miza de '+fmt(b)+'</h3><div class="vgrPays">';
   (g?g.symbols.map((_,id)=>a.pay[id]||[]):[]).forEach((p,id)=>{const w=g.wild?.includes(id),sc=id===g.scatter;
    const rows=[5,4,3,2].filter(k=>p[k-1]>0).map(k=>'<span>'+k+'× <b>'+fmt(p[k-1]*b/L)+'</b></span>').join('');
    if(!rows&&!w&&!sc)return;
    html+='<div class="vgrSym"><img src="/atlas-art/'+s+'/'+id+'.svg" alt=""><div>'+(w?'<em>WILD</em>':'')+(sc?'<em>BONUS</em><span>3× · '+g.free+' rotiri gratuite</span>':'')+(w&&!rows?'<span>înlocuiește simbolurile</span>':'')+rows+'</div></div>'});
   html+='</div><h3>Liniile de plată ('+L+')</h3><div class="vgrLines">'+a.lines.map((r,i)=>diag(r,i+1)).join('')+'</div>';
  }else{
   const n=nights.find(x=>x.slug===s);
   if(n&&data.nights){
    const u=[0,0,0,2,8,27],L=n.lines,img=k=>'<img src="/play/'+n.art+'/assets/art/symbols/'+n.symbols[k]+'.webp" alt="" onerror="this.style.visibility=\'hidden\'">';
    html+='<h3>Plăți la miza de '+fmt(b)+'</h3><div class="vgrPays">';
    [4,3,2,1,0].forEach(f=>{html+='<div class="vgrSym">'+img(f)+'<div>'+[5,4,3].map(k=>'<span>'+k+'× <b>'+fmt(u[k]*(2+f)*b/L)+'</b></span>').join('')+'</div></div>'});
    html+='<div class="vgrSym">'+img(5)+'<div><em>WILD</em>'+[5,4,3].map(k=>'<span>'+k+'× <b>'+fmt(u[k]*6*b/L)+'</b></span>').join('')+'</div></div>';
    html+='<div class="vgrSym">'+img(6)+'<div><em>SCATTER</em><span>3× · '+n.free+' rotiri gratuite ×'+n.mult+'</span></div></div>';
    html+='<div class="vgrSym">'+img(7)+'<div><em>HOLD</em><span>5× · reîncercări cu valori</span></div></div>';
    html+='</div><h3>Liniile de plată ('+L+')</h3><div class="vgrLines">'+data.nights.shapes.slice(0,L).map((r,i)=>diag(String(r).split(''),i+1)).join('')+'</div>';
   }
  }
  if(!dlg)return html;
  let box=dlg.querySelector('.vgRules');
  if(!html){box?.remove();return html}
  if(!box){box=document.createElement('div');box.className='vgRules';const btn=dlg.querySelector('button:last-of-type');(btn?.parentNode===dlg?dlg.insertBefore(box,btn):dlg.appendChild(box))}
  if(box.dataset.h!==html){box.dataset.h=html;box.innerHTML=html}
  return html;
 }
 window.__vgRules=()=>build(null);
 const watch=()=>{const d=document.querySelector('dialog#rules');if(!d||d.dataset.vgr)return;d.dataset.vgr=1;
  new MutationObserver(()=>{if(d.open)build(d)}).observe(d,{attributes:true,attributeFilter:['open']});if(d.open)build(d)};
 watch();new MutationObserver(watch).observe(document.documentElement,{childList:true,subtree:true});
})();
