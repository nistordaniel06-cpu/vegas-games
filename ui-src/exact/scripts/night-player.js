import {atlas} from '../public/atlas.js';
import {atlasRound} from './atlas-math.js';
import {arcade} from '../public/arcade.js';
import {karmaRound,prismRound} from './arcade-math.js';
import {prismReels} from './prism-reels.js';
import {startReels} from './night-reels.js';
import {nights,nightHelp} from '../public/nights.js';
import {nightRound} from './night-math.js';
import {offerDouble,cgSound} from './double.ts';
const slug=location.pathname.split('/').filter(Boolean)[1];
const atlasIndex=atlas.findIndex(c=>c.slug===slug);
const pack=atlas[atlasIndex];
const guest=pack||arcade.find(c=>c.slug===slug);
const cfg=guest||nights.find(c=>c.slug===slug);
const width=guest?.cols||5;
const base=pack?'/atlas-art/'+slug+'/':guest?'/arcade-art/'+slug+'/':'/play/'+cfg.art+'/assets/art/';
const $=id=>document.getElementById(id);
const bets=[1,2,3,5,10,15,20,25,30,40,50,75,100,150,200].map(c=>c*100);
const real=!new URLSearchParams(location.search).has('demo');
const fmt=cents=>(cents/100).toFixed(2).replace('.',',').replace(/^(-?\d+)(?=,)/,m=>m.replace(/\B(?=(\d{3})+(?!\d))/g,'.'));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const rng={next:()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296};
let balance=0,stake=0,busy=true,spinning=null,ready=false,pending=null,lowShown=false;
document.body.classList.toggle('embedded',window.parent!==window);
if(!guest)document.body.style.setProperty('--bg','url('+base+'bg.webp)');
else {document.body.dataset.arcade=slug;document.querySelector('header small').textContent=(pack?'CRX CASINO · ATLAS':'CRX CASINO · ARCADE');$('reels').style.gridTemplateColumns='repeat('+width+',1fr)';if(pack)document.body.style.setProperty('--bg','url('+base+'cover.svg)')}
document.body.style.setProperty('--accent',cfg.accent);
const columns=Array.from({length:width},()=>{
 const col=document.createElement('div');col.className='reel-column';$('reels').append(col);return col;
});
function makeCell(){
 const cell=document.createElement('div');cell.className='cell';
 cell.innerHTML='<img alt=""><em hidden></em>';return cell;
}
const cells=Array.from({length:width*3},(_,i)=>{const cell=makeCell();columns[i%width].append(cell);return cell});
function draw(cell,id,coin=0,hit=false){
 const img=cell.firstChild,label=cell.lastChild;
 img.src=pack?base+id+'.svg':guest?base+id+'.webp':base+'symbols/'+cfg.symbols[id]+'.webp';img.alt=pack?(cfg.symbols[id]||'Wild').replaceAll('-',' '):guest?'Simbol '+(id+1):cfg.symbols[id];
 const text=pack?(id===pack.scatter?'BONUS':pack.wild.includes(id)||id===pack.count?'WILD':''):guest?(slug==='karma-club'&&id===9?'WILD':''):coin?'×'+coin:['WILD','SCATTER','HOLD'][id-5];
 label.textContent=text||'';label.hidden=!text;cell.classList.toggle('hit',hit||!!coin);
}
function paint(grid,hits=[],coins){
 cells.forEach((cell,i)=>draw(cell,grid[i],coins?.[i],hits.includes(i)));
}
const roll=()=>{cgSound.setRolling(true);return (slug==='prism-vault'?prismReels:startReels)(columns,makeCell,draw,guest?.count||cfg.symbols.length,i=>cgSound.reelStop(i))};
function controls(){
 // While the reels roll the same button stops them.
 $('spin').disabled=busy?!spinning:(!ready||(!pending&&balance<bets[stake]));
 const retry=!!pending&&!busy;$('spin').toggleAttribute('data-retry',retry);$('spin').toggleAttribute('data-stop',busy&&!!spinning);$('spin').querySelector('.spinText').textContent=busy&&spinning?'Stop':retry?'Reia':'Spin';$('spin').setAttribute('aria-label',busy&&spinning?'Oprește rolele':retry?'Reia aceeași rotire':'Spin');
 if(ready&&!busy&&!pending&&balance<bets[stake])message(balance<bets[0]?'Sold insuficient. Verifică soldul în profil.':'Sold insuficient pentru această miză. Scade miza cu „−”.');
 else if(lowShown&&balance>=bets[stake]&&!busy)message('');
 lowShown=ready&&!busy&&!pending&&balance<bets[stake];
 $('bet-down').disabled=busy||!!pending||stake===0;
 $('bet-up').disabled=busy||!!pending||stake===bets.length-1;
 $('m-bet').textContent=(bets[stake]/100).toFixed(2);
}
function setBalance(v){balance=v;$('balance').textContent=fmt(v)}
function message(v){$('status').textContent=v}
const standard=guest?.tag||cfg.lines+' linii · Hold & Win';
$('mode').textContent=standard;
$('help').textContent=guest?.help||nightHelp(cfg);
$('info').onclick=()=>$('rules').showModal();
const soundIcon=m=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h4L13 5v14l-5-4.5H4z" fill="currentColor" stroke="none"/>'+(m?'<path d="M16.5 9.5 21 14.5M21 9.5l-4.5 5"/>':'<path d="M16 9q2.5 3 0 6M18.5 6.5q4 5.5 0 11"/>')+'</svg>';
const soundBtn=$('sound');const showSound=()=>{soundBtn.innerHTML=soundIcon(cgSound.muted);soundBtn.setAttribute('aria-pressed',String(!cgSound.muted))};showSound();soundBtn.onclick=()=>{cgSound.toggle();showSound();cgSound.click()};$('rules').querySelector('button').onclick=()=>$('rules').close();
$('bet-up').onclick=()=>{if(!busy&&stake<bets.length-1){stake++;controls()}};
$('bet-down').onclick=()=>{if(!busy&&stake>0){stake--;controls()}};
async function session(){
 const res=await fetch('/api/game/session?game='+slug,{cache:'no-store'});
 if(res.status===401)parent.postMessage({type:'club:login'},location.origin);
 if(!res.ok)throw Error('Sold indisponibil. Redeschide jocul.');
 return (await res.json()).balanceCents;
}
async function spin(){
 if(busy||!ready)return;
 const bet=bets[stake];
 if(!pending&&balance<bet)return;
 busy=true;const opening=balance;
 const retrying=!!pending;
 pending??={game:slug,key:crypto.randomUUID(),betCents:bet,play:{type:'base'}};
 controls();message('');$('win').textContent='0,00';
 if(!retrying)setBalance(opening-bet);
 spinning=roll();controls();
 try{
  let r;
  if(real){
   const res=await fetch('/api/game/spin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(pending)});
   if(res.status===401){pending=null;parent.postMessage({type:'club:login'},location.origin);throw Error('Sesiunea a expirat.')}
   if(!res.ok){if(res.status<500)pending=null;throw Error((await res.json().catch(()=>({}))).error||'Rotire indisponibilă.')}
   r=await res.json();
  }else{
   const round=pack?atlasRound(atlasIndex,rng):guest?(slug==='karma-club'?karmaRound:prismRound)(rng):nightRound(cfg,rng),winCents=Math.round(round.totalWin*bet);
   r={round,winCents,balanceCents:opening-bet+winCents,roundId:pending.key};
  }
  pending=null;
  if(r.jackpot)parent.postMessage({type:'club:jackpot'},location.origin);
  const {round}=r;
  setBalance(r.balanceCents-r.winCents);
  await spinning.land(round.base.grid);cgSound.setRolling(false);spinning=null;controls();
  paint(round.base.grid,round.base.hits);
  let subtotal=round.base.pay;
  $('win').textContent=fmt(Math.round(subtotal*bet));
  for(const [i,frame] of round.free.entries()){
   await wait(280);$('mode').textContent='Rotire gratuită '+(i+1)+' / '+cfg.free+' · ×'+(frame.multiplier||cfg.mult);
   spinning=roll();controls();await spinning.land(frame.grid);cgSound.setRolling(false);
   spinning=null;controls();paint(frame.grid,frame.hits);subtotal+=frame.pay;$('win').textContent=fmt(Math.round(subtotal*bet));
  }
  for(const frame of round.hold){
   await wait(680);$('mode').textContent='Hold & Win · Reîncercări '+frame.lives;
   paint(round.base.grid.map((id,i)=>frame.coins[i]?7:id),[],frame.coins);cgSound.coin();
  }
  if(round.free.length||round.hold.length)await wait(600);
  $('mode').textContent=standard;setBalance(r.balanceCents);$('win').textContent=fmt(r.winCents);if(r.winCents>0)cgSound.win(r.winCents>=bet*20);else cgSound.lose();
  if(r.winCents>0)await offerDouble({get balance(){return balance/100},setBalance:n=>setBalance(Math.round(n*100)),setWin:n=>{$('win').textContent=fmt(Math.round(n*100))},message},r.winCents/100,r.roundId,real,slug);
 }catch(err){
  spinning?.cancel();
  if(real){try{setBalance(await session())}catch{setBalance(opening)}}
  message(pending?'Conexiune întreruptă. Apasă Reia pentru aceeași rotire.':err.message);
 }finally{spinning?.cancel();spinning=null;cgSound.setRolling(false);busy=false;controls()}
}
$('spin').onclick=()=>{if(busy){spinning?.hurry();return}spin()};
paint(Array.from({length:width*3},(_,i)=>i%(pack?pack.count:8)));
controls();
(async()=>{try{setBalance(real?await session():1000000);ready=true;if(!real)message('Mod demo')}catch(err){message(err.message)}finally{busy=false;controls()}})();
