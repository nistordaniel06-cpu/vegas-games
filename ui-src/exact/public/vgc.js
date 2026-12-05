// Vegas Crown layout for every game: jackpots and crest on top, the game's reels in the middle,
// and the Vegas Crown status bar, bet strip, controls, speed and footer below. The controls drive the
// existing player deck (hidden), so credits and demo behave the same way.
(()=>{
const P=document.getElementById('player'),F=document.getElementById('gameFrame');if(!P||!F)return;
const BETS=[10,20,30,40,50,60,80,90,100,120,140,160,180,200,250,300,350,400,450,500,600,700,800,900,1000,1200,1400,1600,1800,2000,2500,3000,3500,4000,5000,6000,7000,8000,9000,10000];
const CROWN='/play/vegas-crown/art/';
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
 info:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5"/><path d="M12 11v6M12 7.2v.6"/></svg>'
};
const $=(s,r=document)=>r.querySelector(s);
const fmt=c=>{const s=(Math.abs(c)/100).toFixed(2),[i,d]=s.split('.');return (c<0?'-':'')+i.replace(/\B(?=(\d{3})+(?!\d))/g,' ')+'.'+d};
const cents=t=>{if(!t)return NaN;const v=Number(String(t).trim().replace(/\s/g,'').replace(/[^0-9,.\-]/g,'').replace(/\.(?=\d{3}\b)/g,'').replace(',','.'));return Math.round(v*100)};
const doc=()=>{try{return F.contentDocument}catch{return null}};
const path=()=>{try{return F.contentWindow.location.pathname||''}catch{return ''}};
const slug=()=>/^\/play\//.test(path())?path().split('/')[2]||'':'';
const label=()=>(P.getAttribute('aria-label')||'').replace(/\s*·.*$/,'').trim();
const deck=()=>$('#player .vgDeck');
const ls={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v)}catch{}}};

let ui=null,on=false,busyBet=false,restored=false;
function build(){
 ui=document.createElement('div');ui.id='vgc';ui.setAttribute('aria-hidden','false');
 ui.innerHTML=
 '<header class="vgc-top"><div class="vgc-jpcol">'+
  '<div class="vgc-jp"><img src="'+CROWN+'suit-spade.svg" alt=""><b data-vgc-jp="gold">…</b><span class="sr">Jackpot Aur</span></div>'+
  '<div class="vgc-jp"><img src="'+CROWN+'suit-diamond.svg" alt=""><b data-vgc-jp="silver">…</b><span class="sr">Jackpot Argint</span></div></div>'+
  '<div class="vgc-crest"><img src="'+CROWN+'crown.svg" alt="" class="vgc-crest-crown"><h1 class="vgc-title"></h1></div>'+
  '<div class="vgc-jpcol right">'+
  '<div class="vgc-jp"><b data-vgc-jp="ruby">…</b><img src="'+CROWN+'suit-heart.svg" alt=""><span class="sr">Jackpot Rubin</span></div>'+
  '<div class="vgc-jp"><b data-vgc-jp="bronze">…</b><img src="'+CROWN+'suit-club.svg" alt=""><span class="sr">Jackpot Bronz</span></div></div></header>'+
 '<div class="vgc-status" aria-live="polite"><div class="vgc-st-left"><small>BALANȚĂ:</small><b data-vgc-bal>…</b><small class="vgc-unit">cr.</small></div>'+
  '<div class="vgc-st-mid" data-vgc-msg>VĂ RUGĂM PLASAȚI PARIUL</div>'+
  '<div class="vgc-st-right"><small>ULTIMUL CÂȘTIG:</small><b data-vgc-win></b><small class="vgc-unit" data-vgc-winu></small></div></div>'+
 '<div class="vgc-bets" role="group" aria-label="Mize"><div class="vgc-track">'+BETS.map(b=>'<button type="button" class="vgc-bet" data-vgc-bet="'+b+'" aria-pressed="false"><small>cr.</small><b>'+(b>=10000?'100':fmt(b))+'</b><i>PARIU</i></button>').join('')+'</div></div>'+
 '<div class="vgc-ctrl"><button type="button" class="vgc-round green" data-vgc-left aria-label="Rotiri automate">'+ICON.auto+'</button>'+
  '<button type="button" class="vgc-start" data-vgc-start aria-label="Pornește rotirea. Ține apăsat pentru Turbo"><svg class="vgc-ring" viewBox="0 0 120 120" aria-hidden="true"><defs><path id="vgc-ringpath" d="M60 60m-49 0a49 49 0 1 1 98 0a49 49 0 1 1 -98 0"/></defs><text><textPath href="#vgc-ringpath" startOffset="2%">ȚINE APĂSAT PENTRU TURBO SPIN</textPath></text></svg><span class="vgc-start-icon">'+ICON.spin+'</span></button>'+
  '<button type="button" class="vgc-round blue" data-vgc-right aria-label="Opțiuni de pariere">'+ICON.coins+'</button></div>'+
 '<div class="vgc-speed" role="group" aria-label="Viteză"><button type="button" data-vgc-fast aria-pressed="false" data-stage="1" aria-label="Viteză normală"><span>▸▸</span></button><button type="button" data-vgc-ultra aria-pressed="false" aria-label="Rotire turbo"><span>▸|</span></button></div>'+
 '<footer class="vgc-foot"><button type="button" class="vgc-icon" data-vgc-home data-vg-back aria-label="Înapoi la lobby">'+ICON.home+'</button><div class="vgc-foot-r"><button type="button" class="vgc-icon" data-vgc-sound data-vg-sound aria-label="Sunet">'+ICON.sound+'</button><button type="button" class="vgc-icon" data-vgc-menu aria-label="Meniu">'+ICON.menu+'</button></div></footer>'+
 '<div class="vgc-sheet" data-vgc-sheet hidden role="dialog" aria-label="Opțiuni de pariere"><div class="vgc-sheet-head"><h2>OPȚIUNI DE PARIERE</h2><button type="button" class="vgc-x" data-vgc-close aria-label="Închide">×</button></div><div class="vgc-grid">'+BETS.map(b=>'<button type="button" class="vgc-bet" data-vgc-bet="'+b+'" aria-pressed="false"><small>cr.</small><b>'+(b>=10000?'100':fmt(b))+'</b><i>PARIU</i></button>').join('')+'</div></div>'+
 '<section class="vgc-gamble" data-vgc-gamble hidden aria-label="Dublaj"><div class="vgc-g-spot"></div><p class="vgc-g-hist-title">ISTORIC</p><div class="vgc-g-hist" data-g-hist></div>'+
  '<div class="vgc-g-stage"><div class="vgc-g-podium"></div><div class="vgc-card" data-g-card><div class="vgc-card-in"><div class="vgc-card-back"></div><div class="vgc-card-face"></div></div></div><div class="vgc-g-win" data-g-win hidden><b>WIN</b><span data-g-winamt></span></div></div>'+
  '<div class="vgc-g-amts"><div><b data-g-cur></b><small>SUMĂ CURENTĂ</small></div><div><b data-g-pos></b><small>LA DUBLARE</small></div></div>'+
  '<p class="vgc-g-left">ÎNCERCĂRI RĂMASE <b data-g-tries>3</b></p>'+
  '<div class="vgc-g-btns" data-g-btns><button type="button" class="vgc-g-btn black" data-g-pick="black" aria-label="Negru, pică"><img src="'+CROWN+'suit-spade.svg" alt=""></button><button type="button" class="vgc-g-btn collect" data-g-pick="collect" aria-label="Încasează">'+ICON.tray+'</button><button type="button" class="vgc-g-btn red" data-g-pick="red" aria-label="Roșu, inimă"><img src="'+CROWN+'suit-heart.svg" alt=""></button></div>'+
  '<div class="vgc-g-foot"><span>BALANȚĂ: <b data-g-bal></b> cr.</span><span>CÂȘTIG: <b data-g-wc></b> cr.</span></div></section>'+
 '<div class="vgc-autopick" data-vgc-autopick hidden role="menu" aria-label="Număr de rotiri automate">'+[10,25,50,100].map(n=>'<button type="button" data-vgc-auto="'+n+'">'+n+'</button>').join('')+'</div>';
 ui.insertAdjacentHTML('beforeend','<section class="vgc-menu" data-vgc-menupanel hidden role="dialog" aria-labelledby="vgc-m-title"><header class="vgc-m-head"><h2 id="vgc-m-title"></h2><button type="button" class="vgc-x" data-vgc-mclose aria-label="Închide meniul">×</button></header><div class="vgc-m-body" data-vgc-mbody></div><nav class="vgc-m-tabs" aria-label="Pagini meniu"><button type="button" data-vgc-tab="settings" aria-label="Setările jocului">'+ICON.gear+'</button><button type="button" data-vgc-tab="auto" aria-label="Setări autoplay">'+ICON.cycle+'</button><button type="button" data-vgc-tab="info" aria-label="Informații">'+ICON.info+'</button></nav></section>');
 P.appendChild(ui);
}

// ---- game side: reels only ----
function frameMode(){
 const d=doc();if(!d||!d.head||d.getElementById('vgc-game-css'))return;
 const l=d.createElement('link');l.id='vgc-game-css';l.rel='stylesheet';l.href='/vgc-game.css';d.head.appendChild(l);
 d.documentElement.classList.add('vgcMode');
 const sc=d.createElement('script');sc.src='/vgc-game.js';d.head.appendChild(sc);
}

// ---- bet: step the game's own bet buttons until the value matches ----
function curBet(){const d=doc();return cents(d&&d.getElementById('m-bet')?.textContent)}
async function setBet(v){
 const d=doc();if(!d||busyBet)return;busyBet=true;
 try{
  for(let i=0;i<80;i++){
   const c=curBet();if(!(c>0)||c===v)break;
   const b=d.getElementById(c<v?'bet-up':'bet-down');if(!b||b.disabled)break;
   b.click();await new Promise(r=>setTimeout(r,0));if(curBet()===c)break;
  }
 }finally{busyBet=false;sync(true)}
 if(curBet()!==v)toast('Miza '+fmt(v)+' nu este disponibilă în acest joc.');
 ls.set('vgc-bet',String(curBet()));
}
function toast(m){try{window.VGapp?.toast(m)}catch{}}

// ---- state mirror ----
let last={};
const set=(el,k,v)=>{if(el&&last[k]!==v){last[k]=v;el.textContent=v}};
function sync(force){
 if(!on||!ui)return;
 if(force)last={};
 const dk=deck(),d=doc();
 const bal=cents($('[data-vg-bal]',dk||document)?.textContent);
 set($('[data-vgc-bal]',ui),'bal',isNaN(bal)?'…':fmt(bal));
 const win=cents($('[data-vg-win]',dk||document)?.textContent);
 set($('[data-vgc-win]',ui),'win',win>0?fmt(win):'');
 set($('[data-vgc-winu]',ui),'winu',win>0?'cr.':'');
 // jackpots
 let jp=null;try{jp=window.VGapp?.state?.()?.jackpot}catch{}
 for(const t of ['gold','silver','ruby','bronze']){const v=jp?.pools?.[t];set($('[data-vgc-jp="'+t+'"]',ui),'jp'+t,v==null?'…':fmt(v))}
 // title
 let name='';try{name=(slug()&&(d?.querySelector('header h1')?.textContent||d?.title?.split('·')[0]))||label()}catch{}
 set($('.vgc-title',ui),'title',(name||'').trim().toUpperCase());
 // bet strip
 const b=curBet();
 if(last.bet!==b){last.bet=b;ui.querySelectorAll('[data-vgc-bet]').forEach(x=>{const p=+x.dataset.vgcBet===b;x.setAttribute('aria-pressed',String(p));if(p&&x.closest('.vgc-bets')){const s=x.closest('.vgc-bets');const xr=x.getBoundingClientRect(),sr=s.getBoundingClientRect();s.scrollTo({left:s.scrollLeft+xr.left-sr.left-sr.width/2+xr.width/2,behavior:force?'auto':'smooth'})}})}
 // controls
 
 const picking=!!dk?.classList.contains('picking');
 const spinB=dk?.querySelector('[data-vg-spin]'),spinning=!!spinB?.classList.contains('busy');
 const autoB=dk?.querySelector('[data-vg-auto]'),auto=autoB?.getAttribute('aria-pressed')==='true';
 const wait=!!dk?.classList.contains('vgWait');
 ui.classList.toggle('busy',spinning||auto);
 const st=$('[data-vgc-start]',ui),left=$('[data-vgc-left]',ui),right=$('[data-vgc-right]',ui);
 const mode=picking?'collect':spinning?'stop':'spin';
 if(last.mode!==mode){last.mode=mode;st.classList.toggle('stop',mode==='stop');st.classList.toggle('collect',mode==='collect');
  $('.vgc-start-icon',st).innerHTML=mode==='collect'?ICON.tray:mode==='stop'?'':ICON.spin;
  st.setAttribute('aria-label',mode==='collect'?'Încasează câștigul':mode==='stop'?'Oprește rolele':'Pornește rotirea. Ține apăsat pentru Turbo')}
 st.disabled=wait||(!picking&&!!spinB?.disabled);
 const lm=picking?'x2':auto?'count':'auto';
 if(last.lm!==lm+(auto?autoB.textContent:'')){last.lm=lm+(auto?autoB.textContent:'');
  left.className='vgc-round'+(lm==='x2'?'':' green');
  left.innerHTML=lm==='x2'?ICON.x2:lm==='count'?'<span class="vgc-count">'+((autoB.textContent.match(/\d+/)||['∞'])[0])+'</span>':ICON.auto;
  left.setAttribute('aria-label',lm==='x2'?'Dublaj':lm==='count'?'Oprește rotirile automate':'Rotiri automate')}
 left.disabled=wait||(spinning&&!auto&&!picking);
 right.disabled=wait||spinning||picking||auto;
 ui.querySelectorAll('.vgc-bets .vgc-bet').forEach(x=>x.disabled=spinning||picking||auto);
 // speed: one button, three steps
 const sp=ls.get('vg-speed')||'1',fb=$('[data-vgc-fast]',ui);
 if(fb.dataset.stage!==sp){fb.dataset.stage=sp;fb.setAttribute('aria-pressed',String(sp!=='1'));$('span',fb).textContent={'1':'▸▸','2':'▸▸▸','3':'▸▸▸▸'}[sp]||'▸▸';fb.setAttribute('aria-label',SPD[sp]||SPD['1'])}
 $('[data-vgc-ultra]',ui).setAttribute('aria-pressed',String(!!ultraPrev&&auto));
 if(ultraPrev&&!auto&&Date.now()-ultraT>1500){const v=ultraPrev;ultraPrev=null;speed(v)}
 gamble(d);
 // sound
 const snd=ls.get('cg-sound')!=='off';
 if(last.snd!==snd){last.snd=snd;$('[data-vgc-sound]',ui).innerHTML=snd?ICON.sound:ICON.mute;$('[data-vgc-sound]',ui).setAttribute('aria-pressed',String(snd))}
 // message
 let msg='VĂ RUGĂM PLASAȚI PARIUL',line=false;
 const lbl=d?.querySelector('.vgLineLabel,.vgCLabel')?.textContent||'';
 const status=(d?.getElementById('status')?.textContent||'').trim();
 if(picking&&lbl){msg=lbl;line=true}
 else if(picking)msg='CÂȘTIG! APĂSAȚI X2 PENTRU DUBLAJ';
 else if(lbl&&!spinning){msg=lbl;line=true}
 else if(/gratuit|free|bonus|hold|respin|reîncerc/i.test(status))msg=status;
 else if(spinning)msg='NOROC!';
 const m=$('[data-vgc-msg]',ui);m.classList.toggle('line',line);set(m,'msg',msg);
}


// ---- gamble: the Vegas Crown table, driven by the game's own double (cards come from the server in credit play) ----
let gd=null,gmo=null;
const cents0=cents;
const FACE={red:CROWN+'face-heart.svg',black:CROWN+'face-spade.svg'};
function gamble(d){
 const g=$('[data-vgc-gamble]',ui),dlg=d?.querySelector('dialog.cg-double[open].vgShow')||null;
 if(!dlg){if(gd){gd=null;gmo?.disconnect();gmo=null;g.hidden=true;g.classList.remove('out');P.classList.remove('vgcGam')}return}
 if(dlg!==gd){
  gd=dlg;gmo?.disconnect();gmo=new MutationObserver(gpaint);gmo.observe(dlg,{subtree:true,childList:true,characterData:true,attributes:true});
  const top=$('.vgc-top',ui);g.style.setProperty('--g-top',(top.offsetTop+top.offsetHeight)+'px');
  g.classList.remove('out');$('[data-g-card]',g).className='vgc-card pulse';g.hidden=false;P.classList.add('vgcGam');
 }
 gpaint();
}
function gpaint(){
 const dlg=gd;if(!dlg||!ui)return;const g=$('[data-vgc-gamble]',ui);
 const cents=t=>cents0(String(t||'').replace(/cr\.?/gi,''));
 const cur=cents(dlg.querySelector('.amount')?.textContent)||0,pt=dlg.querySelector('.potential')?.textContent||'';
 set($('[data-g-cur]',g),'gcur',fmt(cur));set($('[data-g-pos]',g),'gpos',fmt(/\d/.test(pt)?cents(pt):0));
 set($('[data-g-wc]',g),'gwc',fmt(cur));
 const bal=cents(dlg.querySelector('.balance')?.textContent);set($('[data-g-bal]',g),'gbal',isNaN(bal)?'…':fmt(bal));
 set($('[data-g-tries]',g),'gtries',(dlg.querySelector('.vgtTries b')?.textContent||'3').trim());
 let h=[];try{h=JSON.parse(ls.get('vg-dbl-hist')||'[]')}catch{}
 const hk=h.slice(0,5).join();if(last.ghist!==hk){last.ghist=hk;$('[data-g-hist]',g).innerHTML='<img src="'+CROWN+'back-red.svg" alt="">'+h.slice(0,5).map(c=>'<img src="'+(FACE[c]||FACE.black)+'" alt="'+(c==='red'?'roșu':'negru')+'">').join('')}
 const pc=dlg.querySelector('.playing-card'),card=$('[data-g-card]',g),shown=!!pc?.classList.contains('revealed');
 if(shown&&pc.dataset.color)$('.vgc-card-face',card).style.backgroundImage='url('+(FACE[pc.dataset.color]||FACE.black)+')';
 card.classList.toggle('flip',shown);card.classList.toggle('pulse',!shown);
 const w=dlg.querySelector('.vgtWin'),gw=$('[data-g-win]',g);
 if(w&&!w.hidden){set($('[data-g-winamt]',g),'gwin',fmt(cents(w.querySelector('span')?.textContent)||0));gw.hidden=false}else gw.hidden=true;
 const btns=[...dlg.querySelectorAll('[data-choice]')],fin=!!dlg.querySelector('.colors')?.hidden||/Continuă/.test(dlg.querySelector('[data-choice=collect]')?.textContent||'');
 $('[data-g-btns]',g).classList.toggle('off',fin||!!dlg.querySelector('.vgtBtns.vgtWait')||btns.every(b=>b.disabled));
 g.classList.toggle('out',dlg.classList.contains('vgtOut'));
}

// ---- menu: settings, autoplay and information, as in Vegas Crown ----
const esc=t=>String(t??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const KARMA_PAY=[[10,100,'Narval'],[8,250,'Tort'],[0,50,'Extraterestru'],[9,75,'Bacon'],[4,25,'Portocaliu-roșu'],[3,20,'Trei săgeți sus'],[2,15,'Două săgeți sus'],[1,10,'O săgeată sus'],[5,8,'O săgeată jos'],[6,6,'Două săgeți jos'],[7,4,'Trei săgeți jos']];
const KARMA_LINES=[[0,1,2],[3,4,5],[6,7,8],[0,4,8],[6,4,2]];
const PRISM_PAY=[1,3,9,18,36,72,144,288,576];
let mtab='settings',lobbyMod=null;
const curBetC=()=>{const b=curBet();return b>0?b:100};
function sw(attr,on,label,sub){return '<div class="vgc-row"><span><b>'+label+'</b>'+(sub?'<small>'+sub+'</small>':'')+'</span><button type="button" class="vgc-switch" role="switch" '+attr+' aria-checked="'+on+'" aria-label="'+label+'"><i></i></button></div>'}
function settingsHTML(){
 const sp=ls.get('vg-speed')||'1';
 return sw('data-vgc-sw="sound"',ls.get('cg-sound')!=='off','Sunet','Rolele, câștigurile și efectele')
 +sw('data-vgc-sw="music"',ls.get('vg-music')!=='off','Muzică de fundal','Muzica lounge din aplicație')
 +'<div class="vgc-row"><span><b>Viteza rotirii</b><small>Butonul ▸▸ de sub rotire schimbă viteza</small></span><div class="vgc-seg3" role="group" aria-label="Viteza rotirii">'+[['1','Normală'],['2','Rapidă'],['3','Foarte rapidă']].map(([v,l])=>'<button type="button" data-vgc-spd="'+v+'" aria-pressed="'+(sp===v)+'">'+l+'</button>').join('')+'</div></div>'
 +'<button type="button" class="vgc-greenbtn" data-vgc-home data-vg-back>ÎNAPOI ÎN LOBBY</button>';
}
let autoN=10;
function autoHTML(){
 const bet=curBetC(),bal=cents($('[data-vg-bal]',deck()||document)?.textContent);
 return '<h3 class="green">ROTIRI AUTOMATE</h3><p>Alege câte rotiri să pornească, cu miza curentă. Rotirile se opresc la un câștig care poate fi dublat, la un bonus sau când apeși din nou butonul din stânga.</p>'
 +'<div class="vgc-autocount">'+[10,25,50,100].map(n=>'<button type="button" data-vgc-auton="'+n+'" aria-pressed="'+(n===autoN)+'"><b>'+n+'</b><small>Rotiri</small><small>'+fmt(n*bet)+' cr.</small></button>').join('')+'</div>'
 +'<button type="button" class="vgc-greenbtn" data-vgc-autogo>JUCAȚI ACUM</button>'
 +'<h3 class="green">ULTRA PLAY</h3><p>Rotiri automate la cea mai mare viteză, cu numărul de rotiri ales mai sus. După ultima rotire, viteza revine la cea aleasă de tine.</p><button type="button" class="vgc-greenbtn" data-vgc-ultrago>CĂTRE ULTRA PLAY</button>'
 +'<h3 class="green">TURBO</h3><p>Ține apăsat butonul mare de rotire pentru rotiri turbo continue. Când îl eliberezi, rotirile se opresc.</p>'
 +'<div class="vgc-m-foot"><span>BALANȚĂ: '+(isNaN(bal)?'…':fmt(bal))+' cr.</span><span>PARIU: '+fmt(bet)+' cr.</span></div>';
}
function lineFig(n,cols,rows,on){let g='';for(let c=0;c<cols;c++)for(let r=0;r<rows;r++)g+='<rect x="'+(1+c*20)+'" y="'+(1+r*20)+'" width="18" height="18" fill="'+(on(c,r)?'#7ad12a66':'#222')+'" stroke="#444"/>';return '<figure><svg viewBox="0 0 '+(cols*20+2)+' '+(rows*20+2)+'">'+g+'</svg><figcaption>Linia '+n+'</figcaption></figure>'}
async function payHTML(s,kind){
 const w=F.contentWindow,bet=curBetC();
 if(s==='karma-club'){
  return '<h3>Tabel de plăți</h3><p>Valorile sunt pentru miza curentă, '+fmt(bet)+' cr., pe o linie câștigătoare.</p><div class="vgc-pay">'+KARMA_PAY.map(([id,v,name])=>'<div><div class="ims"><img src="/arcade-art/karma-club/'+id+'.webp" alt="'+name+'"></div><table><tr><td>x3</td><td>'+fmt(Math.round(v*bet/5))+' cr.</td></tr></table>'+(id===9?'<small>WILD</small>':'')+'</div>').join('')+'</div>'
  +'<p>Oricare trei săgeți în sus plătesc '+fmt(Math.round(6*bet/5))+' cr., oricare trei săgeți în jos plătesc '+fmt(Math.round(2*bet/5))+' cr. Baconul înlocuiește orice simbol.</p>'
  +'<h3>Linii de plată</h3><div class="vgc-lines">'+KARMA_LINES.map((l,i)=>lineFig(i+1,3,3,(c,r)=>l.includes(r*3+c))).join('')+'</div>';
 }
 if(s==='prism-vault'){
  return '<h3>Tabel de plăți</h3><p>Patru sau mai multe cristale de aceeași culoare, oriunde pe cele 4 role, plătesc o dată pe culoare. Valori pentru miza curentă, '+fmt(bet)+' cr.</p><div class="vgc-pay">'+[0,1,2,3,4,5,6,7].map(id=>'<div><div class="ims"><img src="/arcade-art/prism-vault/'+id+'.webp" alt=""></div></div>').join('')+'</div>'
  +'<table class="vgc-tbl">'+PRISM_PAY.map((v,i)=>'<tr><td>'+(i+4)+' cristale</td><td>'+fmt(v*bet)+' cr.</td></tr>').join('')+'</table>';
 }
 if(w?.__vgRules){try{const h=await w.__vgRules();if(h)return '<div class="vgRules">'+h+'</div>'}catch{}}
 if(w?.__vgcInfo){try{const g=w.__vgcInfo();if(g&&g.syms.length){
  const cols=g.lines[0]?.n===9?3:5,rows=3;
  return '<h3>Tabel de plăți</h3><p>Valorile sunt pentru miza curentă, '+fmt(bet)+' cr.</p><div class="vgc-pay">'+g.syms.map(x=>'<div><div class="ims"><img src="'+esc(x.img)+'" alt=""></div><table>'+x.pays.map(([n,v])=>'<tr><td>'+esc(n)+'</td><td>'+esc(v)+' cr.</td></tr>').join('')+'</table></div>').join('')+'</div>'
  +(g.lines.length?'<h3>Linii de plată</h3><div class="vgc-lines">'+g.lines.map((l,i)=>{const C=Math.round(l.n/rows);return lineFig(i+1,C,rows,(c,r)=>l.on[r*C+c])}).join('')+'</div>':'');
 }}catch{}}
 return '';
}
async function infoHTML(){
 const s=slug();let title=(doc()?.querySelector('header h1')?.textContent||'').trim(),chips=[],text='';
 try{lobbyMod??=await import('/lobby.js');const i=lobbyMod.slugs.indexOf(s);if(i>=0){title=lobbyMod.games[i]||title;const r=lobbyMod.rules(i)||{};chips=r.chips||[];text=[r.text||''].flat(9).join(' ')}}catch{}
 const pays=await payHTML(s);
 return '<h3 style="margin-top:0">'+esc(title.toUpperCase())+'</h3>'+(chips.length?'<div class="vgc-chips">'+chips.map(c=>'<span>'+esc(c)+'</span>').join('')+'</div>':'')+(text?'<h3>Introducere</h3><p>'+esc(text)+'</p>':'')
 +pays
 +'<h3>Dublaj</h3><p>După un câștig, butonul din stânga devine x2. Alegi roșu sau negru: dacă ghicești culoarea cărții, câștigul se dublează și poți încerca din nou, de cel mult trei ori. Dacă greșești, pierzi suma din dublaj. Butonul mare încasează câștigul.</p>'
 +'<h3>Jackpot Vegas Games</h3><p>Cele patru casete de sus arată fondurile jackpotului: Aur (♠), Rubin (♥), Argint (♦) și Bronz (♣). Jackpotul se poate declanșa la orice rotire cu credite, iar premiul se alege la masa cu cărți.</p>'
 +'<h3>Butoane</h3><table class="vgc-tbl"><tr><td>'+ICON.spin+'</td><td>Pornește rotirea. Ține apăsat pentru turbo. În timpul rotirii oprește rolele, după un câștig îl încasează.</td></tr><tr><td>'+ICON.auto+'</td><td>Rotiri automate. După un câștig devine x2 pentru dublaj.</td></tr><tr><td>'+ICON.coins+'</td><td>Opțiuni de pariere: toate mizele, de la 0.10 la 100 cr.</td></tr></table>'
 +'<p class="vgc-note">Jocurile folosesc credite virtuale Vegas Games, fără valoare monetară.</p>';
}
async function showTab(tab){
 const mp=$('[data-vgc-menupanel]',ui),body=$('[data-vgc-mbody]',ui);mtab=tab;
 ui.querySelectorAll('[data-vgc-tab]').forEach(b=>b.dataset.vgcTab===tab?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
 $('#vgc-m-title',ui).textContent={settings:'SETĂRILE JOCULUI',auto:'SETĂRI AUTOPLAY',info:'INFORMAȚII'}[tab];
 body.scrollTop=0;body.innerHTML=tab==='settings'?settingsHTML():tab==='auto'?autoHTML():'<p>…</p>';
 if(tab==='info'){const h=await infoHTML();if(mtab==='info'&&!mp.hidden)body.innerHTML=h}
}
function openMenu(tab){const mp=$('[data-vgc-menupanel]',ui);$('[data-vgc-sheet]',ui).hidden=true;$('[data-vgc-autopick]',ui).hidden=true;mp.hidden=false;showTab(tab||mtab)}
function closeMenu(){$('[data-vgc-menupanel]',ui).hidden=true}
function menuClick(t){
 if(t.closest('[data-vgc-menu]')){const mp=$('[data-vgc-menupanel]',ui);mp.hidden?openMenu('settings'):closeMenu();return true}
 if(t.closest('[data-vgc-mclose]')){closeMenu();return true}
 const tb=t.closest('[data-vgc-tab]');if(tb){showTab(tb.dataset.vgcTab);return true}
 const s=t.closest('[data-vgc-sw]');if(s){const k=s.dataset.vgcSw;
  if(k==='sound'||k==='music'){const b=document.createElement('button');b.hidden=true;b.setAttribute(k==='sound'?'data-vg-sound':'data-vg-music','');ui.appendChild(b);b.click();b.remove();last.snd=null}
  setTimeout(()=>{if(mtab==='settings')$('[data-vgc-mbody]',ui).innerHTML=settingsHTML();sync()},30);return true}
 const sv=t.closest('[data-vgc-spd]');if(sv){speed(sv.dataset.vgcSpd);ui.querySelectorAll('[data-vgc-spd]').forEach(b=>b.setAttribute('aria-pressed',String(b===sv)));return true}
 if(t.closest('[data-vgc-ultrago]')){closeMenu();ultra(autoN);return true}
 const an=t.closest('[data-vgc-auton]');if(an){autoN=+an.dataset.vgcAuton;ui.querySelectorAll('[data-vgc-auton]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.vgcAuton===autoN)));return true}
 if(t.closest('[data-vgc-autogo]')){closeMenu();startAuto(autoN);return true}
 return false;
}

// ---- actions ----
const click=s=>{const e=deck()?.querySelector(s);if(e&&!e.disabled)e.click();return e};
function press(sel){const e=document.querySelector(sel);e&&e.click()}
let holdT=0,held=false,prevSpeed=null;
function onStartDown(e){
 if(!on)return;held=false;clearTimeout(holdT);
 const dk=deck();if(dk?.classList.contains('picking')||dk?.querySelector('[data-vg-spin]')?.classList.contains('busy'))return;
 holdT=setTimeout(()=>{held=true;prevSpeed=ls.get('vg-speed')||'1';speed('3');startAuto(100);$('[data-vgc-start]',ui).classList.add('turbo')},550);
}
function onStartUp(){clearTimeout(holdT);if(held){stopAuto();if(prevSpeed)speed(prevSpeed);prevSpeed=null;$('[data-vgc-start]',ui).classList.remove('turbo');setTimeout(()=>held=false,50)}}
const SPD={'1':'Viteză normală','2':'Viteză rapidă','3':'Viteză foarte rapidă'};
let ultraPrev=null,ultraT=0;
function ultra(n){if(!ultraPrev)ultraPrev=ls.get('vg-speed')||'1';ultraT=Date.now();speed('3');startAuto(n)}
function speed(v){const b=document.createElement('button');b.dataset.vgSpeed=v;b.hidden=true;ui.appendChild(b);b.click();b.remove();sync()}
function startAuto(n){setTimeout(()=>{const dk=deck();if(!dk)return;const a=dk.querySelector('[data-vg-auto]');if(!a||a.getAttribute('aria-pressed')==='true')return;a.click();setTimeout(()=>{const b=document.querySelector('[data-vg-auto-n="'+n+'"]');b?b.click():document.querySelector('.vgAutoMenu')?.remove();sync()},30)},0)}
function stopAuto(){const a=deck()?.querySelector('[data-vg-auto]');if(a&&a.getAttribute('aria-pressed')==='true')a.click();document.querySelector('.vgAutoMenu')?.remove()}

document.addEventListener('click',e=>{
 if(!on||!ui||!ui.contains(e.target))return;
 const t=e.target;
 if(menuClick(t))return;
 const bet=t.closest('[data-vgc-bet]');if(bet){if(!bet.disabled){setBet(+bet.dataset.vgcBet);if(bet.closest('[data-vgc-sheet]'))$('[data-vgc-sheet]',ui).hidden=true}return}
 if(t.closest('[data-vgc-start]')){if(held)return;const dk=deck();if(dk?.classList.contains('picking'))press('[data-vg-pick="collect"]');else click('[data-vg-spin]');setTimeout(sync,30);return}
 if(t.closest('[data-vgc-left]')){const dk=deck();const ap=$('[data-vgc-autopick]',ui);
  if(dk?.classList.contains('picking')){press('[data-vg-pick="double"]');return}
  if(dk?.querySelector('[data-vg-auto]')?.getAttribute('aria-pressed')==='true'){stopAuto();return}
  ap.hidden=!ap.hidden;return}
 const an=t.closest('[data-vgc-auto]');if(an){$('[data-vgc-autopick]',ui).hidden=true;startAuto(+an.dataset.vgcAuto);return}
 if(t.closest('[data-vgc-right]')){$('[data-vgc-autopick]',ui).hidden=true;$('[data-vgc-sheet]',ui).hidden=false;sync(true);return}
 if(t.closest('[data-vgc-close]')){$('[data-vgc-sheet]',ui).hidden=true;return}
 if(t.closest('[data-vgc-fast]')){const v={'1':'2','2':'3','3':'1'}[ls.get('vg-speed')||'1']||'1';speed(v);toast(SPD[v]);return}
 if(t.closest('[data-vgc-ultra]')){if(ultraPrev){stopAuto();return}openMenu('auto');return}
 const gp=t.closest('[data-g-pick]');if(gp){const b=gd?.querySelector('[data-choice="'+gp.dataset.gPick+'"]');if(b&&!b.disabled&&!$('[data-g-btns]',ui).classList.contains('off'))b.click();return}
 if(t.closest('[data-vgc-home]')){stopAuto();return}
 if(t.closest('[data-vgc-sound]')){setTimeout(()=>{last.snd=null;sync()},50);return}
},true);
document.addEventListener('pointerdown',e=>{if(on&&ui&&e.target.closest?.('[data-vgc-start]'))onStartDown(e)},true);
['pointerup','pointercancel','pointerleave'].forEach(ev=>document.addEventListener(ev,e=>{if(on&&ui&&e.target.closest?.('[data-vgc-start]'))onStartUp()},true));
document.addEventListener('keydown',e=>{if(!on)return;if(e.key==='Escape'){closeMenu();$('[data-vgc-sheet]',ui).hidden=true;$('[data-vgc-autopick]',ui).hidden=true}});

// ---- mode switch ----
// Vegas Crown has its own page; every other game gets this layout from the moment the player opens.
const isCrown=()=>slug()==='vegas-crown'||(!slug()&&/^Vegas Crown$/i.test(label()));
let openedAt=0,wasOpen=false;
function ready(){
 const s=slug(),d=doc(),dk=deck();
 if(!s||!d||d.readyState==='loading')return false;
 if(Date.now()-openedAt>12000)return true;
 if(!d.getElementById('vgc-game-css')||!(curBet()>0)||!restored||busyBet)return false;
 if(d.querySelector('#loader:not(.done),#intro:not(.done)'))return false;
 return !!dk&&!dk.classList.contains('vgWait');
}
function check(){
 if(P.open&&!wasOpen)openedAt=Date.now();wasOpen=P.open;
 const want=P.open&&!isCrown();
 if(want&&!ui)build();
 if(want!==on){on=want;P.classList.toggle('vgc',on);if(ui){ui.hidden=!on;closeMenu()}last={};restored=false}
 if(on&&slug()){frameMode();const saved=+ls.get('vgc-bet');if(!restored&&curBet()>0){restored=true;if(BETS.includes(saved)&&saved!==curBet())setBet(saved)}}
 if(on){const r=ready();if(P.classList.contains('vgcLoad')===r){P.classList.toggle('vgcLoad',!r);if(r)last={}}}else P.classList.remove('vgcLoad');
 sync();
}
F.addEventListener('load',()=>{last={};restored=false;setTimeout(check,50)});
new MutationObserver(check).observe(P,{attributes:true,attributeFilter:['open','aria-label']});
setInterval(check,250);
})();
