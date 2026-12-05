// Vegas Crown: five reels, ten lines, expanding crown, card gamble. Credits come from the Vegas Games wallet;
// in demo the same math deals locally with play credits.
import {STRIPS,LINES,PAY,DOLLAR_PAY,STAR_PAY,SYMBOLS,NAMES,WILD,DOLLAR,STAR,evaluate,crownRound} from './math.js';

const GAME='vegas-crown';
const REAL=location.pathname.startsWith('/play/')&&!new URLSearchParams(location.search).has('demo');
const EMBED=window.parent!==window;
const BETS=[10,20,30,40,50,60,80,90,100,120,140,160,180,200,250,300,350,400,450,500,600,700,800,900,1000,1200,1400,1600,1800,2000,2500,3000,3500,4000,5000,6000,7000,8000,9000,10000];
const GAMBLE_CAP=35;            // a win can go to the card table while it is at most 35 total bets (10.50 at 0.30)
const GAMBLE_STEPS=3;           // the server allows three picks per win
const LINE_COLORS=['#ffd400','#ff2d2d','#2dd4ff','#7cff3a','#ff7a00','#ff3df2','#3d7bff','#00ffa8','#ffe28a','#b07aff'];
const $=s=>document.querySelector(s);
const app=$('#vc-app');
const store={get(k,d){try{const v=localStorage.getItem(k);return v===null?d:JSON.parse(v)}catch{return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};

// ---------- icons ----------
const ICON={
 spin:'<svg viewBox="0 0 64 64"><path fill="#fff" d="M32 8a24 24 0 0 1 21 12.4l5-2.9V34H42l6.6-3.8A15 15 0 0 0 17 27H8A24 24 0 0 1 32 8zm-21 37.6L6 48.5V32h16l-6.6 3.8A15 15 0 0 0 47 37h9a24 24 0 0 1-45 8.6z"/></svg>',
 tray:'<svg viewBox="0 0 64 64"><path fill="#fff" d="M28 6h8v26l9-9 5.6 5.6L32 47.2 13.4 28.6 19 23l9 9zM6 40h8v12h36V40h8v20H6z"/></svg>',
 auto:'<svg viewBox="0 0 64 64"><path d="M32 6a26 26 0 1 1-24.6 34.5l7.6-2.6A18 18 0 1 0 18 18.6L24 24H8V8l4.4 4.4A26 26 0 0 1 32 6z"/><path d="M26 22l16 10-16 10z"/></svg>',
 coins:'<svg viewBox="0 0 64 64"><ellipse cx="32" cy="16" rx="20" ry="7"/><path d="M12 22c0 4 9 7 20 7s20-3 20-7v6c0 4-9 7-20 7s-20-3-20-7zm0 12c0 4 9 7 20 7s20-3 20-7v6c0 4-9 7-20 7s-20-3-20-7zm0 12c0 4 9 7 20 7s20-3 20-7v6c0 4-9 7-20 7s-20-3-20-7z"/></svg>',
 x2:'<svg viewBox="0 0 64 64"><text x="32" y="43" text-anchor="middle" font-family="Arial" font-weight="700" font-size="30" fill="#fff">x2</text></svg>',
 home:'<svg viewBox="0 0 64 64"><path d="M32 8 4 32h8v24h16V40h8v16h16V32h8z"/></svg>',
 sound:'<svg viewBox="0 0 64 64"><path d="M8 24h12l16-14v44L20 40H8z"/><path d="M44 20c6 6 6 18 0 24M50 14c10 10 10 26 0 36" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/></svg>',
 mute:'<svg viewBox="0 0 64 64"><path d="M8 24h12l16-14v44L20 40H8z"/><path d="M44 24l14 16M58 24 44 40" stroke="#fff" stroke-width="5" stroke-linecap="round"/></svg>',
 menu:'<svg viewBox="0 0 64 64"><path d="M8 14h48v6H8zm0 15h48v6H8zm0 15h48v6H8z"/></svg>',
 gear:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/><circle cx="12" cy="12" r="6.5"/></svg>',
 cycle:'<svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 4v5h-5"/></svg>',
 info:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5"/><path d="M12 11v6M12 7.2v.6"/></svg>',
};
const art=i=>'art/'+SYMBOLS[i]+'.svg';
['#vc-home','#vc-menu-btn'].forEach((s,i)=>$(s).innerHTML=[ICON.home,ICON.menu][i]);
document.querySelector('.vc-g-btn.collect').innerHTML=ICON.tray;
document.querySelectorAll('.vc-m-tabs button').forEach(b=>b.innerHTML=ICON[{settings:'gear',auto:'cycle',info:'info'}[b.dataset.tab]]);

// ---------- money ----------
const fmt=c=>{const s=(Math.abs(c)/100).toFixed(2),[i,d]=s.split('.');return (c<0?'-':'')+i.replace(/\B(?=(\d{3})+(?!\d))/g,' ')+'.'+d};
const betFmt=c=>c>=10000?'100':fmt(c);

// ---------- settings ----------
const S={sound:store.get('vc-sound',true),spd:Math.min(2,Math.max(0,Number(store.get('vc-spd',store.get('vc-fast',false)?1:0))||0)),get fast(){return this.spd>0},bet:BETS.includes(store.get('vc-bet',30))?store.get('vc-bet',30):30};

// ---------- sound ----------
let ac=null;
function tone(f,d=.06,type='triangle',v=.05,when=0){if(!S.sound)return;try{ac??=new (window.AudioContext||window.webkitAudioContext)();const t=ac.currentTime+when,o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.value=f;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+d+.02)}catch{}}
const sfx={start(){tone(320,.08,'square',.03)},stop(c){tone(180+c*25,.07,'square',.035)},tick(){tone(1200,.03,'sine',.025)},win(){[523,659,784].forEach((f,i)=>tone(f,.18,'triangle',.05,i*.09))},flip(){tone(700,.05,'sine',.04)},lose(){tone(160,.35,'sawtooth',.03)},crown(){[392,523,659,784].forEach((f,i)=>tone(f,.2,'triangle',.045,i*.07))}};

// ---------- wallet ----------
class WalletError extends Error{constructor(m,b){super(m);this.balanceCents=b}}
function signedOut(){if(EMBED)parent.postMessage({type:'club:login'},location.origin);throw new WalletError('Sesiunea a expirat. Autentifică-te din nou.')}
const qBal=Number(new URLSearchParams(location.search).get('bal'));
if(!REAL&&qBal>0)sessionStorage.setItem('vc-demo-bal',String(Math.round(qBal)));
const demo={bal:Number(sessionStorage.getItem('vc-demo-bal'))||5000000,offer:null,save(){sessionStorage.setItem('vc-demo-bal',String(this.bal))}};
async function fetchSession(){
 if(!REAL)return {balanceCents:demo.bal};
 const r=await fetch('/api/game/session?game='+GAME,{credentials:'same-origin'});
 if(r.status===401)signedOut();
 if(!r.ok)throw new WalletError('Serverul nu a răspuns. Încearcă din nou.');
 return r.json();
}
let ticket=null; // one ticket per round: a retried request returns the recorded round, never a second debit
async function serverSpin(betCents){
 if(!REAL){
  if(demo.bal<betCents)throw new WalletError('Credite insuficiente.',demo.bal);
  // test hooks, demo only: window.__vcForce = [[stops...],...], window.__vcColors = ['red',...]
  const forced=window.__vcForce?.shift?.();
  const round=forced?evaluate(forced):crownRound({next:Math.random}),win=Math.round(round.totalWin*betCents);
  demo.bal=demo.bal-betCents+win;demo.save();const roundId=crypto.randomUUID();demo.offer=win?{roundId,amount:win,steps:0,closed:false}:null;
  return {roundId,round,winCents:win,costCents:betCents,balanceCents:demo.bal};
 }
 ticket??={body:JSON.stringify({game:GAME,key:crypto.randomUUID(),betCents,play:{type:'base'}}),betCents};
 for(let attempt=0;attempt<3;attempt++){
  let r;
  try{r=await fetch('/api/game/spin',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:ticket.body})}
  catch{await new Promise(res=>setTimeout(res,700));continue}
  if(r.status===401){ticket=null;signedOut()}
  const data=await r.json().catch(()=>null);
  if(r.status>=500&&attempt<2){await new Promise(res=>setTimeout(res,450));continue}
  ticket=null;
  if(!data)throw new WalletError('Răspuns invalid de la server. Soldul tău este în siguranță.');
  if(!data.ok)throw new WalletError(data.error||'Rotirea a fost refuzată.',data.balanceCents);
  if(data.jackpot&&EMBED)parent.postMessage({type:'club:jackpot'},location.origin);
  return data;
 }
 throw new WalletError('Conexiune întreruptă. Apasă Start ca să reiei aceeași rotire, fără o nouă debitare.');
}
async function serverDouble(roundId,step,choice){
 if(!REAL){
  const o=demo.offer;if(!o||o.roundId!==roundId||o.closed)throw new WalletError('Dublajul nu mai este disponibil.');
  const color=window.__vcColors?.shift?.()||(Math.random()<.5?'red':'black'),amount=color===choice?o.amount*2:0;
  demo.bal+=amount-o.amount;demo.save();o.amount=amount;o.steps++;o.closed=!amount||o.steps>=GAMBLE_STEPS;
  return {choice,color,amount,balanceCents:demo.bal};
 }
 for(let attempt=0;attempt<3;attempt++){
  let r;
  try{r=await fetch('/api/game/double',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({roundId,game:GAME,step,choice})})}
  catch{await new Promise(res=>setTimeout(res,600));continue}
  if(r.status===401)signedOut();
  const data=await r.json().catch(()=>({}));
  if(r.status>=500&&attempt<2){await new Promise(res=>setTimeout(res,450));continue}
  if(!r.ok)throw new WalletError(data.error||'Dublajul nu a putut fi înregistrat.');
  return data;
 }
 throw new WalletError('Conexiune întreruptă. Apasă din nou aceeași culoare: alegerea nu se înregistrează de două ori.');
}
const tellBalance=c=>{if(REAL&&EMBED)parent.postMessage({type:'club:balance',balanceCents:c},location.origin)};

// ---------- state ----------
const G={
 state:'boot',          // boot | idle | spin | count | decide | gamble | auto
 serverBal:0,           // the wallet's balance, which already holds an uncollected win
 pending:0,             // win shown on screen and not yet collected
 lastWin:0,
 bet:S.bet,roundBet:S.bet,
 round:null,roundId:'',
 auto:null,             // {left:Infinity|n, ultra, stops:{down,single,up}, startBal}
 turbo:false,
};
const shownBalance=()=>G.serverBal-G.pending;
if(!REAL)window.__vc=G;

// ---------- reels ----------
const reelsEl=$('#vc-reels');
const reels=STRIPS.map((strip,c)=>{
 const el=document.createElement('div');el.className='vc-reel';el.setAttribute('aria-label','Rola '+(c+1));
 const cells=[];for(let k=0;k<4;k++){const d=document.createElement('div');d.className='vc-cell';const im=document.createElement('img');im.alt='';d.appendChild(im);el.appendChild(d);cells.push({d,im,sym:-1})}
 reelsEl.appendChild(el);
 return {c,el,strip,cells,tape:new Map(),S:0,pos:0,phase:'still',v:0,t0:0,from:0,to:0,dur:0,stopAt:Infinity,result:null,
  sym(i){if(!this.tape.has(i))this.tape.set(i,strip[((this.S-i)%strip.length+strip.length)%strip.length]);return this.tape.get(i)}};
});
function setStops(stops){reels.forEach((r,c)=>{r.tape.clear();r.pos=0;r.S=stops[c]+2;draw(r)})}
function draw(r){
 const base=Math.floor(r.pos),frac=r.pos-base,h=r.el.clientHeight/3;
 for(let k=-1;k<3;k++){const cell=r.cells[k+1],s=r.sym(base+2-k);if(cell.sym!==s){cell.sym=s;cell.im.src=art(s)}cell.d.style.transform='translateY('+((k+frac)*h)+'px)';cell.row=k}
}
const easeOut=u=>1-Math.pow(1-u,3);
let rafOn=false;
function loop(now){
 let moving=false;
 for(const r of reels){
  if(r.phase==='still')continue;moving=true;
  if(r.phase==='run'){
   const dt=Math.min(.05,(now-r.t0)/1000);r.t0=now;
   r.v=Math.min(r.vmax,r.v+r.vmax*dt*6);r.pos+=r.v*dt;
   if(r.result!=null&&now>=r.stopAt)land(r,now);
  }
  if(r.phase==='land'){
   const u=Math.min(1,(now-r.t0)/r.dur);
   // ease to a hair past the row, then settle back
   r.pos=u<.85?r.from+(r.to+.12-r.from)*easeOut(u/.85):r.to+.12*(1-(u-.85)/.15);
   if(u>=1){r.pos=r.to;r.phase='still';r.el.classList.remove('blur');sfx.stop(r.c);r.onStop?.()}
  }
  draw(r);
 }
 if(moving)requestAnimationFrame(loop);else rafOn=false;
}
function kick(){if(!rafOn){rafOn=true;requestAnimationFrame(loop)}}
const speed=()=>S.spd===2?3:G.turbo||S.fast||G.auto?.fast?2:1;
function startReels(){
 const now=performance.now();
 reels.forEach(r=>{r.phase='run';r.t0=now;r.v=0;r.vmax=(S.spd===2?38:S.fast||G.turbo?30:22);r.result=null;r.stopAt=Infinity;r.el.classList.add('blur');r.el.querySelector('.vc-expand')?.remove()});
 kick();
}
function land(r,now,quick){
 const st=r.result;const base=Math.floor(r.pos);
 const L=base+(quick?4:Math.max(5,Math.round(r.v*.12)+4));
 // the landing cells and their neighbours come from the reel strip around the stop
 const len=r.strip.length;for(let j=-3;j<=6;j++)r.tape.set(L+2-j,r.strip[((st+j)%len+len)%len]);
 r.S=st+L+2;
 r.from=r.pos;r.to=L;r.t0=now;r.phase='land';
 r.dur=quick?110:Math.min(700,Math.max(260,3000*(L-r.pos)/Math.max(8,r.v)/speed()/3.2));
}
function setResult(stops,{first=0,gap=180}={}){
 const now=performance.now(),k=speed();
 reels.forEach((r,c)=>{r.result=stops[c];r.stopAt=Math.max(now,G.spinT0+(first+c*gap)/k)});
 return new Promise(res=>{let n=0;reels.forEach(r=>r.onStop=()=>{r.onStop=null;if(++n===5)res()})});
}
function stopAll(){
 const now=performance.now();
 reels.forEach(r=>{if(r.phase==='run'&&r.result!=null)land(r,now,true);else if(r.phase==='run')r.stopAt=0;else if(r.phase==='land'){r.dur=Math.min(r.dur,now-r.t0+80)}});
 kick();
}

// ---------- win drawing ----------
const linesSvg=$('#vc-lines');
function cellBox(c,r){const re=reels[c].el,b=reelsEl.getBoundingClientRect(),e=re.getBoundingClientRect(),h=e.height/3;return {x:e.left-b.left,y:e.top-b.top+r*h,w:e.width,h}}
function clearWin(){linesSvg.innerHTML='';document.querySelectorAll('.vc-cell.won').forEach(d=>d.classList.remove('won'))}
function showWin(w){
 clearWin();const b=reelsEl.getBoundingClientRect();linesSvg.setAttribute('viewBox','0 0 '+b.width+' '+b.height);
 const col=w.line?LINE_COLORS[w.line-1]:'#ffe35a';let s='';
 if(w.line){const pts=LINES[w.line-1].map((r,c)=>{const x=cellBox(c,r);return (x.x+x.w/2)+','+(x.y+x.h/2)});const first=cellBox(0,LINES[w.line-1][0]),last=cellBox(4,LINES[w.line-1][4]);
  s+='<polyline stroke="'+col+'" points="'+(first.x-6)+','+(first.y+first.h/2)+' '+pts.join(' ')+' '+(last.x+last.w+6)+','+(last.y+last.h/2)+'"/>'}
 for(const [c,r] of w.cells){const x=cellBox(c,r);s+='<rect x="'+(x.x+2)+'" y="'+(x.y+2)+'" width="'+(x.w-4)+'" height="'+(x.h-4)+'" stroke="'+col+'"/>';
  const cell=reels[c].cells.find(q=>q.row===r);cell?.d.classList.add('won')}
 linesSvg.innerHTML=s;
 const per=Math.round(w.win*G.roundBet);
 msg((w.line?'Linie '+w.line+' ':'')+w.count+'x <img src="'+art(w.symbol)+'" alt="'+NAMES[w.symbol]+'"> = '+fmt(per)+' cr.',true);
}
function expandCrowns(round){
 const cols=round.expanded.map((e,c)=>e?c:-1).filter(c=>c>=0);
 if(!cols.length||G.auto?.ultra)return Promise.resolve();
 sfx.crown();
 cols.forEach(c=>{const d=document.createElement('div');d.className='vc-expand';d.innerHTML=('<img src="'+art(WILD)+'" alt="">').repeat(3);d.setAttribute('aria-label','Coroană extinsă pe rola '+(c+1));reels[c].el.appendChild(d)});
 return wait(S.spd===2?260:S.fast||G.turbo||G.auto?.fast?450:850);
}
const wait=ms=>new Promise(r=>setTimeout(r,ms));

// ---------- UI ----------
const ui={
 bal:$('#vc-balance'),msg:$('#vc-msg'),winLabel:$('#vc-win-label'),win:$('#vc-win'),winUnit:$('#vc-win-unit'),
 left:$('#vc-left'),start:$('#vc-start'),right:$('#vc-right'),icon:$('.vc-start-icon'),track:$('#vc-bets-track')
};
function msg(t,line){ui.msg.innerHTML=t;ui.msg.classList.toggle('line',!!line)}
function setBalance(c){ui.bal.textContent=fmt(c)}
function setWinBox(label,c){ui.winLabel.textContent=label;ui.win.textContent=c?fmt(c):'';ui.winUnit.textContent=c?'cr.':''}
function renderBets(){
 ui.track.innerHTML=BETS.map(b=>'<button type="button" class="vc-bet" data-bet="'+b+'" aria-pressed="'+(b===G.bet)+'" aria-label="Miză '+betFmt(b)+' cr."><small>cr.</small><b>'+betFmt(b)+'</b><i></i></button>').join('');
 $('#vc-bp-grid').innerHTML=BETS.map(b=>'<button type="button" class="vc-bet" data-pick-bet="'+b+'" aria-pressed="'+(b===G.bet)+'"><small>cr.</small><b>'+betFmt(b)+'</b><i></i></button>').join('');
 betLabels();
}
function betLabels(){
 const t={idle:'PARIU',spin:'STOP TOATE',count:'COLECTEAZĂ',decide:'PARIU',auto:'STOP TOATE'}[G.state]||'PARIU';
 ui.track.querySelectorAll('.vc-bet i').forEach(i=>i.textContent=t);
}
function selectBet(b,scroll){
 G.bet=b;S.bet=b;store.set('vc-bet',b);
 document.querySelectorAll('[data-bet],[data-pick-bet]').forEach(x=>x.setAttribute('aria-pressed',String(+(x.dataset.bet||x.dataset.pickBet)===b)));
 if(scroll){const el=ui.track.querySelector('[data-bet="'+b+'"]');el?.scrollIntoView({inline:'center',block:'nearest',behavior:'smooth'})}
}
function controls(){
 const st=G.state;app.classList.toggle('busy',st==='spin'||st==='count'||st==='auto');
 ui.start.classList.toggle('stop',st==='spin'||(st==='auto'&&G.auto&&!G.auto.ultra));
 ui.start.classList.toggle('collect',st==='count');
 ui.icon.innerHTML=st==='count'?ICON.tray:(st==='spin'||st==='auto')?'':ICON.spin;
 ui.start.setAttribute('aria-label',st==='spin'?'Oprește toate rolele':st==='count'?'Afișează imediat câștigul':st==='auto'?'Oprește rotirile automate':'Pornește rotirea. Ține apăsat pentru Turbo');
 if(st==='decide'){ui.left.innerHTML=ICON.x2;ui.left.setAttribute('aria-label','Dublează câștigul');ui.left.disabled=false;ui.left.className='vc-round';
  ui.right.innerHTML=ICON.tray;ui.right.setAttribute('aria-label','Încasează');ui.right.disabled=false;ui.right.className='vc-round'}
 else{ui.left.className='vc-round green';ui.right.className='vc-round blue';
  ui.left.innerHTML=G.auto?'<span class="vc-count">'+(G.auto.left===Infinity?'∞':G.auto.left)+'</span>':ICON.auto;
  ui.left.setAttribute('aria-label',G.auto?'Oprește rotirile automate, rămase '+(G.auto.left===Infinity?'nelimitat':G.auto.left):'Rotiri automate');
  ui.left.disabled=(st!=='idle'&&!G.auto);ui.right.innerHTML=ICON.coins;ui.right.setAttribute('aria-label','Opțiuni de pariere');ui.right.disabled=st!=='idle'}
 betLabels();
}
function idle(){
 G.state='idle';controls();setBalance(shownBalance());setWinBox('ULTIMUL CÂȘTIG:',G.lastWin);msg('VĂ RUGĂM PLASAȚI PARIUL');
}
function toast(t,ms=2600){const el=$('#vc-toast');el.textContent=t;el.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>el.hidden=true,ms)}

// ---------- round ----------
let presenting=null;
async function spin(){
 if(G.state!=='idle'&&G.state!=='decide'&&G.state!=='auto')return;
 if(G.state==='decide')collect(true);
 const bet=G.bet;
 if(shownBalance()<bet){if(REAL&&EMBED)parent.postMessage({type:'apex:low-balance'},location.origin);toast('Credite insuficiente pentru miza aleasă.');stopAuto();G.turbo=false;idle();return}
 G.roundBet=bet;clearWin();
 if(G.state!=='auto')G.state='spin';
 // the stake is taken now, before the reels finish
 setBalance(shownBalance()-bet);setWinBox('ULTIMUL CÂȘTIG:',G.lastWin);msg('');controls();sfx.start();
 const ultra=G.auto?.ultra;
 G.spinT0=performance.now();if(!ultra)startReels();
 let ans;
 try{ans=await serverSpin(bet)}
 catch(e){
  if(!ultra){const now=performance.now();reels.forEach(r=>{r.result=Math.floor(Math.random()*r.strip.length);land(r,now,true)});kick()}
  if(typeof e.balanceCents==='number'){G.serverBal=e.balanceCents;G.pending=0}
  else try{G.serverBal=(await fetchSession()).balanceCents;G.pending=0}catch{}
  await wait(200);stopAuto();idle();toast(e.message||'Rotirea a eșuat.');return;
 }
 G.serverBal=ans.balanceCents;G.round=ans.round;G.roundId=ans.roundId;tellBalance(ans.balanceCents);
 if(ultra){setStops(ans.round.stops)}
 else{await setResult(ans.round.stops,{first:S.spd===2?120:S.fast||G.turbo||G.auto?.fast?260:620,gap:S.spd===2?45:S.fast||G.turbo||G.auto?.fast?90:170});}
 await expandCrowns(ans.round);
 const win=ans.winCents;
 if(!win){G.lastWin=G.lastWin;if(G.auto)return afterAuto(0);if(G.turbo)return turboNext();idle();return}
 G.pending=win;setBalance(shownBalance());
 await present(ans.round,win);
}
async function present(round,win){
 const wins=[...round.lines,...round.scatters];
 const auto=!!G.auto,ultra=G.auto?.ultra;
 if(!auto)G.state='count';controls();sfx.win();
 if(ultra){collect(true);setWinBox('ULTIMUL CÂȘTIG:',G.lastWin);return afterAuto(win)}
 let skip=false,done=false;const fast=S.fast||G.turbo||auto;
 presenting={skip:()=>{skip=true}};
 // count the win up while the paying lines take turns
 const dur=Math.min(4200,Math.max(900,(win/G.roundBet)*260))/(S.spd===2?3:fast?2:1);
 const t0=performance.now();let i=0,nextLine=0;
 const per=S.spd===2?500:fast?650:1100;
 await new Promise(res=>{
  const tick=now=>{
   if(now>=nextLine&&wins.length){showWin(wins[i%wins.length]);i++;nextLine=now+per}
   const u=skip?1:Math.min(1,(now-t0)/dur);setWinBox('CÂȘTIG:',Math.round(win*u));if(Math.random()<.35)sfx.tick();
   if(u>=1){res();return}
   requestAnimationFrame(tick)};requestAnimationFrame(tick)});
 presenting=null;setWinBox('CÂȘTIG:',win);
 if(auto){await wait(fast?350:700);collect(true);setWinBox('ULTIMUL CÂȘTIG:',G.lastWin);if(!G.auto){idle();return}return afterAuto(win)}
 if(G.turbo){collect(true);return turboNext()}
 if(win<=GAMBLE_CAP*G.roundBet){
  G.state='decide';controls();
  // keep showing the paying lines while the player decides
  (async()=>{let j=i;while(G.state==='decide'&&wins.length){showWin(wins[j%wins.length]);j++;await wait(1100)}})();
 }else{collect()}
}
function collect(silent){
 if(!G.pending){if(!silent)idle();return}
 G.lastWin=G.pending;G.pending=0;clearWin();
 if(!silent)idle();else setBalance(shownBalance());
}

// ---------- autoplay ----------
function startAuto(n,{ultra=false,stops=null}={}){
 if(G.state!=='idle'&&G.state!=='decide')return;
 if(G.state==='decide')collect();
 G.auto={left:n,ultra,stops:stops||autoStops(),startBal:shownBalance(),fast:ultra};
 G.state='auto';controls();nextAuto();
}
function autoStops(){return store.get('vc-autostops',{down:0,single:0,up:0})}
async function nextAuto(){
 if(!G.auto)return idle();
 if(G.auto.left!==Infinity&&G.auto.left<=0){stopAuto();return idle()}
 if(G.auto.left!==Infinity)G.auto.left--;controls();
 await spin();
}
async function afterAuto(win){
 const a=G.auto;if(!a){idle();return}
 const bal=shownBalance(),st=a.stops;
 const why=st.down>0&&a.startBal-bal>=st.down?'Autoplay oprit: soldul a scăzut cu limita aleasă.':st.single>0&&win>st.single?'Autoplay oprit: un câștig a depășit limita aleasă.':st.up>0&&bal-a.startBal>=st.up?'Autoplay oprit: soldul a crescut cu limita aleasă.':'';
 if(why){stopAuto();idle();toast(why);return}
 await wait(a.ultra?150:300);
 if(!G.auto){idle();return}
 nextAuto();
}
function stopAuto(){if(G.auto){G.auto=null;controls()}}

// ---------- turbo (hold Start) ----------
function turboNext(){if(G.turbo){G.state='idle';spin()}else idle()}

// ---------- gamble ----------
const gEl=$('#vc-gamble'),card=$('#vc-card'),face=card.querySelector('.vc-card-face');
let gam=null;
const hist=store.get('vc-hist',[]);
function renderHist(){$('#vc-g-hist').innerHTML='<img src="art/back-red.svg" alt="">'+hist.slice(0,5).map(c=>'<img src="art/face-'+(c==='red'?'heart':'spade')+'.svg" alt="'+(c==='red'?'roșu':'negru')+'">').join('')}
function openGamble(){
 if(G.state!=='decide')return;
 G.state='gamble';gam={amount:G.pending,step:0,busy:false};
 clearWin();renderHist();gamUI();card.classList.remove('flip');card.classList.add('pulse');$('#vc-g-win').hidden=true;
 $('#vc-g-btns').classList.remove('off');gEl.classList.remove('out');gEl.hidden=false;
}
function gamUI(){
 $('#vc-g-cur').textContent=fmt(gam.amount);$('#vc-g-pos').textContent=fmt(gam.amount*2);
 $('#vc-g-tries').textContent=GAMBLE_STEPS-gam.step;$('#vc-g-bal').textContent=fmt(shownBalance());$('#vc-g-wincnt').textContent=fmt(gam.amount);
}
async function pick(choice){
 if(!gam||gam.busy)return;
 if(choice==='collect'){closeGamble(true);return}
 gam.busy=true;$('#vc-g-btns').classList.add('off');
 let res;
 try{res=await serverDouble(G.roundId,gam.step,choice)}
 catch(e){gam.busy=false;$('#vc-g-btns').classList.remove('off');toast(e.message);return}
 gam.step++;$('#vc-g-tries').textContent=GAMBLE_STEPS-gam.step;
 card.classList.remove('pulse');face.style.backgroundImage='url(art/face-'+(res.color==='red'?'heart':'spade')+'.svg)';
 sfx.flip();card.classList.add('flip');hist.unshift(res.color);hist.length=Math.min(hist.length,5);store.set('vc-hist',hist);
 await wait(450);renderHist();
 G.serverBal=res.balanceCents;tellBalance(res.balanceCents);
 if(res.amount>0){
  sfx.win();gam.amount=res.amount;G.pending=res.amount;
  $('#vc-g-win-amt').textContent=fmt(res.amount);$('#vc-g-win').hidden=false;
  await wait(1300);$('#vc-g-win').hidden=true;gamUI();
  if(gam.step>=GAMBLE_STEPS){await wait(300);closeGamble(true);return}
  // next card face down, same three choices
  card.classList.remove('flip');await wait(460);card.classList.add('pulse');
  gam.busy=false;$('#vc-g-btns').classList.remove('off');
 }else{
  sfx.lose();G.pending=0;G.lastWin=0;$('#vc-g-cur').textContent=fmt(0);$('#vc-g-pos').textContent=fmt(0);$('#vc-g-wincnt').textContent=fmt(0);$('#vc-g-bal').textContent=fmt(shownBalance());
  await wait(1300);closeGamble(false);
 }
}
async function closeGamble(win){
 gEl.classList.add('out');await wait(550);gEl.hidden=true;gam=null;
 if(win)collect();else{G.lastWin=0;idle()}
}

// ---------- jackpots (Vegas Games pools) ----------
async function jackpots(){
 let j=null;
 try{j=parent!==window&&parent.VGapp?.state?.()?.jackpot}catch{}
 if(!j)try{const r=await fetch('/api/club',{credentials:'same-origin'});if(r.ok)j=(await r.json()).jackpot}catch{}
 if(!j?.pools)return;
 document.querySelectorAll('[data-jp]').forEach(b=>{const v=j.pools[b.dataset.jp];if(v!=null)b.textContent=fmt(Math.floor(v))});
}

// ---------- menu ----------
const menu=$('#vc-menu'),body=$('#vc-m-body');
function openMenu(tab){if(G.state==='decide')collect();if(G.state!=='idle')return;menu.hidden=false;showTab(tab)}
function showTab(tab){
 menu.dataset.page=tab;
 document.querySelectorAll('.vc-m-tabs button').forEach(b=>b.dataset.tab===tab?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
 $('#vc-menu-title').textContent={settings:'SETĂRILE JOCULUI',auto:'SETĂRI AUTOPLAY',info:'INFORMAȚII'}[tab];
 body.scrollTop=0;body.innerHTML=tab==='settings'?settingsHTML():tab==='auto'?autoHTML():infoHTML();
 if(tab==='auto')bindAuto();
}
const sw=(k,on,label)=>'<div class="vc-row"><span>'+label+'</span><button type="button" class="vc-switch" role="switch" data-set="'+k+'" aria-checked="'+on+'" aria-label="'+label+'"><i></i></button></div>';
function settingsHTML(){return sw('sound',S.sound,'Sunet')+'<div class="vc-row"><span>Viteza rotirii</span><div class="vc-seg3" role="group" aria-label="Viteza rotirii">'+['Normală','Rapidă','Foarte rapidă'].map((l,i)=>'<button type="button" data-spd="'+i+'" aria-pressed="'+(S.spd===i)+'">'+l+'</button>').join('')+'</div></div>'}
let autoPick=10;
function autoHTML(){
 const bal=shownBalance(),st=autoStops(),bet=G.bet;
 const sl=(k,label,max,v)=>'<div class="vc-slider"><label for="vc-s-'+k+'"><span>'+label+'</span><b id="vc-sv-'+k+'">'+fmt(Math.min(v,max))+' cr.</b></label><input id="vc-s-'+k+'" type="range" min="0" max="'+max+'" step="'+Math.max(1,Math.round(max/200))+'" value="'+Math.min(v,max)+'" data-stop="'+k+'"><div class="vc-range"><span>0.00 cr.</span><span>'+fmt(max)+' cr.</span></div></div>';
 return '<h3 class="green">STOP AUTO</h3>'+sl('down','Dacă soldul scade cu',Math.max(bet,bal),st.down)+sl('single','Dacă un câștig unic depășește',bet*100,st.single)+sl('up','Dacă soldul crește cu',Math.max(bet,bal*2),st.up)
 +'<div class="vc-autocount">'+[10,20,50,100,Infinity].map(n=>'<button type="button" data-auton="'+n+'" aria-pressed="'+(n===autoPick)+'"><b>'+(n===Infinity?'∞':n)+'</b><small>Rotiri</small><small>'+(n===Infinity?'':fmt(n*bet)+' cr.')+'</small></button>').join('')+'</div>'
 +'<button type="button" class="vc-greenbtn" data-auto-go>JUCAȚI ACUM</button>'
 +'<div class="vc-ultra">ULTRA PLAY</div><p>Ultra Play este un mod de joc automat ultra-rapid, fără animația de învârtire a rolelor. Folosește numărul de rotiri și limitele de oprire alese mai sus.</p><button type="button" class="vc-greenbtn" data-ultra-go>CĂTRE ULTRA PLAY</button>'
 +'<div class="vc-m-foot"><span>BALANȚĂ: '+fmt(bal)+' cr.</span><span>PARIU: '+fmt(bet)+' cr.</span></div>';
}
function bindAuto(){
 body.querySelectorAll('[data-stop]').forEach(i=>i.oninput=()=>{const st=autoStops();st[i.dataset.stop]=+i.value;store.set('vc-autostops',st);$('#vc-sv-'+i.dataset.stop).textContent=fmt(+i.value)+' cr.'});
}
function payRows(sym){const p=sym===DOLLAR?DOLLAR_PAY:sym===STAR?STAR_PAY:PAY[sym];return Object.keys(p).sort((a,b)=>b-a).map(n=>'<tr><td>x'+n+'</td><td>'+fmt(Math.round(p[n]*(sym===DOLLAR||sym===STAR?G.bet:G.bet/10)))+' cr.</td></tr>').join('')}
function payBox(syms){return '<div><div class="ims">'+syms.map(s=>'<img src="'+art(s)+'" alt="'+NAMES[s]+'">').join('')+'</div><table>'+payRows(syms[0])+'</table></div>'}
function lineSvg(n){const rows=LINES[n];const pts=rows.map((r,c)=>(10+c*20)+','+(10+r*20)).join(' ');let g='';for(let c=0;c<5;c++)for(let r=0;r<3;r++)g+='<rect x="'+(1+c*20)+'" y="'+(1+r*20)+'" width="18" height="18" fill="'+(rows[c]===r?LINE_COLORS[n]+'55':'#222')+'" stroke="#444"/>';return '<figure><svg viewBox="0 0 102 62">'+g+'<polyline points="'+pts+'" fill="none" stroke="'+LINE_COLORS[n]+'" stroke-width="3" stroke-linejoin="round"/></svg><figcaption>Linia '+(n+1)+'</figcaption></figure>'}
function ctlRow(icon,name,text){return '<tr><td><span class="ic">'+icon+'</span></td><td><b>'+name+'</b></td><td>'+text+'</td></tr>'}
function infoHTML(){
 const b=fmt(G.bet);
 return '<h3 style="margin-top:0">VEGAS CROWN</h3>'
 +'<h3>Introducere</h3><p>Vegas Crown este un slot cu 5 role, 3 rânduri și 10 linii fixe, jucat pe credite virtuale Vegas Games, fără valoare monetară. Jocul are 11 simboluri: 8 fructe și simboluri clasice, Coroana (Wild care se extinde) și două simboluri Scatter, Dolarul și Steaua. Toate combinațiile se plătesc de la stânga la dreapta, cu excepția simbolurilor Scatter.</p>'
 +'<h3>Wild</h3><p><img src="'+art(WILD)+'" alt="" width="70"><br>Coroana apare doar pe rolele 2, 3 și 4. Când apare, se extinde pe toată rola și înlocuiește toate simbolurile, cu excepția <img src="'+art(DOLLAR)+'" alt="Dolar" width="22"> și <img src="'+art(STAR)+'" alt="Stea" width="22">. Coroana nu formează câștiguri singură. Un Scatter acoperit de o coroană extinsă nu se mai numără.</p>'
 +'<h3>Scatter</h3><div class="vc-pay">'+payBox([DOLLAR])+'<div><div class="ims"><img src="'+art(STAR)+'" alt="Stea"></div><table>'+payRows(STAR)+'</table><small style="text-align:center">doar pe rolele 1, 3 și 5</small></div></div><p>Dolarul plătește oriunde pe role, 3, 4 sau 5 bucăți. Steaua plătește când apare pe rolele 1, 3 și 5 în aceeași rotire. Câștigurile Scatter se înmulțesc cu miza totală și se adaugă la câștigurile de pe linii.</p>'
 +'<h3>Tabel de plăți</h3><p>Valorile sunt calculate pentru miza curentă, '+b+' cr.</p><div class="vc-pay">'+payBox([0])+payBox([1,2])+payBox([3])+payBox([4,5])+payBox([6,7])+'</div>'
 +'<h3>Jackpot Vegas Games</h3><p>Cele patru casete de sus arată fondurile jackpotului Vegas Games: <img src="art/suit-club.svg" alt="" width="16"> Bronz (nivelul 1), <img src="art/suit-diamond.svg" alt="" width="16"> Argint (nivelul 2), <img src="art/suit-heart.svg" alt="" width="16"> Rubin (nivelul 3) și <img src="art/suit-spade.svg" alt="" width="16"> Aur (nivelul 4, cel mai mare). Jackpotul se poate declanșa la orice rotire cu credite, independent de simbolurile de pe role. Când se declanșează, se deschide jocul de jackpot Vegas Games, unde întorci cărți până când trei cărți ale aceluiași nivel îți dau premiul. În modul demo jackpotul nu se declanșează.</p>'
 +'<h3>Gamble</h3><p>După un câștig de cel mult '+GAMBLE_CAP+' de mize totale ('+fmt(GAMBLE_CAP*G.bet)+' cr. la miza curentă) apare butonul ×2. Acesta deschide masa de cărți: alegi Negru <img src="art/suit-spade.svg" alt="" width="16"> sau Roșu <img src="art/suit-heart.svg" alt="" width="16">. Dacă ghicești culoarea cărții, suma se dublează și poți alege din nou. Dacă nu, suma riscată se pierde și revii la role. Încasează adaugă suma curentă în Balanță. Ai cel mult '+GAMBLE_STEPS+' încercări pentru fiecare câștig; după a treia alegere câștigată suma se încasează automat. Culoarea fiecărei cărți este stabilită de server, independent de istoric. Istoricul arată ultimele cinci cărți.</p>'
 +'<h3>Linii de plată și reguli</h3><div class="vc-linegrid">'+LINES.map((_,i)=>lineSvg(i)).join('')+'</div><p>Toate plățile sunt pentru combinații de simboluri identice pe linii, de la rola din stânga spre dreapta, pe role alăturate. Pe fiecare linie se plătește doar cea mai mare combinație. Câștigurile simultane de pe linii diferite se adună. Câștigul de linie este valoarea din tabel pentru miza curentă (miza totală împărțită egal la cele 10 linii). Defecțiunile anulează toate plățile și jocurile.</p>'
 +'<h3>Cum să pariezi</h3><p>Alegi miza din banda de sub role sau din Opțiunile de pariere (butonul cu monede). Atingerea unei mize din banda de sub role pornește direct o rotire cu acea miză; glisarea benzii doar o derulează. Miza este fixată și scăzută din Balanță o singură dată, la pornirea rotirii. Mize: 0.10 – 100.00 cr.</p>'
 +'<h3>Comenzi</h3><table class="vc-ctltab">'
 +ctlRow(ICON.spin,'Start','Pornește rotirea. În timpul rotirii devine Stop și oprește toate rolele, afișând rezultatul deja stabilit. Ține apăsat pentru Turbo: rotirile se succed rapid cât timp ții degetul pe buton.')
 +ctlRow(ICON.tray,'Încasează','În timpul numărării afișează imediat totalul. După numărare adaugă câștigul în Balanță.')
 +ctlRow(ICON.x2,'Gamble','Duce câștigul la masa de cărți.')
 +ctlRow(ICON.auto,'Autoplay','Deschide alegerea rapidă: 10, 20, 50, 100 sau ∞ rotiri. În timpul Autoplay arată rotirile rămase; atingerea îl oprește.')
 +ctlRow(ICON.coins,'Opțiuni de pariere','Deschide grila cu toate mizele.')
 +ctlRow('<b style="font-size:12px">▸▸▸▸</b>','Rotire rapidă','Pornește sau oprește rotirea rapidă (aceeași setare ca în Setările jocului).')
 +ctlRow('<b style="font-size:12px">▸|</b>','Ultra Play','Deschide pagina Autoplay, unde pornești Ultra Play.')
 +ctlRow(ICON.sound,'Sunet','Pornește sau oprește sunetul.')
 +ctlRow(ICON.menu,'Meniu','Setări, Autoplay și Informații.')
 +ctlRow(ICON.home,'Lobby','Închide jocul și revine în Vegas Games.')+'</table>'
 +'<h3>Întreruperi și recuperare</h3><p>Rezultatul fiecărei rotiri cu credite este stabilit și înregistrat de serverul Vegas Games înainte de animație. Dacă legătura se întrerupe, apasă din nou Start: aceeași rotire este reluată fără o a doua debitare. Un câștig este deja în contul tău când apare pe ecran; dacă închizi jocul înainte să-l încasezi, el rămâne în Balanță. Dacă legătura se întrerupe la masa de cărți, apasă din nou aceeași culoare: alegerea nu se înregistrează de două ori.</p>'
 +'<h3>Autoplay</h3><p>Autoplay joacă numărul ales de rotiri cu miza curentă și încasează automat câștigurile, fără Gamble. Se oprește la zero rotiri rămase, la atingerea butonului de rotiri rămase sau când se atinge una dintre limitele din pagina Autoplay: scăderea soldului, un câștig unic mai mare decât limita sau creșterea soldului. O limită de 0.00 este dezactivată.</p>'
 +'<h3>Glosar</h3><ul><li><b>Balanță</b> – creditele tale virtuale disponibile.</li><li><b>Câștig</b> – suma câștigată în runda curentă.</li><li><b>Linie de plată</b> – traseul pe care se citește o combinație.</li><li><b>Wild</b> – simbol care le înlocuiește pe celelalte.</li><li><b>Scatter</b> – simbol care plătește oriunde, fără linie.</li><li><b>Gamble</b> – dublaj la cărți, roșu sau negru.</li><li><b>Autoplay</b> – rotiri automate.</li><li><b>Ultra Play</b> – rotiri automate fără animație.</li><li><b>Turbo</b> – rotiri rapide cât timp ții apăsat Start.</li></ul>'
 +'<p style="color:#888;font-size:12px">Vegas Crown v1.0.0 · Vegas Games · credite virtuale fără valoare monetară'+(REAL?'':' · modul demo')+'</p>';
}

// ---------- events ----------
let hold=null,pressedAt=0;
ui.start.addEventListener('pointerdown',e=>{
 if(G.state!=='idle'&&G.state!=='decide')return;
 pressedAt=performance.now();
 hold=setTimeout(()=>{hold=null;G.turbo=true;ui.start.classList.add('turbo');spin()},600);
});
const endHold=()=>{if(hold){clearTimeout(hold);hold=null}if(G.turbo){G.turbo=false;ui.start.classList.remove('turbo')}};
ui.start.addEventListener('pointerup',endHold);ui.start.addEventListener('pointercancel',endHold);ui.start.addEventListener('pointerleave',endHold);
ui.start.addEventListener('click',()=>{
 if(pressedAt&&performance.now()-pressedAt>600){pressedAt=0;return}pressedAt=0;
 if(G.state==='spin')return stopAll();
 if(G.state==='count')return presenting?.skip();
 if(G.state==='auto'){if(G.auto&&!G.auto.ultra)stopAll();return}
 spin();
});
// a tap anywhere on the reels stops them too
$('#vc-board').addEventListener('pointerdown',e=>{if(G.state==='spin'&&!e.target.closest('.vc-sheet'))stopAll();else if(G.state==='count')presenting?.skip()});
ui.left.onclick=()=>{
 if(G.state==='decide')return openGamble();
 if(G.auto){stopAuto();return}
 if(G.state==='idle')openAutoPick();
};
ui.right.onclick=()=>{if(G.state==='decide')return collect();if(G.state==='idle')toggleBetPanel(true)};
function toggleBetPanel(on){$('#vc-betpanel').hidden=!on;if(on)$('#vc-bp-grid [aria-pressed=true]')?.focus()}
document.addEventListener('click',e=>{
 const t=e.target;
 if(t.closest('[data-close-bets]'))return toggleBetPanel(false);
 const pb=t.closest('[data-pick-bet]');if(pb){selectBet(+pb.dataset.pickBet,true);toggleBetPanel(false);if(G.state==='decide'){}return}
 if(t.closest('[data-close-menu]')){menu.hidden=true;return}
 const tab=t.closest('.vc-m-tabs [data-tab]');if(tab)return showTab(tab.dataset.tab);
 const sp=t.closest('[data-spd]');if(sp){setSpd(+sp.dataset.spd);return}const s=t.closest('[data-set]');if(s){const k=s.dataset.set;S[k]=!S[k];store.set('vc-'+k,S[k]);s.setAttribute('aria-checked',S[k]);syncToggles();return}
 const an=t.closest('[data-auton]');if(an){autoPick=+an.dataset.auton;body.querySelectorAll('[data-auton]').forEach(x=>x.setAttribute('aria-pressed',String(+x.dataset.auton===autoPick)));return}
 if(t.closest('[data-auto-go]')){menu.hidden=true;startAuto(autoPick);return}
 if(t.closest('[data-ultra-go]')){menu.hidden=true;startAuto(autoPick,{ultra:true});return}
 const gp=t.closest('[data-pick]');if(gp)return pick(gp.dataset.pick);
});
// bet strip: a tap plays that bet, a swipe only scrolls
let sx=0,sy=0,moved=false;
ui.track.addEventListener('pointerdown',e=>{sx=e.clientX;sy=e.clientY;moved=false});
ui.track.addEventListener('pointermove',e=>{if(Math.abs(e.clientX-sx)>8||Math.abs(e.clientY-sy)>8)moved=true});
ui.track.addEventListener('click',e=>{
 const b=e.target.closest('[data-bet]');if(!b||moved)return;
 if(G.state==='spin'||(G.state==='auto'&&G.auto&&!G.auto.ultra))return stopAll();
 if(G.state==='count')return presenting?.skip();
 if(G.state==='idle'||G.state==='decide'){selectBet(+b.dataset.bet);spin()}
});
function openAutoPick(){
 const p=$('#vc-autopick'),l=p.querySelector('.vc-autolist'),r=ui.left.getBoundingClientRect(),a=app.getBoundingClientRect();
 l.innerHTML=[10,20,50,100,Infinity].map(n=>'<button type="button" data-autoq="'+n+'">'+(n===Infinity?'∞':n)+'</button>').join('')+'<button type="button" data-autoq="ultra" aria-label="Ultra Play">▸|</button>';
 p.hidden=false;l.style.left=(r.left-a.left+r.width/2-l.offsetWidth/2)+'px';l.style.top=(r.top-a.top-l.offsetHeight-8)+'px';
}
$('#vc-autopick').addEventListener('click',e=>{
 const q=e.target.closest('[data-autoq]');$('#vc-autopick').hidden=true;if(!q)return;
 if(q.dataset.autoq==='ultra'){openMenu('auto');return}
 startAuto(+q.dataset.autoq);
});
const SPD=['Viteză normală','Viteză rapidă','Viteză foarte rapidă'];function setSpd(v){S.spd=v;store.set('vc-spd',v);syncToggles();toast(SPD[v],1200)}$('#vc-fastbtn').onclick=()=>setSpd((S.spd+1)%3);
$('#vc-ultrabtn').onclick=()=>{if(G.state==='idle')openMenu('auto')};
$('#vc-sound').onclick=()=>{S.sound=!S.sound;store.set('vc-sound',S.sound);syncToggles()};
$('#vc-menu-btn').onclick=()=>{if(G.state==='idle'||G.state==='decide')openMenu('settings')};
$('#vc-home').onclick=()=>{if(G.state!=='idle'&&G.state!=='decide')return;if(G.state==='decide')collect();try{const b=parent.document.getElementById('playerClose');if(EMBED&&b){b.click();return}}catch{}location.href='/'};
function syncToggles(){
 $('#vc-sound').innerHTML=S.sound?ICON.sound:ICON.mute;$('#vc-sound').setAttribute('aria-pressed',S.sound);
 const fb=$('#vc-fastbtn');fb.setAttribute('aria-pressed',S.fast);fb.dataset.stage=S.spd;fb.querySelector('span').textContent=['▸▸','▸▸▸','▸▸▸▸'][S.spd];fb.setAttribute('aria-label',SPD[S.spd]);body.querySelectorAll('[data-spd]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.spd===S.spd)));
 body.querySelectorAll('[data-set]').forEach(s=>s.setAttribute('aria-checked',S[s.dataset.set]));
}
addEventListener('keydown',e=>{if(e.code==='Space'&&menu.hidden&&!e.repeat&&document.activeElement?.tagName!=='INPUT'){e.preventDefault();ui.start.click()}});
// ---------- layout ----------
// The scene is sized once per screen change: the game group (jackpots to speed buttons) gets the largest width that
// still fits the height, and spare height goes to the two gaps outside the group. Runs on rotation, fullscreen and
// when the browser bar shows or hides; a running round keeps going.
const gaps=[...app.querySelectorAll('.vc-gap')];
function fit(){
 const cs=getComputedStyle(app),padT=parseFloat(cs.paddingTop)||0,padB=parseFloat(cs.paddingBottom)||0;
 const vw=app.clientWidth,vh=app.clientHeight-padT-padB;if(!vw||!vh)return;
 app.style.setProperty('--w','100px');
 let h=0;for(const el of app.children){if(gaps.includes(el)||el.hidden)continue;const st=getComputedStyle(el);if(st.position==='absolute'||st.display==='none')continue;h+=el.getBoundingClientRect().height+(parseFloat(st.marginTop)||0)+(parseFloat(st.marginBottom)||0)}
 const w=Math.max(200,Math.floor(Math.min(vw,vh*100/Math.max(h,1))));
 app.style.setProperty('--w',w+'px');app.style.setProperty('--k',String(Math.round(w/390*1000)/1000));
 const top=$('#vc-top').getBoundingClientRect(),board=$('#vc-board').getBoundingClientRect(),ar=app.getBoundingClientRect();
 app.style.setProperty('--g-top',Math.round(top.bottom-ar.top)+'px');
 app.style.setProperty('--bp-max',Math.round(ar.bottom-padB-board.top-8)+'px');
 reels.forEach(draw);
 if(G.state==='decide'||G.state==='count')clearWin();
}
let fitQ=0;const refit=()=>{cancelAnimationFrame(fitQ);fitQ=requestAnimationFrame(fit)};
addEventListener('resize',refit);addEventListener('orientationchange',refit);visualViewport?.addEventListener('resize',refit);document.addEventListener('fullscreenchange',refit);
if(window.ResizeObserver)new ResizeObserver(refit).observe(app);
fit();

// ---------- boot ----------
(async()=>{
 renderBets();syncToggles();
 setStops(STRIPS.map(s=>Math.floor(Math.random()*s.length)));
 requestAnimationFrame(()=>{reels.forEach(draw);selectBet(G.bet,true)});
 try{G.serverBal=(await fetchSession()).balanceCents}catch(e){toast(e.message)}
 app.classList.remove('vc-loading');idle();
 jackpots();setInterval(jackpots,15000);
})();
