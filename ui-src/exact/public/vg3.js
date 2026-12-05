// Vegas Games site layer: brand marks, MrBit-style lobby (shortcuts, banner, rows), jackpot page, bottom bar,
// card actions (favourite, demo) and the way back to a game after signing in. It reads the app state and
// re-applies itself whenever the app re-renders a page.
import {slugs,games,cardHTML,coverHTML,edition,collections} from '/lobby.js';
import {tiers,medal} from '/jackpot.js';
import {credit,esc} from '/ui.js';

const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const S=()=>{try{return window.VGapp?.state?.()||{}}catch{return {}}};
const store={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch{return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
const view=$('#view');
const visible=i=>!(S().config?.hidden||[]).includes(i);
const idx=slug=>slugs.indexOf(slug);
const route=()=>location.hash||'#/';
const JP='#/lobby?jackpot',isJp=()=>route()===JP;

// ---------- brand ----------
const WORDMARK='/brand/vg-wordmark.svg',MEDAL='/brand/vg-medal.svg',EMBLEM='/brand/logo.webp';
function brand(){
 $$('header.top .brand img').forEach(img=>{if(!img.dataset.vg3){img.dataset.vg3=1;img.src=WORDMARK;img.width=732;img.height=150;img.alt=''}});
 const fav=$('link[rel=icon]');if(fav&&!fav.href.endsWith('vg-favicon.svg')){fav.type='image/svg+xml';fav.href='/brand/vg-favicon.svg'}
}

// ---------- recent games ----------
function track(){
 const m=/^#\/(joaca|demo)\/([a-z0-9-]+)/.exec(route());if(!m)return;
 const i=idx(m[2]);if(i<0)return;
 const list=store.get('vg-recent',[]).filter(x=>x!==i);list.unshift(i);store.set('vg-recent',list.slice(0,12));
 store.set('vg-last',{i,mode:m[1]});
}
const recents=()=>store.get('vg-recent',[]).filter(i=>slugs[i]&&visible(i));

// ---------- return to the game after signing in ----------
let lastRoute=route();
function authReturn(){
 const r=route();
 if(/^#\/(intra|cont-nou)/.test(r)&&!/[?&]joc=/.test(r)&&/^#\/(joc|joaca|demo)\//.test(lastRoute))store.set('vg-return',{to:lastRoute.replace(/^#\/demo\//,'#/joaca/'),at:Date.now()});
 lastRoute=r;
 const back=store.get('vg-return',null);
 if(back&&S().user&&!/^#\/(joc|joaca)\//.test(r)){store.set('vg-return',null);if(Date.now()-back.at<15*60e3)location.hash=back.to}
}

// ---------- shortcut art: enamel medallions with a gold ring of bulbs ----------
const ICONS={
 search:'<circle cx="27" cy="27" r="12" fill="none" stroke="url(#sg)" stroke-width="6"/><path d="m36 36 11 11" stroke="url(#sg)" stroke-width="7" stroke-linecap="round"/>',
 jackpot:'<path d="M12 26l9 8 11-16 11 16 9-8-4 22H16z" fill="url(#sg)" stroke="#5a2e00" stroke-width="2" stroke-linejoin="round"/><circle cx="32" cy="16" r="3.5" fill="#e3102a"/><rect x="16" y="46" width="32" height="6" rx="2" fill="url(#sg)"/>',
 recent:'<circle cx="32" cy="32" r="18" fill="none" stroke="url(#sg)" stroke-width="5"/><path d="M32 21v12l8 6" fill="none" stroke="url(#sg)" stroke-width="5" stroke-linecap="round"/>',
 fav:'<path d="m32 12 6 13 14 1.6-10.5 9.4 3 13.9L32 43l-12.5 7 3-13.9L12 26.6 26 25z" fill="url(#sg)" stroke="#5a2e00" stroke-width="2" stroke-linejoin="round"/>',
 Originals:'<path d="M18 16h28l-2 7c-7 7-11 16-12 27h-10c1-11 5-20 12-27H24l-2 4h-4z" fill="#e3203f" stroke="#ffd76a" stroke-width="2.5" stroke-linejoin="round"/>',
 Nights:'<path d="M40 12a20 20 0 1 0 12 30A17 17 0 0 1 40 12z" fill="url(#sg)"/><circle cx="46" cy="20" r="2" fill="#fff6c8"/><circle cx="20" cy="18" r="1.6" fill="#fff6c8"/>',
 Atlas:'<circle cx="32" cy="32" r="18" fill="none" stroke="url(#sg)" stroke-width="4"/><path d="M32 14v36M14 32h36M20 20c8 6 16 6 24 0M20 44c8-6 16-6 24 0" fill="none" stroke="url(#sg)" stroke-width="3"/>',
 Arcade:'<rect x="12" y="24" width="40" height="20" rx="10" fill="url(#sg)"/><path d="M22 30v8M18 34h8" stroke="#3a0a10" stroke-width="3" stroke-linecap="round"/><circle cx="41" cy="31" r="3" fill="#e3102a"/><circle cx="46" cy="37" r="3" fill="#e3102a"/>',
 bonus:'<circle cx="32" cy="32" r="19" fill="url(#sg)" stroke="#5a2e00" stroke-width="2"/><path d="M32 13v38M13 32h38M18.5 18.5l27 27M45.5 18.5l-27 27" stroke="#8f0d18" stroke-width="3"/><circle cx="32" cy="32" r="5" fill="#e3102a"/>',
 board:'<path d="M20 14h24v8a12 12 0 0 1-24 0z" fill="url(#sg)"/><path d="M20 17h-6a6 6 0 0 0 6 9M44 17h6a6 6 0 0 1-6 9" fill="none" stroke="url(#sg)" stroke-width="3"/><path d="M29 34h6v8h7v6H22v-6h7z" fill="url(#sg)"/>'
};
const TINT={search:'#2a1b4a',jackpot:'#5c060d',recent:'#1b2f4a',fav:'#4a3410',Originals:'#4a0c14',Nights:'#1c1840',Atlas:'#0f3a3a',Arcade:'#3a1a48',bonus:'#4a0c14',board:'#3a2a0c'};
function disc(key){
 const bulbs=Array.from({length:16},(_,k)=>{const a=k/16*Math.PI*2;return '<circle cx="'+(32+29*Math.cos(a)).toFixed(1)+'" cy="'+(32+29*Math.sin(a)).toFixed(1)+'" r="1.6" fill="#ffe08a"/>'}).join('');
 return '<svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3b8"/><stop offset=".5" stop-color="#f2b632"/><stop offset="1" stop-color="#a8650c"/></linearGradient><radialGradient id="se'+key+'" cx=".5" cy=".35" r=".75"><stop offset="0" stop-color="'+TINT[key]+'"/><stop offset="1" stop-color="#070404"/></radialGradient></defs><circle cx="32" cy="32" r="31.5" fill="#8f0d18"/><circle cx="32" cy="32" r="29.5" fill="url(#sg)"/><circle cx="32" cy="32" r="27" fill="url(#se'+key+')"/>'+bulbs+'<g transform="translate(9.6 9.6) scale(.7)">'+ICONS[key]+'</g></svg>';
}

// ---------- cards with favourite and demo ----------
function card(i,{eager=false}={}){
 const u=S().user,on=!!u?.favorites?.includes(i);
 return '<div class="vgCard">'+cardHTML(i,{eager})+
  (u?'<button type="button" class="vgFav'+(on?' starOn':'')+'" data-fav="'+i+'" aria-pressed="'+on+'" aria-label="'+(on?'Scoate din favorite':'Adaugă la favorite')+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3.2 2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 17l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z"/></svg></button>':'')+
  '<a class="vgDemo" href="#/demo/'+slugs[i]+'" aria-label="Demo '+esc(games[i])+'">Demo</a></div>';
}
function decorate(root){
 // wrap the app's own game cards (catalog, favourites, search results) with the same actions
 $$('a.card[data-game]',root).forEach(a=>{
  if(a.parentElement.classList.contains('vgCard'))return;
  const i=+a.dataset.game,u=S().user,on=!!u?.favorites?.includes(i),w=document.createElement('div');w.className='vgCard';
  a.replaceWith(w);w.appendChild(a);
  if(u){a.querySelector('.favMark')?.remove();w.insertAdjacentHTML('beforeend','<button type="button" class="vgFav'+(on?' starOn':'')+'" data-fav="'+i+'" aria-pressed="'+on+'" aria-label="'+(on?'Scoate din favorite':'Adaugă la favorite')+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3.2 2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 17l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z"/></svg></button>')}
  w.insertAdjacentHTML('beforeend','<a class="vgDemo" href="#/demo/'+slugs[i]+'" aria-label="Demo '+esc(games[i])+'">Demo</a>');
 });
}
function row(id,title,list,more){
 if(!list.length)return '';
 return '<section class="vgRow" aria-labelledby="'+id+'"><div class="vgRowHead"><h2 id="'+id+'">'+title+'</h2>'+(more?'<a class="vgMore" href="#/catalog" data-vg-coll="'+more+'">Vezi toate <span>'+list.length+'</span></a>':'')+'</div><div class="vgStrip" role="list">'+list.map((i,k)=>'<div role="listitem">'+card(i,{eager:k<3})+'</div>').join('')+'</div></section>';
}
const inColl=c=>slugs.map((_,i)=>i).filter(i=>visible(i)&&edition(i).type===c);

// ---------- lobby ----------
function lobby(){
 const L=$('section.vgLobby',view);if(!L||L.dataset.vg3)return;L.dataset.vg3='1';
 const s=S(),u=s.user,feat=Number.isInteger(s.config?.featured)&&visible(s.config.featured)?s.config.featured:idx('vegas-crown');
 const last=store.get('vg-last',null),lastOk=last&&slugs[last.i]&&visible(last.i);
 const shortcuts=[['search','Căutare','#/catalog','data-vg-search'],['jackpot','Jackpot',JP,''],['fav','Favorite',u?'#/favorite':'#/intra',''],['recent','Recente','#vgRecentRow','data-vg-scroll'],
  ...['Originals','Nights','Atlas','Arcade'].map(c=>[c,c,'#/catalog','data-vg-coll="'+c+'"']),['bonus','Roata zilnică','#vgBonus','data-vg-scroll'],['board','Clasament','#boardTitle','data-vg-scroll']];
 const top=
  '<nav class="vgShort" aria-label="Scurtături">'+shortcuts.map(([k,label,href,attr])=>'<a href="'+href+'" '+attr+'><span class="vgDisc">'+disc(k)+'</span><span>'+label+'</span></a>').join('')+'</nav>'+
  (lastOk?'<a class="vgResume" href="#/'+(u?'joaca':'demo')+'/'+slugs[last.i]+'"><span class="vgResumeArt">'+coverHTML(last.i,{eager:true})+'</span><span class="vgResumeText"><small>Continuă de unde ai rămas</small><b>'+esc(games[last.i])+'</b></span><span class="vgResumeGo">'+(u?'Joacă':'Demo')+'</span></a>':'')+
  '<section class="vgBanner" aria-label="Vegas Games"><img class="vgBannerEmblem" src="'+EMBLEM+'" alt="Vegas Games" width="540" height="354"><div class="vgBannerCopy"><small>'+(u?'Recomandat azi':'Bine ai venit')+'</small><b>'+(u?esc(games[feat]):'Sloturi originale și Jackpot Vegas')+'</b>'+
   (u?'<a class="vgBtn" href="#/joaca/'+slugs[feat]+'">Joacă acum</a>':'<a class="vgBtn" href="#/cont-nou">Creează cont</a>')+'</div></section>';
 const rows=
  (u&&u.favorites?.length?row('vgFavRow','Favoritele tale',u.favorites.filter(visible),''):'')+
  row('vgRecentRow','Jucate recent',recents(),'')+
  '<div class="vgPopularSlot"></div>'+
  row('vgNewRow','Noutăți',slugs.map((_,i)=>i).filter(visible).slice(-6).reverse(),'')+
  ['Originals','Nights','Atlas','Arcade'].map(c=>row('vgRow'+c,c,inColl(c),c)).join('')+
  '<a class="vgAll" href="#/catalog" data-vg-coll="Toate">Toate jocurile <span>'+slugs.filter((_,i)=>visible(i)).length+'</span></a>';
 const keep=k=>$(k,L);
 const live=keep('section.vgLive'),jp=keep('#jpBand'),cta=keep('section.vgCta'),pop=keep('section.vgPopular'),mis=keep('section.vgMissions'),prizes=keep('p.vgPrizes'),board=keep('section.board');
 const frag=document.createElement('div');frag.className='vgLobbyTop';frag.innerHTML=top;
 const rowsEl=document.createElement('div');rowsEl.className='vgRows';rowsEl.innerHTML=rows;
 if(pop){pop.classList.add('vgRow');rowsEl.querySelector('.vgPopularSlot').replaceWith(pop)}else rowsEl.querySelector('.vgPopularSlot').remove();
 if(jp){jp.classList.add('vgJpStrip');jp.setAttribute('role','link');jp.tabIndex=0;jp.setAttribute('aria-label','Jackpot Vegas: vezi nivelurile și regulile')}
 if(cta)cta.id='vgBonus';
 L.replaceChildren(...[frag,live,jp,rowsEl,cta,mis,prizes,board].filter(Boolean));
 decorate(L);
}

// ---------- jackpot page ----------
const TIERNAME=Object.fromEntries(tiers.map(([t,n])=>[t,n]));
function jackpotPage(){
 if(!isJp())return;
 if($('.vgJpPage',view))return refreshJp();
 const s=S(),j=s.jackpot;
 const all=slugs.map((_,i)=>i).filter(visible);
 view.innerHTML='<section class="page vgJpPage" aria-labelledby="vgJpTitle">'+
  '<header class="vgJpHead"><img src="'+MEDAL+'" alt="" width="96" height="96"><div><p class="kicker">Vegas Games</p><h1 id="vgJpTitle">Jackpot Vegas</h1><p>Patru fonduri comune, alimentate de rotirile cu credite din toate jocurile.</p></div></header>'+
  '<div class="vgJpTiers" data-vg-jp>'+tiers.map(([t,n,share])=>'<div class="vgJpTier '+t+'">'+medal(t)+'<small>'+n+'</small><b class="num" data-jp-v="'+t+'">'+(j?credit((j.pools?.[t]||0)/100):'…')+'</b><i>'+share+' din premii</i></div>').join('')+'</div>'+
  '<section class="vgJpLast" aria-labelledby="vgJpLastT"><h2 id="vgJpLastT">Ultimul premiu confirmat</h2><div data-vg-jp-last></div></section>'+
  '<section class="vgJpRules" aria-labelledby="vgJpRulesT"><h2 id="vgJpRulesT">Reguli</h2><ol>'+
   '<li>Jackpotul se poate declanșa la orice rotire cu credite, în oricare dintre jocurile de mai jos, indiferent de simbolurile de pe role.</li>'+
   '<li>Când se declanșează, se deschide masa de jackpot: 12 cărți cu fața în jos.</li>'+
   '<li>Întorci câte o carte. Primul nivel care adună trei cărți identice este premiul tău.</li>'+
   '<li>Suma câștigată intră imediat în sold. Fondul câștigat repornește de la valoarea inițială.</li>'+
   '<li>Rotirile demo nu participă la jackpot.</li></ol>'+
   '<p class="vgJpOdds">La o declanșare, nivelurile apar astfel: '+tiers.map(([t,n,share])=>n+' '+share).join(' · ')+'.</p></section>'+
  '<section class="vgRow" aria-labelledby="vgJpGamesT"><div class="vgRowHead"><h2 id="vgJpGamesT">Jocuri participante</h2><span class="vgCount">'+all.length+' jocuri</span></div><div class="vgGrid">'+all.map(i=>card(i)).join('')+'</div></section>'+
  '</section>';
 refreshJp();
}
function refreshJp(){
 const j=S().jackpot;if(!j)return;
 $$('[data-jp-v]',view).forEach(b=>{const t=credit((j.pools?.[b.dataset.jpV]||0)/100);if(b.textContent!==t)b.textContent=t});
 const w=j.wins?.[0],box=$('[data-vg-jp-last]',view);
 if(!box)return;const html=w?'<p class="vgJpWin '+w.tier+'">'+medal(w.tier,'sm')+'<span><b>'+esc(w.name)+'</b> a câștigat Jackpotul '+TIERNAME[w.tier]+'</span><b class="num">'+credit(w.amount/100)+'</b><small>'+new Date(w.at).toLocaleString('ro-RO',{timeZone:'Europe/Bucharest',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'})+'</small></p>'+
  (j.wins.length>1?'<ul class="vgJpWins">'+j.wins.slice(1,6).map(x=>'<li>'+medal(x.tier,'sm')+'<span>'+esc(x.name)+'</span><b class="num">'+credit(x.amount/100)+'</b></li>').join('')+'</ul>':''):'<p class="vgJpNone">Încă nu s-a acordat niciun premiu. Primul jucător norocos va apărea aici.</p>';
 if(box.dataset.html!==html){box.dataset.html=html;box.innerHTML=html}
}

// ---------- bottom bar and side rail ----------
const NAV=[['#/','Lobby','<path d="M4 11.5 12 4l8 7.5V20h-5v-5H9v5H4z"/>'],['#/catalog','Jocuri','<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>'],[JP,'Jackpot','<path d="M4 9l4 3.5L12 6l4 6.5L20 9l-1.6 9H5.6z"/>'],['#/favorite','Favorite','<path d="m12 3.2 2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 17l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z"/>'],['#/profil','Cont','<circle cx="12" cy="8" r="4"/><path d="M4 21c1.2-4.3 4.2-6.5 8-6.5s6.8 2.2 8 6.5"/>']];
function nav(){
 const r=route(),u=S().user;
 const active=h=>h===JP?r===JP:h==='#/'?(r==='#/'||r==='#/lobby'||r===''):r.startsWith(h);
 const html=NAV.map(([h,l,icon])=>{const href=h==='#/profil'&&!u?'#/intra':h;return '<a href="'+href+'"'+(active(h)||(h==='#/profil'&&/^#\/(intra|cont-nou|casierie)/.test(r))?' aria-current="page"':'')+'><svg viewBox="0 0 24 24" aria-hidden="true">'+icon+'</svg><span>'+l+'</span></a>'}).join('');
 $$('[data-nav]').forEach(n=>{if(n.dataset.vg3===html)return;n.dataset.vg3=html;n.innerHTML=html});
}

// ---------- game frames: Vegas Games layer (double-up table, frame, medallion, lines) ----------
function hookFrame(){
 const F=$('#gameFrame');if(!F||F.dataset.vgHook)return;F.dataset.vgHook='1';
 F.addEventListener('load',()=>{
  let d,slug='';try{d=F.contentDocument;slug=F.contentWindow.location.pathname.split('/')[2]||''}catch{return}
  if(!d?.head||slug==='vegas-crown'||d.querySelector('link[href="/vg-game.css"]'))return;
  const i=idx(slug);
  if(i>=0){const ed=edition(i);d.documentElement.style.setProperty('--vg-tone',ed.tone);d.documentElement.dataset.vgKind=ed.kind;d.documentElement.dataset.vgGame=slug}
  const l=d.createElement('link');l.rel='stylesheet';l.href='/vg-game.css';d.head.appendChild(l);
  const sc=d.createElement('script');sc.src='/vg-game.js';d.head.appendChild(sc);
 });
}

// ---------- events ----------
document.addEventListener('click',e=>{
 const c=e.target.closest('[data-vg-coll]');
 if(c){const coll=c.dataset.vgColl;e.preventDefault();const go=()=>{const chip=$('[data-filter="'+coll+'"]');if(chip&&chip.getAttribute('aria-pressed')!=='true')chip.click();scrollTo(0,0)};if(route()!=='#/catalog'){location.hash='#/catalog';setTimeout(go,60)}else go();return}
 const sc=e.target.closest('[data-vg-scroll]');if(sc){const t=$(sc.getAttribute('href'));if(t){e.preventDefault();t.scrollIntoView({behavior:'smooth',block:'start'})}return}
 if(e.target.closest('[data-vg-search]')){e.preventDefault();location.hash='#/catalog';setTimeout(()=>{const all=$('[data-filter="Toate"]');if(all&&all.getAttribute('aria-pressed')!=='true')all.click();const f=$$('[data-search]').find(x=>x.offsetParent);f?.focus()},80);return}
 if(e.target.closest('.vgJpStrip')&&!e.target.closest('button,a'))location.hash=JP;
},true);
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.classList?.contains('vgJpStrip'))location.hash=JP});

// ---------- apply on every render ----------
let busy=false;

// Site rules panel: append the game's symbols, pays at the current bet and line diagrams.
function rulesPanel(){
 const card=document.querySelector('#player .vgInfo .vgInfoCard');if(!card||card.dataset.vgr)return;card.dataset.vgr='1';
 const w=document.querySelector('#gameFrame')?.contentWindow;if(!w?.__vgRules)return;
 w.__vgRules().then(h=>{if(!h)return;const b=document.createElement('div');b.className='vgRules';b.innerHTML=h;card.appendChild(b)}).catch(()=>{});
}

// Bet strip under the balance bar: every accepted bet, the active one highlighted, one tap to change.
const BETS=[1,2,3,5,10,15,20,25,30,40,50,75,100,150,200];
function betStrip(){
 const deck=document.querySelector('#player .vgDeck');if(!deck)return;
 let s=deck.querySelector('.vgBetStrip');
 if(!s){s=document.createElement('div');s.className='vgBetStrip';s.setAttribute('role','group');s.setAttribute('aria-label','Miza');
  s.innerHTML=BETS.map(v=>'<button type="button" data-vg-betv-n="'+v+'">'+v.toLocaleString('ro-RO',{minimumFractionDigits:2})+'</button>').join('');
  const m=deck.querySelector('.vgMeters,.meters,[class*="Meter"]');m?m.after(s):deck.prepend(s)}
 const t=document.querySelector('[data-vg-betv]')?.textContent||'';const cur=parseFloat(t.replace(/\./g,'').replace(',','.'));
 if(s.dataset.cur===String(cur))return;s.dataset.cur=String(cur);
 s.querySelectorAll('button').forEach(b=>{const on=+b.dataset.vgBetvN===cur;b.setAttribute('aria-pressed',String(on));if(on)s.scrollTo({left:b.offsetLeft-s.clientWidth/2+b.offsetWidth/2,behavior:'smooth'})});
}
function apply(){rulesPanel();betStrip();
 if(busy)return;busy=true;
 try{
  brand();nav();hookFrame();
  document.body.classList.toggle('vgRouteJackpot',isJp());
  if(isJp())jackpotPage();else{lobby();decorate(view)}
 }finally{busy=false}
}
new MutationObserver(apply).observe(document.body,{childList:true,subtree:true});
addEventListener('hashchange',()=>{track();authReturn();apply()});
track();authReturn();apply();
setInterval(()=>{if(isJp())refreshJp()},5000);
