// Site fixes applied to the built files, after scripts/update.mjs. Each change must match exactly once.
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
const patch=(f,list)=>{let s=readFileSync(f,'utf8');for(const [a,b] of list){if(s.includes(b))continue;const n=s.split(a).length-1;if(n!==1)throw Error('vg-site: '+f+' match '+n+' for '+a.slice(0,60));s=s.replace(a,()=>b)}writeFileSync(f,s)};
// Jackpot: once the prize is shown, keep its markup (title, amount, note) instead of flattening it to plain text.
patch('public/jackpot.js',[['i.textContent=d?i.textContent:r.length?"Continuă: alege o carte.":"Alege o carte."','d||(i.textContent=r.length?"Continuă: alege o carte.":"Alege o carte.")']]);
// Vegas Crown mobile layout: the scene fills the screen width, Spin sits under the bet strip, panels fit the visible area.
const sha=s=>createHash('sha1').update(s).digest('hex');
const vc=JSON.parse(readFileSync(new URL('./vc-update.json',import.meta.url),'utf8'));
for(const [f,list] of Object.entries(vc.pairs)){
 const p='public/play/vegas-crown/'+f;let s=readFileSync(p,'utf8');
 if(sha(s)===({'crown.js':'0662046f31f9b889354a841a50b100a59c6b1208','crown.css':'66dbc7df558c80518b3c25ae441e4fbc1e8b4a72'})[f])continue;
 if(sha(s)!==vc.sha[f]){for(const [a,b] of list){const n=s.split(a).length-1;if(n!==1)throw Error('vg-site: '+p+' match '+n+' for '+a.slice(0,60));s=s.replace(a,()=>b)}}
 if(sha(s)!==vc.sha[f])throw Error('vg-site: '+p+' differs from the tested version');
 writeFileSync(p,s);
}
// Vegas Games redesign files must be exactly the tested versions (escape style aside; the branding step has already run).
{const bs=String.fromCharCode(92,92),dec=(m,h)=>String.fromCharCode(parseInt(h,16)),norm=s=>s.replace(new RegExp(bs+'u([0-9A-Fa-f]{4})','g'),dec).replace(new RegExp(bs+'x([0-9A-Fa-f]{2})','g'),dec);const want={"public/vg3.js":"ecec060610f8ef9233588b601c532a49f02536f5","public/vg3.css":"377a204cb3abf639af5e17272aa3ec8b593dc6b8","public/vg-game.js":"cc8629936f917b3017b39c0e9302a20c6e8c1f61","public/vg-game.css":"25704e9e47c59695daca5a7f2d366cfa62db0ead","public/brand/vg-wordmark.svg":"5c92416c162d944c2e464024a4243f6244a83fc2","public/brand/vg-favicon.svg":"7386d270ed781c5a7a4387b8c6ec14d6aef718d5","public/brand/vg-medal.svg":"cc7003827bab863e2229d43067196ddd5be81cfe"};for(const [f,h] of Object.entries(want)){const got=sha(norm(readFileSync(f,'utf8')));if(got!==h)throw Error('vg-site: '+f+' differs from the tested version ('+got+')')}}
// Vegas Games redesign: brand, lobby, catalog, jackpot page and game layer (public/vg3.*, public/vg-game.*).
patch('public/index.html',[
 ['<link rel="icon" type="image/webp" href="/brand/icon.webp">','<link rel="icon" type="image/svg+xml" href="/brand/vg-favicon.svg"><link rel="alternate icon" type="image/webp" href="/brand/icon.webp">'],
 ['</head>','<link rel="stylesheet" href="/vg3.css"><script type="module" src="/vg3.js"></script></head>']]);
// HTML reel player: announce the paying lines of each base round, so the game layer can show them one by one.
{
 const f='public/night-assets/player.js';let s=readFileSync(f,'utf8');
 if(!s.includes('"vg:lines"')){
  const RX=/(\w+)\((\w+)\.base\.grid,\2\.base\.hits\);let (\w+)=\2\.base\.pay;(\w+)\("win"\)\.textContent=(\w+)\(Math\.round\(\3\*(\w+)\)\)/g;
  const m=[...s.matchAll(RX)];if(m.length!==1)throw Error('vg-site: player hook matches '+m.length);
  const [all,paint,round,,,,bet]=m[0];const head=paint+'('+round+'.base.grid,'+round+'.base.hits);';
  s=s.replace(all,()=>head+'dispatchEvent(new CustomEvent("vg:lines",{detail:{lines:'+round+'.base.lines||[],bet:'+bet+'}}));'+all.slice(head.length));
  writeFileSync(f,s);
 }
}
// Vegas Crown layout for every game (public/vgc.*): the tested files, loaded on the site page.
{const want={"vgc.js":"2ce129e554cfbdf19716fb5514ffe1279fc4aba4","vgc.css":"d0168b9b299f912db25c39600cb6661dbaa707cd","vgc-game.css":"eab870179efdf7515ec9e97458646e4d5e2a0cb4","vgc-game.js":"20ae8fbbe307adb879b6c34c1eab83071b3a4339"};for(const [f,h] of Object.entries(want)){const got=sha(readFileSync('public/'+f,'utf8'));if(got!==h)throw Error('vg-site: public/'+f+' differs from the tested version ('+got+')')}}
patch('public/index.html',[['<link rel="stylesheet" href="/vg3.css">','<link rel="stylesheet" href="/vgc.css"><script src="/vgc.js" defer></script><link rel="stylesheet" href="/vg3.css">']]);
// Vegas Crown: the speed button has three steps (normal, rapid, foarte rapid), as in every other game.
{
 const p='public/play/vegas-crown/crown.js';let s=readFileSync(p,'utf8');
 const pairs=[
  ["fast:store.get('vc-fast',false),","spd:Math.min(2,Math.max(0,Number(store.get('vc-spd',store.get('vc-fast',false)?1:0))||0)),get fast(){return this.spd>0},"],
  ["const speed=()=>G.turbo||S.fast||G.auto?.fast?2:1;","const speed=()=>S.spd===2?3:G.turbo||S.fast||G.auto?.fast?2:1;"],
  ["r.vmax=(S.fast||G.turbo?30:22)","r.vmax=(S.spd===2?38:S.fast||G.turbo?30:22)"],
  ["return wait(S.fast||G.turbo||G.auto?.fast?450:850);","return wait(S.spd===2?260:S.fast||G.turbo||G.auto?.fast?450:850);"],
  ["{first:S.fast||G.turbo||G.auto?.fast?260:620,gap:S.fast||G.turbo||G.auto?.fast?90:170}","{first:S.spd===2?120:S.fast||G.turbo||G.auto?.fast?260:620,gap:S.spd===2?45:S.fast||G.turbo||G.auto?.fast?90:170}"],
  [")/(fast?2:1);",")/(S.spd===2?3:fast?2:1);"],
  ["const per=fast?650:1100;","const per=S.spd===2?500:fast?650:1100;"],
  ["function settingsHTML(){return sw('sound',S.sound,'Sunet')+sw('fast',S.fast,'Rotire rapidă')}","function settingsHTML(){return sw('sound',S.sound,'Sunet')+'<div class=\"vc-row\"><span>Viteza rotirii</span><div class=\"vc-seg3\" role=\"group\" aria-label=\"Viteza rotirii\">'+['Normală','Rapidă','Foarte rapidă'].map((l,i)=>'<button type=\"button\" data-spd=\"'+i+'\" aria-pressed=\"'+(S.spd===i)+'\">'+l+'</button>').join('')+'</div></div>'}"],
  ["const s=t.closest('[data-set]');if(s){","const sp=t.closest('[data-spd]');if(sp){setSpd(+sp.dataset.spd);return}const s=t.closest('[data-set]');if(s){"],
  ["$('#vc-fastbtn').onclick=()=>{S.fast=!S.fast;store.set('vc-fast',S.fast);syncToggles()};","const SPD=['Viteză normală','Viteză rapidă','Viteză foarte rapidă'];function setSpd(v){S.spd=v;store.set('vc-spd',v);syncToggles();toast(SPD[v],1200)}$('#vc-fastbtn').onclick=()=>setSpd((S.spd+1)%3);"],
  ["$('#vc-fastbtn').setAttribute('aria-pressed',S.fast);","const fb=$('#vc-fastbtn');fb.setAttribute('aria-pressed',S.fast);fb.dataset.stage=S.spd;fb.querySelector('span').textContent=['▸▸','▸▸▸','▸▸▸▸'][S.spd];fb.setAttribute('aria-label',SPD[S.spd]);body.querySelectorAll('[data-spd]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.spd===S.spd)));"]
 ];
 if(!s.includes("'vc-spd'"))for(const [a,b] of pairs){const n=s.split(a).length-1;if(n!==1)throw Error('vg-site: '+p+' match '+n+' for '+a.slice(0,60));s=s.replace(a,()=>b)}
 if(sha(s)!=='0662046f31f9b889354a841a50b100a59c6b1208')throw Error('vg-site: '+p+' differs from the tested version ('+sha(s)+')');
 writeFileSync(p,s);
 const c='public/play/vegas-crown/crown.css';let t=readFileSync(c,'utf8');
 const add='\n#vc-speed #vc-fastbtn{min-width:calc(var(--w)*.17)}#vc-speed #vc-fastbtn[data-stage="2"]{background:linear-gradient(#ffd34a,#c47a00);color:#1a0800}.vc-seg3{display:flex;flex:none;border:1.5px solid #888;border-radius:6px;overflow:hidden}.vc-seg3 button{height:calc(34px*var(--k));padding:0 calc(9px*var(--k));font:700 calc(12px*var(--k))/1 Arial,sans-serif;color:#fff;background:#0a0a0a}.vc-seg3 button+button{border-left:1.5px solid #888}.vc-seg3 button[aria-pressed=true]{background:linear-gradient(#3fbf2a,#0d6a10)}\n';
 if(!t.includes('.vc-seg3')){t+=add;writeFileSync(c,t)}
 console.log('Vegas Crown speed in three steps.');
}
// Vegas Crown bets (0,10 to 100 cr.) in every game: server, HTML reel player and Originals.
{
 const CB='[10,20,30,40,50,60,80,90,100,120,140,160,180,200,250,300,350,400,450,500,600,700,800,900,1000,1200,1400,1600,1800,2000,2500,3000,3500,4000,5000,6000,7000,8000,9000,10000]',OB='[1,2,3,5,10,15,20,25,30,40,50,75,100,150,200]';
 patch('api/club.js',[['(e.game==="vegas-crown"?VGCB:Ze).includes(s)','(VGCB.includes(s)||Ze.includes(s))']]);
 {const f='public/night-assets/player.js';let s=readFileSync(f,'utf8');if(!s.includes('='+CB+',')){const m=[...s.matchAll(new RegExp('(\\w+)='+OB.replace(/[[\]]/g,'\\$&')+'\\.map\\(e=>e\\*100\\)','g'))];if(m.length!==1)throw Error('vg-site: player bet list matches '+m.length);s=s.replace(m[0][0],()=>m[0][1]+'='+CB);writeFileSync(f,s)}}
 let n=0;
 for(const d of readdirSync('public/play')){let dir;try{dir=readdirSync('public/play/'+d+'/assets')}catch{continue}
  for(const f of dir){if(!/^index-.*\.js$/.test(f))continue;const p='public/play/'+d+'/assets/'+f;let s=readFileSync(p,'utf8');
   if(s.includes(CB+'.map(i=>i/100)')){n++;continue}
   const m=[...s.matchAll(new RegExp('(\\w+)='+OB.replace(/[[\]]/g,'\\$&')+'(?=[;,])','g'))];if(!m.length)continue;
   if(m.length!==1)throw Error('vg-site: '+p+' bet list matches '+m.length);
   s=s.replace(m[0][0],()=>m[0][1]+'='+CB+'.map(i=>i/100)');writeFileSync(p,s);n++}}
 if(n!==12)throw Error('vg-site: Originals bet lists patched in '+n+' games instead of 12');
 console.log('Vegas Crown bets in all games ('+n+' Originals).');
}
// Demo as in Vegas Crown: 50 000 cr. to start with, and the Originals announce each presented win so the layout can draw its lines.
{
 const f='public/night-assets/player.js';let s=readFileSync(f,'utf8');
 if(!/\?await \w+\(\):5e6\)/.test(s)){const m=[...s.matchAll(/(\w+)\((\w+)\?await (\w+)\(\):1e6\)/g)];if(m.length!==1)throw Error('vg-site: player demo balance matches '+m.length);s=s.replace(m[0][0],()=>m[0][0].replace(':1e6)',':5e6)'));writeFileSync(f,s)}
 let n=0,h=0;
 for(const d of readdirSync('public/play')){let dir;try{dir=readdirSync('public/play/'+d+'/assets')}catch{continue}
  for(const f of dir){if(!/^index-.*\.js$/.test(f))continue;const p='public/play/'+d+'/assets/'+f;let s=readFileSync(p,'utf8');
   if(!s.includes('let e=5e4,s=""')){if(s.split('let e=1e3,s=""').length!==2)continue;s=s.replace('let e=1e3,s=""',()=>'let e=5e4,s=""')}
   n++;
   if(!s.includes('"vg:round"')){const ms=[...s.matchAll(/(\w+)\.presentWins\((\w+(?:\.\w+)*)\)/g)].reverse();
    for(const m of ms){const back=s.slice(Math.max(0,m.index-220),m.index);const b=[...back.matchAll(/totalWin\*(\w+)/g)].pop();if(!b)throw Error('vg-site: '+p+' no bet before presentWins');
     s=s.slice(0,m.index)+'(dispatchEvent(new CustomEvent("vg:round",{detail:{spin:'+m[2]+',bet:'+b[1]+'}})),'+m[0]+')'+s.slice(m.index+m[0].length)}
    if(ms.length)h++}else h++;
   writeFileSync(p,s)}}
 if(n!==12||h!==11)throw Error('vg-site: Originals demo patched in '+n+'/'+h+' games instead of 12/11');
 console.log('Demo balance and win lines in '+n+' Originals.');
}
console.log('Vegas Games site fixes applied.');
