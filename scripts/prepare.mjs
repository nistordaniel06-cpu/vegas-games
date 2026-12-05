import {cpSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import {editions} from './editions.mjs';
const read=p=>readFileSync(p,'utf8');
function change(path,fn){writeFileSync(path,fn(read(path)))}
const title=slug=>slug.split('-').map(s=>s[0].toUpperCase()+s.slice(1)).join(' ');
export function prepare(root,slugs) {
 for(const [slug,base,feature,description,pattern,factor] of editions){
  const dir=root+'/'+slug;
  cpSync(root+'/'+base,dir,{recursive:true});
  cpSync(root+'/tiles/'+base+'.webp',root+'/tiles/'+slug+'.webp');
  change(dir+'/src/game/wallet.ts',s=>s.replaceAll("'"+base+"'","'"+slug+"'"));
  const headline=feature ? title(slug) : 'Sizzling Hot';
  change(dir+'/index.html',s=>s.replace(/<title>.*?<\/title>/,'<title>'+headline+' · CrX Casino</title>').replace(/(<(?:div|header)[^>]*(?:class="(?:loader-title|intro-title)"|id="logo")[^>]*>)[\s\S]*?(<\/(?:div|header)>)/g,(_,open,close)=>open+headline+close)
  );
  if (!feature) continue;
  change(dir+'/index.html',s=>s.replace(/(<div class="intro-badges">)/,'<p class="edition-rule"><b>'+feature+' ×'+factor+'</b> · Câștigul rundei se multiplică atunci când '+(pattern===2?description+' formează o diagonală.':'simbolurile din '+description+' coincid.')+'</p>$1'));
  change(dir+'/src/engine/round.ts',s=>{
    if(!s.includes('export function playRound('))throw Error('Missing engine '+slug);
    const line=['first[0]===last[0]','first[0]===last[2]','first[0]===grid[1][1] && first[0]===grid[2][2]','first[2]===last[2]','first[1]===last[1]','first[2]===last[0]'][pattern];
    return s.replace('export function playRound(','function baseRound(')+'\nexport function playRound(...args: Parameters<typeof baseRound>) {\n  const round=baseRound(...args);\n  const grid='+ (base==='bumper-crop'?'round.falls[0].grid':'round.baseSpin.grid')+';\n  const first=grid[0], last=grid[grid.length-1];\n  const cgBoost=round.totalWin>0 && '+line+' ? '+factor+' : 1;\n  return {...round,cgBoost,totalWin:round.totalWin*cgBoost};\n}\n';
  });
  change(dir+'/src/game/main.ts',s=>s.replace('const win = round.totalWin * bet;', 'document.body.dataset.boost = round.cgBoost > 1 ? "Bonus '+feature+' ×" + round.cgBoost : "";\n    const win = round.totalWin * bet;'));
 }
 for(const slug of slugs){
  const dir=root+'/'+slug;
  change(dir+'/index.html',s=>s.replace(/APEXSLOTS PRESENTS/gi,'<img class="crx-logo" src="/brand/logo.webp" alt="CrX Casino" width="360" height="179">').replace('</head>','<link rel="icon" href="/brand/icon.webp"></head>'));
  cgPlayer(dir);
  change(dir+'/src/game/hud.ts',s=>s.replaceAll('BALANCE</span>','SOLD</span>').replaceAll('>WIN</span>','>CÂȘTIG</span>').replaceAll('TOTAL BET','MIZĂ').replaceAll('Lower bet','Scade miza').replaceAll('Raise bet','Mărește miza'));
  change(dir+'/src/game/wallet.ts',s=>s.replace('if (!data) throw new WalletError', "if (res.status >= 500 && attempt < 2) { await new Promise(resolve=>setTimeout(resolve,450)); continue; }\n    if (!data) throw new WalletError"));
  cpSync('scripts/double.ts',dir+'/src/game/double.ts');
  change(dir+'/src/game/main.ts',s=>{
    const start="import {offerDouble} from './double';\nlet doubleRoundId='';\n";
    const hook = s.includes('hud.setBalance(await settle());')?'hud.setBalance(await settle());':'hud.setBalance(settledBalance);';
    if(!s.includes(hook))throw Error('Missing win handoff '+slug);
    return start+s.replace('board.prime();','const openingBalance = hud.balance; hud.setBalance(Math.round((openingBalance - bet) * 100) / 100); board.prime();')
      .replace('await board.abort();','hud.setBalance(openingBalance); await board.abort(); try { hud.setBalance((await fetchSession()).balanceCents / 100); } catch {}')
      .replace('The spin failed. Nothing was charged.','Rotirea a eșuat. Verifică soldul în profil.')
      .replace('const paid = dealt.balanceCents', 'doubleRoundId=dealt.roundId; const paid = dealt.balanceCents')
      .replace('round = dealt.round;', 'doubleRoundId=dealt.roundId; round = dealt.round;')
      .replace(hook,hook+'\n    if(win>0) await offerDouble(hud,win,doubleRoundId,REAL,'+JSON.stringify(slug)+');');
  });
  const path=dir+'/src/game/style.css';
  writeFileSync(path,read(path)+'\n'+read('scripts/mobile.css')+'\n#hud-bar #bet-down,#hud-bar #bet-up{color:#18120b;background:#f5d79d;border:1px solid #fff0ca;font-weight:800;font-size:22px}#hud-bar #m-bet{color:#fff;font-weight:800}.edition-rule{max-width:50ch;margin:.6rem auto;color:#ffe4ad;text-align:center}.loader-presents{letter-spacing:.18em}body[data-boost]:not([data-boost=""]):after{content:attr(data-boost);position:fixed;top:5%;left:50%;transform:translateX(-50%);background:#352709;color:#ffe29b;border-radius:20px;padding:.4em 1em;font-weight:800;pointer-events:none;z-index:8}');
 }
}


// CrX Casino player: Romanian money and messages, one stake control in the club,
// a retried spin keeps its ticket, and reels stop without the bounce.
const need=(s,a,file)=>{if(!s.includes(a))throw Error('Missing anchor in '+file+': '+a.slice(0,60));return s};
const roMoneyFn="const roMoney=(v:number)=>{const s=(Math.round(v*100)/100).toFixed(2).replace('.',',');return s.replace(/^(-?\\d+)(?=,)/,m=>m.replace(/\\B(?=(\\d{3})+(?!\\d))/g,'.'))};\n";
const toFixed=s=>s.replace(/((?:\([^()]*\))|(?:[A-Za-z_$][\w$.]*))\.toFixed\(2\)/g,'roMoney($1)');
function cgPlayer(dir){
 const embed="<script>if(window.parent!==window){document.documentElement.classList.add('embedded');addEventListener('DOMContentLoaded',()=>{const t=setInterval(()=>{const i=document.getElementById('intro');if(!i){clearInterval(t);return}if(!document.getElementById('loader'))i.click()},120)})}</script>";
 change(dir+'/index.html',s=>need(s,'<html lang="en">','index.html').replace('<html lang="en">','<html lang="ro">').replace('</head>',embed+'</head>')
  .replace(/CLICK TO CONTINUE/g,'ATINGE PENTRU A CONTINUA').replace(/>VOLATILITY /g,'>VOLATILITATE ').replace(/>MAX WIN /g,'>CÂȘTIG MAXIM ')
  .replace('aria-label="Loading"','aria-label="Se încarcă"').replace('aria-label="Game features"','aria-label="Prezentarea jocului"'));
 change(dir+'/src/game/hud.ts',s=>{
  for(const a of ['if (this.busy) return;','this.betUp.disabled = this.busy','this.betDown.disabled = this.busy'])need(s,a,'hud.ts');
  s=toFixed(s).replace('if (this.busy) return;','if (this.busy || (globalThis as any).cgPending) return;')
   .replace('this.betUp.disabled = this.busy','this.betUp.disabled = this.busy || !!(globalThis as any).cgPending')
   .replace('this.betDown.disabled = this.busy','this.betDown.disabled = this.busy || !!(globalThis as any).cgPending')
   .replaceAll('aria-label="Game info"','aria-label="Regulile jocului"').replaceAll('aria-label="Toggle sound"','aria-label="Pornește sau oprește sunetul"')
   .replaceAll('>BIG WIN<','>CÂȘTIG MARE<').replaceAll('>0.00<','>0,00<').replaceAll('">-</button>','">−</button>');
  return roMoneyFn+s;
 });
 change(dir+'/src/game/main.ts',s=>{
  for(const a of ['const bet = hud.bet;','if (hud.balance < bet)'])need(s,a,'main.ts');
  s=s.replace('const bet = hud.bet;','const bet = cgPendingBet() ?? hud.bet;')
   .replace('if (hud.balance < bet)','if (hud.balance < bet && cgPendingBet() === null)')
   .replace('const win = round.totalWin * bet;','const win = round.totalWin * bet;\n    if (win <= 0) cgSound.lose();')
   .replace(/`WIN \$\{win\.toFixed\(2\)\} after \$\{round\.cascades\} avalanche\$\{round\.cascades > 1 \? 's' : ''\}`/,"`Câștig ${roMoney(win)} cr. după ${round.cascades} ${round.cascades > 1 ? 'cascade' : 'cascadă'}`")
   .replace(/`WIN \$\{win\.toFixed\(2\)\}`/g,'`Câștig ${roMoney(win)} cr.`');
  const words=[["'The casino did not answer. Reload to try again.'","'Serverul nu a răspuns. Redeschide jocul.'"],["'Balance exhausted.'","'Credite insuficiente pentru această miză.'"],["'Balance exhausted, refresh to reset the demo.'","'Sold demo epuizat. Reîncarcă pagina pentru un sold nou.'"],["'Your unfinished free games play out first.'","'Mai întâi se termină rotirile gratuite începute.'"],["'Your unfinished barn ladder plays out first.'","'Mai întâi se termină bonusul început.'"],["'Something went wrong. Reload to re-sync.'","'A apărut o eroare. Redeschide jocul pentru sincronizare.'"]];
  for(const [a,b] of words)s=s.replaceAll(a,b);
  return "import { pendingBetCents } from './wallet';\nimport { cgSound } from './double';\nconst cgPendingBet = (): number | null => { const c = pendingBetCents(); return c === null ? null : c / 100; };\n"+roMoneyFn+toFixed(s);
 });
 change(dir+'/src/game/wallet.ts',s=>{
  const head='export async function serverSpin(spec: PlaySpec, betCents: number): Promise<ServerRound> {';
  const body="const body = JSON.stringify({ game: GAME, key: crypto.randomUUID(), betCents, play: spec });";
  need(s,head,'wallet.ts');need(s,body,'wallet.ts');
  s=s.replace(head,'async function serverSpinOnce(spec: PlaySpec, betCents: number): Promise<ServerRound> {')
   .replace(body,'cgTicket ??= { body: JSON.stringify({ game: GAME, key: crypto.randomUUID(), betCents, play: spec }), betCents };\n  const body = cgTicket.body;');
  const words=[["'The casino did not answer. Try again in a moment.'","'Serverul nu a răspuns. Încearcă din nou.'"],["'The casino sent a broken answer. Your balance is safe.'","'Răspuns invalid de la server. Soldul tău este în siguranță.'"],["'The spin was refused.'","'Rotirea a fost refuzată.'"]];
  for(const [a,b] of words)s=s.replaceAll(a,b);
  return s+`
// One ticket per spin. If no answer arrives the ticket is kept and the next
// Spin resends it, so the server returns the recorded round instead of
// charging again. Until then the stake is locked.
let cgTicket: { body: string; betCents: number } | null = null;
export function pendingBetCents(): number | null { return cgTicket ? cgTicket.betCents : null; }
const cgLock = (): void => { (globalThis as any).cgPending = !!cgTicket; };
export async function serverSpin(spec: PlaySpec, betCents: number): Promise<ServerRound> {
  try {
    const answer = await serverSpinOnce(spec, cgTicket ? cgTicket.betCents : betCents);
    cgTicket = null; cgLock(); cgJackpot(answer);
    return answer;
  } catch (err) {
    const lost = err instanceof WalletError && /^Connection lost/.test(err.message);
    if (!lost) { cgTicket = null; cgLock(); throw err; }
    cgLock();
    throw new WalletError('Conexiune întreruptă. Apasă Spin ca să reiei aceeași rotire, fără o nouă debitare.');
  }
}
function cgJackpot(answer: unknown): void { if ((answer as { jackpot?: boolean }).jackpot) window.parent.postMessage({ type: 'club:jackpot' }, location.origin); }
`;
 });
 change(dir+'/src/game/audio.ts',s=>need(s,"if (this.ctx.state === 'suspended') void this.ctx.resume();",'audio.ts').replace(/^const STORE_KEY = '[^']*';/m,"const STORE_KEY = 'cg-sound';")
  .replace("if (this.ctx.state === 'suspended') void this.ctx.resume();","if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});")
  // Leaving the app freezes WebAudio on phones: close it when hidden, start a fresh one on the next touch.
  +"\n{const s=sound as any;const wake=()=>{const c=s.ctx;if(c&&c.state!=='running')c.resume().catch(()=>{})};for(const e of ['pointerdown','touchend','keydown'])addEventListener(e,wake,true);document.addEventListener('visibilitychange',()=>{if(document.hidden&&s.ctx){try{s.countStop?.()}catch{}s.ctx.close().catch(()=>{});s.ctx=null;s.master=null}});}\n");
 // CrX stake ladder: 1 to 200 credits.
 change(dir+'/src/game/hud.ts',s=>need(s,'const BETS = REAL ? ALL_BETS.filter((b) => b <= 5) : ALL_BETS;','hud.ts').replace('const BETS = REAL ? ALL_BETS.filter((b) => b <= 5) : ALL_BETS;','const BETS = [1, 2, 3, 5, 10, 15, 20, 25, 30, 40, 50, 75, 100, 150, 200]; void ALL_BETS;'));

 change(dir+'/src/game/board.ts',s=>need(s,'private tick(dt: number): void {','board.ts').replace('private tick(dt: number): void {',"private tick(dt: number): void {\n    cgSound.setRolling(this.reels.some((r) => r.state !== 'idle' && r.state !== 'settling'));")+"\nimport { cgSound } from './double';\n");
 change(dir+'/src/game/board.ts',s=>{
  for(const a of ['Math.sin(t * Math.PI) * 16','reel.offset += reel.speed * dt;'])need(s,a,'board.ts');
  return s.replace('Math.sin(t * Math.PI) * 16','0').replace('reel.offset += reel.speed * dt;',
   "if (reel.state === 'stopping') {\n        // constant deceleration into the stop: the symbols slide down and settle, the frame never jumps\n        const left = reel.shiftsLeft * STEP - reel.offset;\n        reel.speed = Math.max(0.6, Math.min(reel.speed, ROLL_SPEED * Math.sqrt(Math.max(0, left) / ((ROWS + 1) * STEP))));\n      }\n      reel.offset += reel.speed * dt;");
 })
 // Reel speed > / >> / >>> from the club's player bar.
 change(dir+'/src/game/board.ts',s=>{
  for(const a of ['const ROLL_SPEED = 2.8;','const BASE_ROLL = 420;','const STOP_GAP = 200;'])need(s,a,'board.ts');
  return "const cgSpeed = (): number => { try { const v = Number(localStorage.getItem('cg-speed')); return v >= 1 && v <= 3 ? v : 1; } catch { return 1; } };\n"+
   s.replace('const ROLL_SPEED = 2.8;','const ROLL_SPEED_0 = 2.8;').replace('const BASE_ROLL = 420;','const BASE_ROLL_0 = 420;').replace('const STOP_GAP = 200;','const STOP_GAP_0 = 200;')
    .replace(/\bROLL_SPEED\b/g,'(ROLL_SPEED_0 * cgSpeed())').replace(/\bBASE_ROLL\b/g,'(BASE_ROLL_0 / cgSpeed())').replace(/\bSTOP_GAP\b/g,'(STOP_GAP_0 / cgSpeed())')
    // >> and >>>: the reels also start together and reach full speed sooner.
    .replace('reel.speed + dt * 0.02','reel.speed + dt * 0.02 * cgSpeed() * cgSpeed()').replace('reel.startAt = now + x * 90;','reel.startAt = now + x * (90 / cgSpeed());').replace('reel.startAt = now + x * (fast ? 30 : 90);','reel.startAt = now + x * ((fast ? 30 : 90) / cgSpeed());');
 });;
}
