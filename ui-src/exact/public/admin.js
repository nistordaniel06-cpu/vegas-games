// CrX Casino admin panel, loaded only on /admin. Tabs: players, alerts,
// cashier, game settings and lobby. Every change goes through api/club.js.
import {games,edition,coverHTML} from './lobby.js';
import {slugs} from './catalog.js';
import {portrait,ibanText} from './member.js';
import {medal,tiers as jpTiers} from './jackpot.js';
import {rtpBase} from './rtp-base.js';
import {esc,fold,credit,signed,amount,when,icon,count} from './ui.js';

const $=(s,root=document)=>root.querySelector(s);
const $$=(s,root=document)=>[...root.querySelectorAll(s)];
const tabs=[['jucatori','Jucători'],['alerte','Alerte'],['casierie','Casierie'],['rapoarte','Rapoarte'],['jocuri','Jocuri'],['joc','Setări joc'],['jurnal','Jurnal'],['lobby','Lobby']];
const cats=[['toti','Toți'],['azi','Activi azi'],['cumparatori','Cumpărători'],['cereri','Cu cereri'],['suspendati','Suspendați']];
const sorts=[['last','Ultima activitate'],['balance','Sold'],['bought','Cumpărat'],['spins','Rotiri'],['result','Rezultat casino']];
const A={tab:tabs.some(t=>t[0]===location.hash.slice(1))?location.hash.slice(1):'jucatori',players:null,cat:'toti',q:'',sort:'last',found:null,pendingAdjust:null,cash:null,game:null,alerts:null,deciding:new Set(),filter:''};
let C;// {state,api,refresh,toast,view}

if(!document.querySelector('link[href="/admin.css"]')){const l=document.createElement('link');l.rel='stylesheet';l.href='/admin.css';document.head.append(l)}

export function renderAdmin(ctx){
 C=ctx;const state=C.state();
 if(!state.admin)return renderUnlock();
 C.view.innerHTML='<section class="page admin" aria-labelledby="pageTitle"><div class="adminHead"><h1 id="pageTitle" class="pageTitle">Administrare</h1><button type="button" class="btn ghost small" data-admin-out>'+icon.logout+'Închide sesiunea admin</button></div>'+
  '<nav class="adminTabs" aria-label="Secțiuni administrare">'+tabs.map(([k,n])=>'<button type="button" data-tab="'+k+'"'+(A.tab===k?' aria-current="page"':'')+'>'+n+'<em data-badge="'+k+'" hidden></em></button>').join('')+'</nav>'+
  '<div id="adminBody"></div></section>';
 $$('[data-tab]').forEach(b=>b.onclick=()=>{A.tab=b.dataset.tab;history.replaceState(null,'','#'+A.tab);if(A.tab==='jucatori')A.found=null;if(A.tab==='jocuri')A.gameOpen=null;if(['rapoarte','jocuri'].includes(A.tab))A.reports=null;if(A.tab==='jurnal')A.log=null;renderAdmin(C)});
 $('[data-admin-out]').onclick=async()=>{try{await C.api({action:'adminLogout'});await C.refresh();renderAdmin(C)}catch(x){C.toast(x.message)}};
 ({jucatori:playersTab,alerte:alertsTab,casierie:cashTab,rapoarte:reportsTab,jocuri:gamesTab,joc:gameTab,jurnal:logTab,lobby:lobbyTab})[A.tab]();
 badges();
}
async function badges(){
 try{
  if(!A.alerts)A.alerts=await C.api({action:'alerts'});
  if(!A.cash)A.cash=await C.api({action:'cashList'});
 }catch{return}
 const unseen=(A.alerts.items||[]).filter(x=>x.at>(A.alerts.seenAt||0)).length,pend=(A.cash.pending||[]).length;
 const set=(k,n)=>{const e=$('[data-badge="'+k+'"]');if(e){e.textContent=n;e.hidden=!n}};
 set('alerte',unseen);set('casierie',pend);
}
function body(html){$('#adminBody').innerHTML=html;labelTables()}
// On phones the wide tables become cards; each cell shows its column name.
function labelTables(){for(const t of $$('#adminBody table.opsTable')){const heads=$$('thead th',t).map(th=>th.textContent.trim());for(const tr of $$('tbody tr',t))[...tr.children].forEach((td,i)=>{if(!td.dataset.label&&heads[i])td.dataset.label=heads[i]})}}

function renderUnlock(){
 C.view.innerHTML='<section class="page adminLogin" aria-labelledby="pageTitle"><div class="panel narrow"><p class="kicker">'+icon.lock+' Acces administrator</p><h1 id="pageTitle" class="pageTitle">Administrare</h1><form id="unlock" novalidate><div class="formRow"><label for="adminKey">Cheia proprietarului</label><div class="pw"><input id="adminKey" type="password" name="key" required autocomplete="current-password"><button type="button" class="iconBtn" data-reveal-key aria-label="Arată cheia" aria-pressed="false">'+icon.eye+'</button></div></div><p class="err" id="formErr" role="alert"></p><button class="btn gold wide">Autentifică</button></form><p class="hint">Sau intră în contul tău de administrator din pagina principală.</p></div></section>';
 $('[data-reveal-key]').onclick=e=>{const i=$('#adminKey'),show=i.type==='password';i.type=show?'text':'password';e.currentTarget.setAttribute('aria-pressed',String(show));e.currentTarget.innerHTML=show?icon.eyeOff:icon.eye};
 $('#unlock').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button.btn');b.disabled=true;try{await C.api({action:'adminLogin',key:e.target.key.value});await C.refresh();renderAdmin(C)}catch(x){$('#formErr').textContent=x.message==='Cheie incorectă.'?'Cheia nu este corectă.':x.message}finally{b.disabled=false}};
 $('#adminKey').focus();
}

// ---------------------------------------------------------------- players
const isToday=ts=>ts&&new Date(ts).toDateString()===new Date().toDateString();
const result=p=>(p.wagered||0)-(p.won||0); // what the casino kept from the player's spins
function playersTab(){
 if(A.found)return playerDetail();
 if(!A.players){body('<p class="hint">Se încarcă jucătorii…</p>');C.api({action:'players'}).then(r=>{A.players=r.players;if(A.tab==='jucatori'&&!A.found)playersTab()}).catch(x=>body('<p class="err">'+esc(x.message)+'</p>'));return}
 const all=A.players,q=fold(A.q.trim());
 let list=all.filter(p=>A.cat==='toti'||(A.cat==='azi'&&isToday(p.lastAt))||(A.cat==='cumparatori'&&p.bought>0)||(A.cat==='cereri'&&p.pending)||(A.cat==='suspendati'&&p.banned));
 if(q)list=list.filter(p=>fold(p.name).includes(q));
 const key={last:p=>p.lastAt||0,balance:p=>p.balance,bought:p=>p.bought,spins:p=>p.spins,result:result}[A.sort];
 list.sort((a,b)=>key(b)-key(a));
 const sum=(f)=>all.reduce((x,p)=>x+f(p),0);
 body('<div class="kpis"><div><small>Jucători</small><b class="num">'+count(all.length)+'</b></div><div><small>Activi azi</small><b class="num">'+count(all.filter(p=>isToday(p.lastAt)).length)+'</b></div><div><small>Credite în conturi</small><b class="num">'+amount(sum(p=>p.balance))+'</b></div><div><small>Încasat (pachete)</small><b class="num">'+count(sum(p=>p.bought))+' €</b></div></div>'+
  '<div class="panel"><div class="playerTools"><label class="field search small"><span class="sr">Caută jucător</span>'+icon.search+'<input type="search" id="pq" placeholder="Caută după alias" value="'+esc(A.q)+'" autocomplete="off"></label>'+
  '<label class="sortSel"><span class="sr">Sortează</span><select id="psort">'+sorts.map(([k,n])=>'<option value="'+k+'"'+(A.sort===k?' selected':'')+'>'+n+'</option>').join('')+'</select></label>'+
  '<button type="button" class="btn ghost small" data-preload>Reîncarcă</button></div>'+
  '<div class="chips" role="group" aria-label="Categorii">'+cats.map(([k,n])=>'<button type="button" class="chip" data-cat="'+k+'" aria-pressed="'+(A.cat===k)+'">'+n+'</button>').join('')+'</div>'+
  '<p class="hint">'+(list.length===1?'1 jucător':count(list.length)+' jucători')+'</p>'+
  (list.length?'<ul class="playerList">'+list.map(p=>'<li><button type="button" data-open="'+esc(p.name)+'">'+portrait(p,'sm')+'<span class="pMain"><b>'+esc(p.name)+(p.admin?' <em class="tag">Admin</em>':'')+(p.banned?' <em class="tag bad">Suspendat</em>':'')+(p.pending?' <em class="tag">Cerere</em>':'')+'</b><small>'+count(p.spins)+' rotiri · cumpărat '+count(p.bought)+' € · '+(p.lastAt?'activ '+esc(when(p.lastAt)):'fără activitate')+'</small></span><span class="pBal num">'+credit(p.balance)+'</span></button></li>').join('')+'</ul>':'<p class="hint">Niciun jucător în această categorie.</p>')+
  '</div>');
 $('#pq').oninput=e=>{A.q=e.target.value;const pos=e.target.selectionStart;playersTab();const i=$('#pq');i.focus();i.setSelectionRange(pos,pos)};
 $('#psort').onchange=e=>{A.sort=e.target.value;playersTab()};
 $$('[data-cat]').forEach(b=>b.onclick=()=>{A.cat=b.dataset.cat;playersTab()});
 $('[data-preload]').onclick=()=>{A.players=null;playersTab()};
 $$('[data-open]').forEach(b=>b.onclick=()=>openPlayer(b.dataset.open));
}
async function openPlayer(name){
 A.tab='jucatori';history.replaceState(null,'','#jucatori');
 try{A.found=await C.api({action:'lookup',name});A.pendingAdjust=null;renderAdmin(C);scrollTo({top:0,behavior:'instant'})}catch(x){C.toast(x.message)}
}
function runningBalances(u){let after=Math.round(u.balance*100);return (u.history||[]).map(h=>{const r={...h,after:after/100};after-=Math.round((h.net||0)*100);return r})}
const statusText={pending:'În așteptare',approved:'Confirmată',rejected:'Respinsă',cancelled:'Anulată'};
function playerDetail(){
 const u=A.found,r=u.row,rows=runningBalances(u);
 body('<button type="button" class="btn ghost small backBtn" data-back-list>'+icon.back+'Toți jucătorii</button>'+
  '<div class="panel"><div class="who">'+portrait(u,'md')+'<div><b>'+esc(u.name)+'</b><small>'+(r.createdAt?'Înscris '+esc(when(r.createdAt)):'')+(r.lastAt?' · activ '+esc(when(r.lastAt)):'')+'</small></div><div class="whoBal"><small>Sold</small><b class="num">'+credit(u.balance)+'</b></div></div>'+
  (r.banned?'<p class="notice bad">Cont suspendat '+esc(when(r.banned.at))+' · Motiv: '+esc(r.banned.reason)+'</p>':'')+
  '<dl class="statGrid admin4"><div><dt>Rotiri</dt><dd class="num">'+count(r.spins)+'</dd></div><div><dt>Pariat</dt><dd class="num">'+credit(r.wagered)+'</dd></div><div><dt>Câștigat</dt><dd class="num">'+credit(r.won)+'</dd></div><div><dt>Rezultat casino</dt><dd class="num '+(result(r)>=0?'up':'down')+'">'+signed(result(r))+'</dd></div><div><dt>Pachete cumpărate</dt><dd class="num">'+count(r.bought)+' €</dd></div><div><dt>Cel mai mare câștig</dt><dd class="num">'+credit(u.stats.best)+'</dd></div></dl>'+
  '<p class="tags"><span class="tag">VIP '+esc(u.vip?.name||'Bronz')+'</span><span class="tag">Limită zilnică: '+(u.limits?.daily!=null?count(u.limits.daily)+' €':'fără')+'</span>'+(u.excludedUntil?'<span class="tag bad">Pauză până la '+esc(when(u.excludedUntil))+'</span>':'')+'</p>'+
  '<p class="fine">Rotirile, pariurile și câștigurile se numără de la actualizarea din 26 noiembrie 2026.</p></div>'+
  '<div class="adminCols"><form class="panel" id="adjust" novalidate><h2 class="panelTitle">Dă sau ia credite</h2>'+
   '<div class="quick">'+[1000,5000,10000,-1000,-5000].map(v=>'<button type="button" class="chip" data-quick="'+v+'">'+(v>0?'+':'−')+count(Math.abs(v))+'</button>').join('')+'</div>'+
   '<div class="adjRow"><div class="formRow"><label for="delta">Credite (+ dai, − iei)</label><input id="delta" name="delta" inputmode="numeric" placeholder="ex. +500 sau -200" autocomplete="off" required aria-describedby="deltaPreview"></div>'+
   '<div class="formRow"><label for="reason">Motiv</label><input id="reason" name="reason" list="reasons" maxlength="100" required placeholder="ex. Bonus de fidelitate"><datalist id="reasons"><option value="Bonus de fidelitate"><option value="Ajustare manuală"><option value="Corecție"><option value="Compensare eroare tehnică"><option value="Retragere credite"></datalist></div></div>'+
   '<p class="hint num" id="deltaPreview" aria-live="polite"></p><p class="err" id="adjustErr" role="alert"></p><p class="ok" id="adjustOk" role="status"></p><button class="btn gold wide" type="submit">Aplică</button></form>'+
  '<form class="panel" id="banForm" novalidate><h2 class="panelTitle">Stare cont</h2>'+
   (r.admin?'<p class="hint">Contul de administrator nu poate fi suspendat.</p>':
    r.banned?'<p class="hint">Jucătorul nu poate intra în cont și nu poate juca până îl reactivezi.</p><p class="err" id="banErr" role="alert"></p><button class="btn gold wide" type="submit" data-unban>Reactivează contul</button>':
    '<p class="hint">Suspendarea închide sesiunea jucătorului și blochează intrarea în cont. Soldul rămâne neschimbat.</p><div class="formRow"><label for="banReason">Motiv</label><input id="banReason" name="reason" maxlength="100" required placeholder="ex. Mai multe conturi"></div><p class="err" id="banErr" role="alert"></p><button class="btn red wide" type="submit">Suspendă contul</button>')+
  '</form></div>'+
  '<div class="panel"><h2 class="panelTitle">Cereri casierie</h2>'+((u.cashier||[]).length?'<ol class="ops">'+u.cashier.map(c=>'<li class="op cash"><span class="opIcon" aria-hidden="true">⇄</span><div class="opText"><b>'+(c.euros?count(c.euros)+' € · ':'')+statusText[c.status]+'</b><small>'+esc(when(c.at))+(c.ref?' · '+esc(c.ref):'')+(c.method?' · '+(c.method==='link'?'Link':'Transfer bancar'):'')+'</small></div><strong class="num">'+credit(c.amount)+'</strong></li>').join('')+'</ol>':'<p class="hint">Nicio cerere.</p>')+'</div>'+
  '<div class="panel"><h2 class="panelTitle">Istoric operațiuni</h2>'+
  (rows.length?'<div class="tableWrap"><table class="opsTable"><thead><tr><th scope="col">Data și ora</th><th scope="col">Operațiune</th><th scope="col" class="r">Variație</th><th scope="col" class="r">Sold după</th></tr></thead><tbody>'+rows.map(h=>'<tr><td>'+esc(when(h.at))+'</td><td>'+esc(String(h.text||'').replace(/^Admin · /,'Ajustare · '))+(Number.isFinite(h.bet)?'<small>Miză '+credit(h.bet)+' · Câștig '+credit(h.win)+'</small>':'')+'</td><td class="r num '+(h.net>0?'up':h.net<0?'down':'')+'">'+signed(h.net)+'</td><td class="r num">'+credit(h.after)+'</td></tr>').join('')+'</tbody></table></div><p class="fine">Ultimele '+rows.length+' operațiuni.</p>':'<p class="hint">Jucătorul nu are operațiuni.</p>')+'</div>');
 $('[data-back-list]').onclick=()=>{A.found=null;A.players=null;playersTab()};
 bindAdjust();
 const bf=$('#banForm');
 if(!r.admin)bf.onsubmit=async e=>{
  e.preventDefault();const banned=!r.banned,reason=banned?bf.reason.value.trim():'',err=$('#banErr');err.textContent='';
  if(banned&&reason.length<2){err.textContent='Scrie motivul suspendării (minimum 2 caractere).';bf.reason.focus();return}
  const b=bf.querySelector('[type=submit]');b.disabled=true;
  try{A.found=await C.api({action:'ban',name:u.name,banned,reason});A.players=null;playerDetail();C.toast(banned?'Contul lui '+u.name+' a fost suspendat.':'Contul lui '+u.name+' a fost reactivat.')}
  catch(x){err.textContent=x.message;b.disabled=false}
 };
}
function parseDelta(v){const s=String(v).replace(/[\s.]/g,'').replace('−','-').replace(',','.');return /^[+-]?\d+$/.test(s)?Number(s):NaN}
function bindAdjust(){
 const form=$('#adjust');if(!form)return;
 const preview=()=>{const d=parseDelta(form.delta.value);$('#deltaPreview').textContent=Number.isInteger(d)&&d!==0?'Variație '+signed(d)+' · sold nou estimat '+credit(A.found.balance+d):''};
 form.delta.oninput=()=>{A.pendingAdjust=null;preview()};form.reason.oninput=()=>{A.pendingAdjust=null};
 $$('[data-quick]',form).forEach(b=>b.onclick=()=>{const v=+b.dataset.quick;form.delta.value=(v>0?'+':'')+v;if(!form.reason.value)form.reason.value=v>0?'Bonus de fidelitate':'Retragere credite';A.pendingAdjust=null;preview()});
 form.onsubmit=async e=>{
  e.preventDefault();
  const d=parseDelta(form.delta.value),reason=form.reason.value.trim(),err=$('#adjustErr');err.textContent='';$('#adjustOk').textContent='';
  if(!Number.isInteger(d)||d===0||Math.abs(d)>100000){err.textContent='Scrie un număr întreg de credite, diferit de zero, de cel mult 100.000 (ex. +500 sau -200).';form.delta.focus();return}
  if(reason.length<2){err.textContent='Scrie motivul (minimum 2 caractere).';form.reason.focus();return}
  // The same id is reused on retry, so a lost answer never applies the change twice.
  A.pendingAdjust??={id:crypto.randomUUID(),d,reason};
  const b=form.querySelector('[type=submit]');b.disabled=true;
  try{
   const updated=await C.api({action:'adjust',name:A.found.name,delta:A.pendingAdjust.d,reason:A.pendingAdjust.reason,id:A.pendingAdjust.id});
   A.pendingAdjust=null;A.found=updated;A.players=null;playerDetail();
   $('#adjustOk').textContent='Ajustare salvată. Sold confirmat: '+credit(updated.balance);
   if(C.state().user?.name===updated.name)await C.refresh();
  }catch(x){if(x.status===400)A.pendingAdjust=null;err.textContent=x.status===400?x.message:x.message+' Apasă din nou „Aplică”: operațiunea nu se dublează.'}
  finally{b.disabled=false}
 };
}

// ---------------------------------------------------------------- alerts
const alertText=a=>a.kind==='win'?['▲','Câștig mare: '+credit(a.amount),'Miză '+credit(a.bet)+' · ×'+amount(a.mult).replace(/,00$/,'')+' · '+a.game]:
 a.kind==='daily'?['⚠','Profit mare azi','A trecut de '+credit(a.amount)+' câștig net în aceeași zi']:
 a.kind==='jackpot'?['★','Jackpot '+a.tier+': '+credit(a.amount),'Premiu din jocul de cărți']:
 a.kind==='cash'?['€','Cerere mare: '+count(a.amount)+' €','Referința '+(a.ref||'')]:['•',a.kind,''];
function alertsTab(){
 if(!A.alerts){body('<p class="hint">Se încarcă alertele…</p>');C.api({action:'alerts'}).then(r=>{A.alerts=r;if(A.tab==='alerte')alertsTab()}).catch(x=>body('<p class="err">'+esc(x.message)+'</p>'));return}
 const g=A.game?.settings?.alerts,items=A.alerts.items||[],seen=A.alerts.seenAt||0;
 body('<div class="panel"><div class="panelHead"><h2 class="panelTitle">Atenționări</h2><div class="cashRow"><button type="button" class="btn ghost small" data-areload>Reîncarcă</button><button type="button" class="btn outline small" data-aseen>Marchează ca văzute</button></div></div>'+
  '<p class="hint">Câștiguri foarte mari, profit mare într-o zi, jackpoturi și cereri mari la casierie. Pragurile se schimbă în „Setări joc”.</p>'+
  (items.length?'<ul class="alertList">'+items.map(a=>{const [ic,t,d]=alertText(a);return '<li class="al '+a.kind+(a.at>seen?' new':'')+'"><span class="alIcon" aria-hidden="true">'+ic+'</span><div><b>'+esc(t)+(a.at>seen?' <em class="tag">Nou</em>':'')+'</b><small>'+esc(when(a.at))+' · '+esc(d)+'</small></div><button type="button" class="btn ghost small" data-open="'+esc(a.name)+'">'+esc(a.name)+'</button></li>'}).join('')+'</ul>':'<p class="hint">Nicio alertă.</p>')+'</div>');
 $('[data-areload]').onclick=()=>{A.alerts=null;alertsTab();badges()};
 $('[data-aseen]').onclick=async()=>{try{A.alerts=await C.api({action:'alertsSeen'});alertsTab();badges()}catch(x){C.toast(x.message)}};
 $$('[data-open]').forEach(b=>b.onclick=()=>openPlayer(b.dataset.open));
}

// ---------------------------------------------------------------- cashier
function cashTab(){
 body('<div class="adminCols"><section class="panel" aria-labelledby="cashTitle"><div class="panelHead"><h2 class="panelTitle" id="cashTitle">Cereri</h2><button type="button" class="btn ghost small" data-cash-reload>Reîncarcă</button></div><div id="cashPanel">'+cashPanel()+'</div></section>'+cashSetupHTML()+'</div>');
 if(!A.cash)loadCash();
 $('[data-cash-reload]').onclick=()=>{A.cash=null;$('#cashPanel').innerHTML=cashPanel();loadCash()};
 const panel=$('#cashPanel');
 panel.addEventListener('click',e=>{
  const btn=e.target.closest('[data-decide]');if(btn){const li=btn.closest('[data-cash]');if(btn.dataset.decide==='reject'){const f=$('.rejectForm',li);f.hidden=false;f.reason.focus();return}decide(li,true);return}
  const op=e.target.closest('[data-open]');if(op)openPlayer(op.dataset.open);
 });
 panel.addEventListener('submit',e=>{e.preventDefault();decide(e.target.closest('[data-cash]'),false,e.target.reason.value.trim())});
 $('#cashSet').onsubmit=async e=>{
  e.preventDefault();const f=e.target,err=$('#cashSetErr');err.textContent='';
  const rate=Number(f.rate.value.replace(/[\s.]/g,'')),packages=f.packages.value.split(/[,;\s]+/).filter(Boolean).map(Number);
  const b=f.querySelector('[type=submit]');b.disabled=true;
  try{await C.api({action:'cashSettings',holder:f.holder.value,iban:f.iban.value,bank:f.bank.value,link:f.link.value,linkLabel:f.linkLabel.value,rate,packages});await C.refresh();A.cash=null;cashTab();C.toast('Setările casieriei au fost salvate.')}
  catch(x){err.textContent=x.message}finally{b.disabled=false}
 };
}
async function loadCash(){try{A.cash=await C.api({action:'cashList'})}catch(x){A.cash={error:x.message}}const c=$('#cashPanel');if(c)c.innerHTML=cashPanel();badges()}
function cashPanel(){
 const c=A.cash;
 if(!c)return '<p class="hint">Se încarcă cererile…</p>';
 if(c.error)return '<p class="err">'+esc(c.error)+'</p>';
 const pending=c.pending||[];
 return '<p class="hint">Confirmă doar după ce vezi plata în cont, cu referința indicată; creditele intră atunci în soldul jucătorului.</p>'+
  '<h3 class="panelSub">În așteptare ('+pending.length+')</h3>'+
  (pending.length?'<ul class="cashList">'+pending.map(r=>'<li data-cash="'+esc(r.id)+'"><div class="cashWho"><button type="button" class="linkBtn" data-open="'+esc(r.name)+'">'+esc(r.name)+'</button><small>'+esc(when(r.at))+(r.ref?' · <b class="ref">'+esc(r.ref)+'</b>':'')+(r.method?' · '+(r.method==='link'?'Link':'Transfer bancar'):'')+(r.note?' · „'+esc(r.note)+'”':'')+'</small></div><b class="num cashAmt">'+(r.euros?count(r.euros)+' €<small>'+credit(r.amount)+'</small>':credit(r.amount))+'</b>'+
   '<div class="cashActions"><button type="button" class="btn gold small" data-decide="approve">Confirmă plata</button><button type="button" class="btn outline small" data-decide="reject">Respinge</button></div>'+
   '<form class="rejectForm" hidden novalidate><label class="sr" for="rr-'+esc(r.id)+'">Motivul respingerii</label><input id="rr-'+esc(r.id)+'" name="reason" maxlength="100" placeholder="Motivul respingerii" required><button class="btn red small" type="submit">Confirmă respingerea</button></form><p class="err" role="alert"></p></li>').join('')+'</ul>':'<p class="hint">Nicio cerere în așteptare.</p>')+
  '<details class="audit"><summary>Cereri procesate ('+(c.done||[]).length+')</summary><ol>'+(c.done||[]).map(r=>'<li><time>'+esc(when(r.decidedAt||r.at))+'</time> <b>'+esc(r.name)+'</b> · '+(r.euros?count(r.euros)+' € · ':'')+credit(r.amount)+(r.ref?' · '+esc(r.ref):'')+' · '+(r.status==='approved'?'Confirmată':r.status==='cancelled'?'Anulată de jucător':'Respinsă'+(r.reason?' („'+esc(r.reason)+'”)':''))+'</li>').join('')+'</ol></details>';
}
async function decide(li,approve,reason=''){
 const id=li.dataset.cash,err=$('.err',li);err.textContent='';
 if(!approve&&reason.length<2){err.textContent='Scrie motivul (minimum 2 caractere).';return}
 if(A.deciding.has(id))return;A.deciding.add(id);
 $$('button',li).forEach(b=>b.disabled=true);
 try{A.cash=await C.api({action:'cashDecide',id,approve,reason});A.players=null;$('#cashPanel').innerHTML=cashPanel();badges();C.toast(approve?'Plată confirmată. Creditele au intrat în sold.':'Cerere respinsă.')}
 catch(x){err.textContent=x.message+(x.status===400?'':' Încearcă din nou: decizia nu se aplică de două ori.');$$('button',li).forEach(b=>b.disabled=false)}
 finally{A.deciding.delete(id)}
}
function cashSetupHTML(){
 const c=C.state().cash||{};
 const field=(id,label,value,extra='')=>'<div class="formRow"><label for="cs-'+id+'">'+label+'</label><input id="cs-'+id+'" name="'+id+'" value="'+esc(value??'')+'"'+extra+'></div>';
 return '<form class="panel" id="cashSet" novalidate><h2 class="panelTitle">Setări casierie</h2>'+
  '<h3 class="panelSub">Contul în care plătesc jucătorii</h3>'+
  field('holder','Titularul contului',c.holder,' maxlength="60" autocomplete="off"')+
  field('iban','IBAN',ibanText(c.iban),' maxlength="42" autocomplete="off" autocapitalize="characters" spellcheck="false"')+
  field('bank','Banca <small>(opțional)</small>',c.bank,' maxlength="40" autocomplete="off"')+
  '<h3 class="panelSub">Plata prin link <small>(opțional)</small></h3>'+
  field('link','Linkul de plată',c.link,' maxlength="200" inputmode="url" autocomplete="off" spellcheck="false" placeholder="https://revolut.me/…"')+
  field('linkLabel','Numele afișat',c.linkLabel,' maxlength="30" autocomplete="off"')+
  '<p class="hint">Fără link, jucătorii văd doar transferul bancar.</p>'+
  '<h3 class="panelSub">Reguli</h3>'+
  field('rate','Credite pentru 1 €',c.rate??100,' inputmode="numeric" autocomplete="off"')+
  field('packages','Pachete (€, separate prin virgulă)',(c.packages||[]).join(', '),' inputmode="numeric" autocomplete="off"')+
  '<p class="err" id="cashSetErr" role="alert"></p><button class="btn gold wide" type="submit">Salvează setările</button></form>';
}

// ---------------------------------------------------------------- game settings
const pct=v=>(Math.round(v*100)/100).toLocaleString('ro-RO')+'%';
const num=v=>Number(String(v).trim().replace(/\s/g,'').replace(',','.'));
function effective(slug,target){const b=rtpBase[slug];if(!b)return null;if(!target)return b.rtp;if(target<=b.rtp)return target;return Math.min(target,b.rtp/(1-b.p0))}
function gameTab(){
 if(!A.game){body('<p class="hint">Se încarcă setările…</p>');C.api({action:'gameSettings'}).then(r=>{A.game=r;if(A.tab==='joc')gameTab()}).catch(x=>body('<p class="err">'+esc(x.message)+'</p>'));return}
 const s=A.game.settings,jp=s.jackpot,pools=C.state().jackpot?.pools||{};
 const order=[...slugs.keys()].sort((a,b)=>rtpBase[slugs[b]].rtp-rtpBase[slugs[a]].rtp);
 body('<form id="gameForm" novalidate>'+
  '<section class="panel"><h2 class="panelTitle">Procentaj de câștig la sloturi (RTP)</h2>'+
  '<p class="hint">RTP = cât returnează un joc din totalul mizelor, pe termen lung. 95% înseamnă că din 100 de credite pariate jucătorii primesc înapoi în medie 95. Jocurile au acum RTP-uri foarte diferite (coloana „Original”); câteva plătesc peste 100%, adică jucătorii câștigă constant.</p>'+
  '<div class="formRow"><label for="rtpGlobal">RTP pentru toate jocurile (%) <small>între 20 și 95 · gol = RTP original</small></label><input id="rtpGlobal" inputmode="decimal" placeholder="ex. 95" value="'+(s.rtp.global??'')+'"></div>'+
  '<p class="fine">Când RTP-ul țintă e sub cel original, o parte din rotirile câștigătoare devin necâștigătoare (tabelul de plăți rămâne exact). Când e peste, rotirile fără câștig se reiau; fiecare joc are o limită, afișată în coloana „Efectiv”. Un RTP individual are prioritate.</p>'+
  '<div class="tableWrap"><table class="opsTable rtpTable"><thead><tr><th scope="col">Joc</th><th scope="col" class="r">Original</th><th scope="col" class="r">RTP individual</th><th scope="col" class="r">Efectiv</th></tr></thead><tbody>'+
  order.map(i=>{const k=slugs[i],b=rtpBase[k],own=s.rtp.games[k];return '<tr data-slug="'+k+'"><td>'+esc(games[i])+'<small>'+edition(i).type+'</small></td><td class="r num'+(b.rtp>100?' down':'')+'" data-label="Original">'+pct(b.rtp)+'</td><td class="r" data-label="RTP individual"><input class="rtpIn" inputmode="decimal" aria-label="RTP individual '+esc(games[i])+'" value="'+(own??'')+'"></td><td class="r num" data-label="Efectiv" data-eff></td></tr>'}).join('')+
  '</tbody></table></div></section>'+
  '<section class="panel"><h2 class="panelTitle">Jackpot</h2>'+
  '<div class="formRow"><label for="jpChance">Șansa să pornească jocul de jackpot la o rotire (%)</label><input id="jpChance" inputmode="decimal" value="'+(jp.chance/10)+'"><small>Acum: 1 din '+count(Math.round(1000/Math.max(jp.chance,0.001)))+' rotiri cu credite.</small></div>'+
  '<div class="tableWrap"><table class="opsTable jpTable"><thead><tr><th scope="col">Nivel</th><th scope="col" class="r">Șansă nivel (%)</th><th scope="col" class="r">% din pierderile jucătorilor</th><th scope="col" class="r">Pornire (cr.)</th><th scope="col" class="r">Maxim (cr.)</th><th scope="col" class="r">Fond acum</th></tr></thead><tbody>'+
  jpTiers.map(([k,n])=>'<tr data-tier="'+k+'"><td>'+medal(k,'sm')+' '+n+'</td><td class="r" data-label="Șansă nivel (%)"><input data-odds inputmode="decimal" value="'+jp.odds[k]+'"></td><td class="r" data-label="% din pierderi"><input data-feed inputmode="decimal" value="'+jp.feed[k]+'"></td><td class="r" data-label="Pornire (cr.)"><input data-seed inputmode="numeric" value="'+jp.seeds[k]+'"></td><td class="r" data-label="Maxim (cr.)"><input data-max inputmode="numeric" value="'+(jp.max?.[k]??'')+'"></td><td class="r num" data-label="Fond acum">'+credit((pools[k]||0)/100)+'</td></tr>').join('')+
  '</tbody></table></div><p class="fine" id="jpSum"></p></section>'+
  '<section class="panel"><h2 class="panelTitle">Niveluri VIP și cashback</h2><p class="hint">Cashback = procentul din pierderea netă a săptămânii trecute pe care jucătorul îl primește înapoi luni. Multiplicatorul se aplică premiului de la roată. Pragul = credite pariate în total.</p><div class="tableWrap"><table class="opsTable vipTable"><thead><tr><th scope="col">Nivel</th><th scope="col" class="r">Prag (cr. pariate)</th><th scope="col" class="r">Cashback (%)</th><th scope="col" class="r">Bonus ×</th></tr></thead><tbody>'+['Bronz','Argint','Aur','Platină','Diamant'].map((n,i)=>'<tr data-vip="'+i+'"><th scope="row">'+n+'</th><td class="r" data-label="Prag (cr. pariate)"><input data-vat inputmode="numeric" value="'+(s.vip?.at?.[i]??0)+'"'+(i?'':' readonly')+'></td><td class="r" data-label="Cashback (%)"><input data-vcb inputmode="decimal" value="'+(s.vip?.cashback?.[i]??0)+'"></td><td class="r" data-label="Bonus ×"><input data-vbo inputmode="decimal" value="'+(s.vip?.bonus?.[i]??1)+'"></td></tr>').join('')+'</tbody></table></div></section>'+
  '<section class="panel"><h2 class="panelTitle">Bonusul zilnic (roata)</h2><p class="hint">Cele 8 premii ale roții, în credite. Premiile mici ies mai des; nivelul VIP înmulțește premiul.</p><div class="prizeGrid">'+(s.bonus?.prizes||[]).map((v,i)=>'<label>Felia '+(i+1)+'<input data-prize inputmode="numeric" value="'+v+'"></label>').join('')+'</div></section>'+
  '<section class="panel"><h2 class="panelTitle">Praguri pentru alerte</h2><div class="grid2">'+
  [['alMult','Câștig de cel puțin × miza',s.alerts.multiplier],['alAmount','Câștig de cel puțin (credite)',s.alerts.amount],['alDaily','Profit net într-o zi (credite)',s.alerts.daily],['alCash','Cerere la casierie de cel puțin (€)',s.alerts.cash]].map(([id,l,v])=>'<div class="formRow"><label for="'+id+'">'+l+'</label><input id="'+id+'" inputmode="numeric" value="'+v+'"></div>').join('')+
  '</div></section>'+
  '<p class="err" id="gameErr" role="alert"></p><button class="btn gold wide" type="submit">Salvează setările de joc</button></form>');
 const form=$('#gameForm');
 const refreshEff=()=>{const g=num(form.rtpGlobal.value)||null;$$('[data-slug]',form).forEach(tr=>{const own=num($('.rtpIn',tr).value)||null,e=effective(tr.dataset.slug,own||g);$('[data-eff]',tr).textContent=pct(e);$('[data-eff]',tr).classList.toggle('warn',!!(own||g)&&e<(own||g)-0.05)})};
 const refreshSum=()=>{const sum=$$('[data-odds]',form).reduce((x,i)=>x+num(i.value),0),feed=$$('[data-feed]',form).reduce((x,i)=>x+num(i.value),0);$('#jpSum').textContent='Șansele nivelurilor adună '+pct(sum||0)+' (trebuie 100%). Fondurile primesc în total '+pct(feed||0)+' din pierderea fiecărei rotiri (miza minus câștigul) și cresc până la valoarea maximă.'};
 form.addEventListener('input',()=>{refreshEff();refreshSum()});refreshEff();refreshSum();
 form.onsubmit=async e=>{
  e.preventDefault();const err=$('#gameErr');err.textContent='';
  const games={};for(const tr of $$('[data-slug]',form)){const v=$('.rtpIn',tr).value.trim();if(v)games[tr.dataset.slug]=num(v)}
  const tierVal=(sel)=>Object.fromEntries($$('[data-tier]',form).map(tr=>[tr.dataset.tier,num($(sel,tr).value)]));
  const g=form.rtpGlobal.value.trim();
  const bad=[g,...Object.values(games)].filter(v=>v!==''&&v!=null).map(Number).find(v=>!(v>=20&&v<=95));if(bad!==undefined){err.textContent='RTP-ul trebuie să fie între 20% și 95%.';return}
  const payload={save:true,rtp:{global:g?num(g):null,games},jackpot:{chance:num(form.jpChance.value)*10,odds:tierVal('[data-odds]'),feed:tierVal('[data-feed]'),seeds:tierVal('[data-seed]'),max:tierVal('[data-max]')},bonus:{prizes:$$('[data-prize]',form).map(i=>num(i.value))},vip:{at:$$('[data-vat]',form).map(i=>num(i.value)),cashback:$$('[data-vcb]',form).map(i=>num(i.value)),bonus:$$('[data-vbo]',form).map(i=>num(i.value))},alerts:{multiplier:num(form.alMult.value),amount:num(form.alAmount.value),daily:num(form.alDaily.value),cash:num(form.alCash.value)}};
  const b=form.querySelector('[type=submit]');b.disabled=true;
  try{A.game=await C.api({action:'gameSettings',...payload});await C.refresh();gameTab();C.toast('Setările de joc au fost salvate.')}
  catch(x){err.textContent=x.message}finally{b.disabled=false}
 };
}

// ---------------------------------------------------------------- reports
const cents=v=>credit((v||0)/100);
const dayLabel=d=>new Date(d+'T12:00:00').toLocaleDateString('ro-RO',{day:'numeric',month:'short'});
function loadReports(then){C.api({action:'reports'}).then(r=>{A.reports=r;then()}).catch(x=>body('<p class="err">'+esc(x.message)+'</p>'))}
function reportsTab(){
 if(!A.reports){body('<p class="hint">Se încarcă rapoartele…</p>');loadReports(()=>{if(A.tab==='rapoarte')reportsTab()});return}
 const span=A.span||30,all=A.reports.days||{},keys=Object.keys(all).sort().slice(-span),rows=keys.map(k=>({k,...all[k]}));
 const tot=rows.reduce((t,r)=>{for(const f of ['n','bet','won','bought','bonus','cashback','jackpot'])t[f]=(t[f]||0)+(r[f]||0);return t},{});
 const net=r=>(r.bet||0)-(r.won||0)-(r.bonus||0)-(r.cashback||0)-(r.jackpot||0);
 const max=Math.max(1,...rows.map(r=>Math.abs(net(r)))),slots=Math.max(rows.length,14),W=640,sw=W/slots,H=160,mid=H/2;
 const chart=rows.length?'<svg class="repChart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Rezultatul casino pe zile"><line x1="0" x2="'+W+'" y1="'+mid+'" y2="'+mid+'" class="axis"/>'+rows.map((r,i)=>{const v=net(r),h=Math.max(1,Math.abs(v)/max*(mid-6));return '<rect x="'+((slots-rows.length+i)*sw+sw*.15).toFixed(1)+'" y="'+(v>=0?mid-h:mid)+'" width="'+(sw*.7).toFixed(1)+'" height="'+h+'" rx="3" class="'+(v>=0?'pos':'neg')+'"><title>'+dayLabel(r.k)+': '+cents(v)+'</title></rect>'}).join('')+'</svg><div class="repAxis"><span>'+dayLabel(rows[0].k)+'</span><span>'+dayLabel(rows.at(-1).k)+'</span></div>':'<p class="hint">Încă nu sunt date. Rapoartele se completează de la această actualizare.</p>';
 const rtp=tot.bet?tot.won/tot.bet*100:0;
 body('<section class="panel"><div class="repHead"><h2 class="panelTitle">Rezultat casino</h2><div class="seg" role="group" aria-label="Perioadă">'+[7,30,90].map(n=>'<button type="button" class="chip" data-span="'+n+'" aria-pressed="'+(span===n)+'">'+n+' zile</button>').join('')+'</div></div>'+
  '<p class="hint">Bara verde = casino a câștigat în ziua respectivă (mize minus câștiguri, bonusuri, cashback și jackpoturi). Roșu = jucătorii au câștigat.</p>'+chart+
  '<dl class="statGrid admin4"><div><dt>Rotiri</dt><dd class="num">'+count(tot.n||0)+'</dd></div><div><dt>Mize</dt><dd class="num">'+cents(tot.bet)+'</dd></div><div><dt>Câștiguri plătite</dt><dd class="num">'+cents(tot.won)+'</dd></div><div><dt>RTP real</dt><dd class="num">'+pct(rtp)+'</dd></div><div><dt>Bonus zilnic</dt><dd class="num">'+cents(tot.bonus)+'</dd></div><div><dt>Cashback</dt><dd class="num">'+cents(tot.cashback)+'</dd></div><div><dt>Jackpoturi</dt><dd class="num">'+cents(tot.jackpot)+'</dd></div><div><dt>Pachete vândute</dt><dd class="num">'+count(tot.bought||0)+' €</dd></div><div><dt>Rezultat</dt><dd class="num '+(net(tot)>=0?'up':'down')+'">'+cents(net(tot))+'</dd></div></dl></section>'+
  (rows.length?'<section class="panel"><h2 class="panelTitle">Pe zile</h2><div class="tableWrap"><table class="opsTable"><thead><tr><th scope="col">Zi</th><th scope="col" class="r">Rotiri</th><th scope="col" class="r">Mize</th><th scope="col" class="r">Câștiguri</th><th scope="col" class="r">Bonusuri</th><th scope="col" class="r">Încasat (€)</th><th scope="col" class="r">Rezultat</th></tr></thead><tbody>'+rows.slice().reverse().map(r=>'<tr><td>'+dayLabel(r.k)+'</td><td class="r num">'+count(r.n||0)+'</td><td class="r num">'+cents(r.bet)+'</td><td class="r num">'+cents(r.won)+'</td><td class="r num">'+cents((r.bonus||0)+(r.cashback||0)+(r.jackpot||0))+'</td><td class="r num">'+count(r.bought||0)+'</td><td class="r num '+(net(r)>=0?'up':'down')+'">'+cents(net(r))+'</td></tr>').join('')+'</tbody></table></div></section>':''));
 $$('[data-span]').forEach(b=>b.onclick=()=>{A.span=+b.dataset.span;reportsTab()});
}

// ---------------------------------------------------------------- games history
function gamesTab(){
 if(A.gameOpen)return gameDetail();
 if(!A.reports){body('<p class="hint">Se încarcă statisticile…</p>');loadReports(()=>{if(A.tab==='jocuri')gamesTab()});return}
 const st=A.reports.stats||{},list=slugs.map((k,i)=>({k,i,...(st[k]||{n:0,bet:0,won:0})})).sort((a,b)=>b.bet-a.bet);
 body('<section class="panel"><h2 class="panelTitle">Istoric pe jocuri</h2><p class="hint">Toate rotirile cu credite de la această actualizare. Atinge un joc pentru mize pe niveluri și ultimele rotiri.</p>'+
  '<div class="tableWrap"><table class="opsTable gamesTable"><thead><tr><th scope="col">Joc</th><th scope="col" class="r">Rotiri</th><th scope="col" class="r">Pariat</th><th scope="col" class="r">Plătit</th><th scope="col" class="r">RTP real</th></tr></thead><tbody>'+
  list.map(g=>'<tr data-game="'+g.k+'" tabindex="0"><td>'+esc(games[g.i])+'<small>'+edition(g.i).type+'</small></td><td class="r num">'+count(g.n)+'</td><td class="r num">'+cents(g.bet)+'</td><td class="r num">'+cents(g.won)+'</td><td class="r num">'+(g.bet?pct(g.won/g.bet*100):'–')+'</td></tr>').join('')+
  '</tbody></table></div></section>');
 $$('[data-game]').forEach(tr=>{const go=()=>{A.gameOpen={slug:tr.dataset.game};gameDetail()};tr.onclick=go;tr.onkeydown=e=>{if(e.key==='Enter')go()}});
}
function gameDetail(){
 const g=A.gameOpen,i=slugs.indexOf(g.slug);
 const back='<button type="button" class="btn ghost small backBtn" data-back-games>'+icon.back+'Toate jocurile</button>';
 if(!g.data){body(back+'<p class="hint">Se caută rotirile pentru '+esc(games[i])+'…</p>');bindBack();C.api({action:'gameRounds',game:g.slug}).then(r=>{if(A.gameOpen===g){g.data=r;gameDetail()}}).catch(x=>body(back+'<p class="err">'+esc(x.message)+'</p>'));return}
 const s=g.data.stats||{n:0,bet:0,won:0,bets:{}},levels=Object.entries(s.bets||{}).map(([k,v])=>({level:+k,...v})).sort((a,b)=>a.level-b.level),rounds=g.data.rounds||[];
 body(back+'<section class="panel"><h2 class="panelTitle">'+esc(games[i])+'</h2>'+
  '<dl class="statGrid admin4"><div><dt>Rotiri</dt><dd class="num">'+count(s.n)+'</dd></div><div><dt>Pariat</dt><dd class="num">'+cents(s.bet)+'</dd></div><div><dt>Plătit</dt><dd class="num">'+cents(s.won)+'</dd></div><div><dt>RTP real</dt><dd class="num">'+(s.bet?pct(s.won/s.bet*100):'–')+'</dd></div></dl></section>'+
  '<section class="panel"><h2 class="panelTitle">Pe mize</h2>'+(levels.length?'<div class="tableWrap"><table class="opsTable"><thead><tr><th scope="col">Miză</th><th scope="col" class="r">Rotiri</th><th scope="col" class="r">Pariat</th><th scope="col" class="r">Plătit</th><th scope="col" class="r">RTP</th></tr></thead><tbody>'+levels.map(l=>'<tr><td class="num">'+cents(l.level)+'</td><td class="r num">'+count(l.n)+'</td><td class="r num">'+cents(l.bet)+'</td><td class="r num">'+cents(l.won)+'</td><td class="r num">'+(l.bet?pct(l.won/l.bet*100):'–')+'</td></tr>').join('')+'</tbody></table></div>':'<p class="hint">Nicio rotire încă.</p>')+'</section>'+
  '<section class="panel"><h2 class="panelTitle">Ultimele rotiri</h2>'+(rounds.length?'<div class="tableWrap"><table class="opsTable"><thead><tr><th scope="col">Jucător · ora</th><th scope="col" class="r">Miză</th><th scope="col" class="r">Câștig</th></tr></thead><tbody>'+rounds.map(r=>'<tr><td><button type="button" class="linkBtn" data-open="'+esc(r.name)+'">'+esc(r.name)+'</button><small>'+esc(when(r.at))+'</small></td><td class="r num">'+credit(r.bet)+'</td><td class="r num '+(r.win>r.bet?'up':'')+'">'+credit(r.win)+'</td></tr>').join('')+'</tbody></table></div><p class="fine">Ultimele '+rounds.length+' rotiri păstrate în conturi.</p>':'<p class="hint">Nicio rotire găsită.</p>')+'</section>');
 bindBack();$$('[data-open]').forEach(b=>b.onclick=()=>openPlayer(b.dataset.open));
}
function bindBack(){const b=$('[data-back-games]');if(b)b.onclick=()=>{A.gameOpen=null;gamesTab()}}

// ---------------------------------------------------------------- admin log
function logTab(){
 if(!A.log){body('<p class="hint">Se încarcă jurnalul…</p>');C.api({action:'adminLog'}).then(r=>{A.log=r;if(A.tab==='jurnal')logTab()}).catch(x=>body('<p class="err">'+esc(x.message)+'</p>'));return}
 const items=A.log.items||[];
 body('<section class="panel"><h2 class="panelTitle">Jurnal administrare</h2><p class="hint">Fiecare acțiune făcută din panou: credite date sau luate, suspendări, aprobări la casierie, schimbări de setări.</p>'+
  (items.length?'<ol class="ops logList">'+items.map(x=>'<li class="op"><span class="opIcon" aria-hidden="true">✎</span><div class="opText"><b>'+esc(x.text)+'</b><small>'+esc(when(x.at))+' · '+esc(x.who)+'</small></div></li>').join('')+'</ol>':'<p class="hint">Nicio acțiune înregistrată încă.</p>')+'</section>');
}

// ---------------------------------------------------------------- lobby
function lobbyTab(){
 const c=C.state().config;
 const options=games.map((g,i)=>'<option value="'+i+'"'+(i===c.featured?' selected':'')+'>'+esc(g)+' · '+edition(i).type+'</option>').join('');
 body('<form class="panel" id="settings" novalidate><h2 class="panelTitle">Configurare lobby</h2>'+
  '<div class="formRow"><label for="feature">Joc evidențiat (banner)</label><select id="feature" name="feature">'+options+'</select></div>'+
  '<div class="formRow"><label for="headline">Titlu banner</label><input id="headline" name="headline" maxlength="64" required value="'+esc(c.headline)+'"><small>Apare pe banner sub numele jocului. Maximum 64 de caractere.</small></div>'+
  '<div class="switchRow"><span id="pauseLabel">Pauză jocuri</span><button type="button" role="switch" class="switch" id="pause" aria-checked="'+!!c.maintenance+'" aria-labelledby="pauseLabel"><span></span></button><output for="pause">'+(c.maintenance?'Activată':'Dezactivată')+'</output></div>'+
  '<fieldset class="visibleGames"><legend>Jocuri vizibile <small>'+(games.length-c.hidden.length)+' din '+games.length+'</small></legend><label class="field search small"><span class="sr">Filtrează lista</span>'+icon.search+'<input type="search" id="gameFilter" placeholder="Filtrează lista" value="'+esc(A.filter)+'"></label><ul class="gameChecks">'+games.map((g,i)=>'<li data-name="'+esc(fold(g))+'"><label><input type="checkbox" name="visible" value="'+i+'"'+(c.hidden.includes(i)?'':' checked')+'><span class="thumb">'+coverHTML(i)+'</span><span class="gName">'+esc(g)+'<small>'+edition(i).type+'</small></span><span class="state"></span></label></li>').join('')+'</ul></fieldset>'+
  '<p class="err" id="settingsErr" role="alert"></p><button class="btn gold wide" type="submit">Salvează</button>'+
  '<details class="audit"><summary>Istoric lobby</summary><ol>'+(c.audit||[]).map(h=>'<li><time>'+esc(when(h.at))+'</time> '+esc(h.text)+'</li>').join('')+'</ol></details></form>');
 const form=$('#settings'),pause=$('#pause');
 pause.onclick=()=>{const on=pause.getAttribute('aria-checked')!=='true';pause.setAttribute('aria-checked',String(on));pause.nextElementSibling.textContent=on?'Activată':'Dezactivată'};
 const states=()=>$$('.gameChecks input').forEach(i=>i.closest('label').querySelector('.state').textContent=i.checked?'Vizibil':'Ascuns');
 states();form.addEventListener('change',e=>{if(e.target.name==='visible')states()});
 $('#gameFilter').oninput=e=>{A.filter=e.target.value;const q=fold(e.target.value);$$('.gameChecks li').forEach(li=>li.hidden=!li.dataset.name.includes(q))};
 $('#gameFilter').dispatchEvent(new Event('input'));
 form.onsubmit=async e=>{
  e.preventDefault();
  const hidden=$$('.gameChecks input').filter(i=>!i.checked).map(i=>+i.value),featured=+form.feature.value,headline=form.headline.value.trim(),err=$('#settingsErr');err.textContent='';
  if(!headline){err.textContent='Completează titlul bannerului.';form.headline.focus();return}
  if(hidden.includes(featured)){err.textContent='Jocul evidențiat trebuie să fie vizibil.';return}
  const b=form.querySelector('[type=submit]');b.disabled=true;
  try{await C.api({action:'config',headline,featured,maintenance:pause.getAttribute('aria-checked')==='true',hidden});await C.refresh();lobbyTab();C.toast('Lobby salvat.')}
  catch(x){err.textContent=x.message}finally{b.disabled=false}
 };
}
