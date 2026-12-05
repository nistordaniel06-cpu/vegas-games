// CrX progressive jackpot: the lobby band with the four live pools and the
// card game. Every amount and every card comes from the server.
import {esc,credit,when} from './ui.js';
import {sound} from './sound.js';

export const tiers=[['gold','Aur','1%'],['ruby','Rubin','5%'],['silver','Argint','20%'],['bronze','Bronz','74%']];
const name=Object.fromEntries(tiers.map(([k,n])=>[k,n]));
const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;

export function medal(tier,size=''){
 return '<span class="medal '+tier+' '+size+'" aria-hidden="true"><svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="21" class="rim"/><circle cx="24" cy="24" r="16" class="core"/><path class="gem" d="m24 12 3.4 7.1 7.8 1.1-5.7 5.4 1.4 7.7L24 29.6l-6.9 3.7 1.4-7.7-5.7-5.4 7.8-1.1z"/></svg></span>';
}

export function bandHTML(jp,user){
 if(!jp)return '';
 const last=jp.wins?.[0];
 const pending=user?.jackpot&&!user.jackpot.paid;
 return '<section class="jackpots" aria-labelledby="jpHead">'+
  '<div class="jpHead"><h2 id="jpHead"><span class="live" aria-hidden="true"></span>Jackpot CrX</h2><p>Se poate declanșa la orice rotire cu credite</p></div>'+
  (pending?'<div class="jpPending"><span>'+medal('gold','sm')+'<b>Ai declanșat jackpotul!</b> Întoarce cărțile și află premiul.</span><button type="button" class="btn red small" data-jp-open>Joacă acum</button></div>':'')+
  '<div class="jpGrid">'+tiers.map(([k,n,chance])=>'<div class="jp '+k+'">'+medal(k)+'<span class="jpText"><small>'+n+'</small><b class="num" data-jp="'+k+'" data-value="'+(jp.pools[k]||0)+'">'+credit((jp.pools[k]||0)/100)+'</b></span></div>').join('')+'</div>'+
  (last?'<p class="jpWins"><span>Ultimul câștig:</span> <b>'+esc(last.name)+'</b> · Jackpot '+name[last.tier]+' · <b class="num">'+credit(last.amount/100)+'</b> · '+esc(when(last.at))+'</p>':'')+
 '</section>';
}

// Count the pools up to their new values (no motion when the user asks for less).
const shown=new Map();
export function animate(root){
 root.querySelectorAll('[data-jp]').forEach(el=>{
  const k=el.dataset.jp,target=+el.dataset.value,from=shown.get(k)??target;
  shown.set(k,target);
  if(reduce()||from===target){el.textContent=credit(target/100);return}
  const t0=performance.now(),dur=1400;
  const step=now=>{const p=Math.min(1,(now-t0)/dur),v=from+(target-from)*(1-(1-p)**3);el.textContent=credit(Math.floor(v)/100);if(p<1&&el.isConnected)requestAnimationFrame(step)};
  requestAnimationFrame(step);
 });
}

// The card game: 12 face-down cards, three per tier. The first tier to show
// three of a kind wins; the server deals every card.
export function openGame(dialog,ticket,{api,onFinish}){
 let picks=[...ticket.picks],busy=false,finished=ticket.done;
 const counts=()=>Object.fromEntries(tiers.map(([k])=>[k,picks.filter(p=>p.symbol===k).length]));
 dialog.innerHTML='<div class="jpGame"><header><img src="/brand/mono.webp" alt="CrX" width="160" height="59"><h2 id="jpTitle">Jackpot</h2><p>Întoarce cărțile. Primul nivel care adună trei cărți la fel este premiul tău.</p></header>'+
  '<ol class="jpLegend">'+tiers.map(([k,n])=>'<li class="'+k+'" data-tier="'+k+'">'+medal(k,'sm')+'<span>'+n+'</span><i aria-hidden="true"></i><i aria-hidden="true"></i><i aria-hidden="true"></i><span class="sr" data-count></span></li>').join('')+'</ol>'+
  '<div class="jpCards" role="group" aria-label="Cărți de jackpot">'+Array.from({length:12},(_,i)=>'<button type="button" class="jpCard" data-pos="'+i+'" aria-label="Carte '+(i+1)+', neîntoarsă"><span class="jpTurn"><span class="jpBack"><img src="/brand/mono.webp" alt="" width="160" height="59"></span><span class="jpFace"></span></span></button>').join('')+'</div>'+
  '<p class="jpStatus" role="status" aria-live="polite"></p>'+
  '<button type="button" class="btn gold wide" data-jp-done hidden>Încasează</button>'+
  '<button type="button" class="jpLater" data-jp-later>Joc mai târziu</button></div>';
 const status=dialog.querySelector('.jpStatus');
 const paint=(won)=>{
  const c=counts();
  dialog.querySelectorAll('.jpLegend li').forEach(li=>{const n=c[li.dataset.tier];li.querySelectorAll('i').forEach((dot,i)=>dot.classList.toggle('on',i<n));li.querySelector('[data-count]').textContent=n+' din 3';li.classList.toggle('win',won===li.dataset.tier)});
  for(const p of picks){
   const card=dialog.querySelector('[data-pos="'+p.position+'"]');
   if(card.classList.contains('open'))continue;
   card.querySelector('.jpFace').innerHTML=medal(p.symbol,'lg')+'<b>'+name[p.symbol]+'</b>';
   card.classList.add('open',p.symbol);card.disabled=true;card.setAttribute('aria-label','Carte '+(+p.position+1)+': '+name[p.symbol]);
  }
  if(won)dialog.querySelectorAll('.jpCard.'+won).forEach(c=>c.classList.add('winner'));
 };
 const finish=(tier,amount)=>{
  finished=true;
  dialog.querySelectorAll('.jpCard:not(.open)').forEach(c=>c.disabled=true);
  status.innerHTML='<b>Ai câștigat Jackpotul '+name[tier]+'</b><span class="num">'+credit(amount/100)+'</span><small>Suma este deja în soldul tău.</small>';
  status.className='jpStatus done '+tier;
  dialog.querySelector('[data-jp-done]').hidden=false;dialog.querySelector('[data-jp-later]').hidden=true;
  dialog.querySelector('[data-jp-done]').focus();
  sound.fanfare(tier);
 };
 paint(ticket.done?ticket.tier:null);
 if(ticket.done&&ticket.amount!=null)finish(ticket.tier,ticket.amount);
 dialog.onclick=async e=>{
  if(e.target.closest('[data-jp-done]')){dialog.close();return}
  if(e.target.closest('[data-jp-later]')){dialog.close();return}
  const card=e.target.closest('.jpCard');
  if(!card||busy||finished||card.classList.contains('open'))return;
  busy=true;card.classList.add('turning');status.textContent='Se întoarce cartea…';
  dialog.querySelectorAll('.jpCard').forEach(c=>c.toggleAttribute('data-wait',true));
  try{
   const r=await api({action:'jackpotPick',id:ticket.id,position:+card.dataset.pos});
   picks=r.jackpot.picks;sound.flip();
   const mine=picks.find(p=>p.position===+card.dataset.pos);
   paint(r.jackpot.done?r.jackpot.tier:null);
   if(mine)sound.match(counts()[mine.symbol]);
   if(r.jackpot.done){setTimeout(()=>finish(r.jackpot.tier,r.jackpot.amount),reduce()?0:500);onFinish?.(r.balance)}
   else status.textContent=mine?name[mine.symbol]+' · '+counts()[mine.symbol]+' din 3. Alege următoarea carte.':'';
  }catch(err){status.textContent=err.message+' Atinge din nou aceeași carte.'}
  finally{busy=false;card.classList.remove('turning');dialog.querySelectorAll('.jpCard').forEach(c=>c.removeAttribute('data-wait'))}
 };
 dialog.oncancel=e=>{if(busy)e.preventDefault()};
 if(!dialog.open)dialog.showModal();
 (dialog.querySelector('.jpCard:not(.open)')||dialog.querySelector('[data-jp-done]'))?.focus();
 status.textContent=finished?status.textContent:(picks.length?'Continuă: alege o carte.':'Alege o carte.');
}
