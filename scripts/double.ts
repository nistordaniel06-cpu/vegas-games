// CrX Casino sound: synthesized in WebAudio (no audio files). One mute switch,
// shared with the games' own sound button through localStorage 'cg-sound'.
const SOUND_KEY='cg-sound';
class CgSound{
  private ctx:AudioContext|null=null;
  private master:GainNode|null=null;
  private rollTimer=0;
  private rolling=false;
  get muted():boolean{try{return localStorage.getItem(SOUND_KEY)==='off'}catch{return false}}
  toggle():boolean{const m=!this.muted;try{localStorage.setItem(SOUND_KEY,m?'off':'on')}catch{}if(m)this.setRolling(false);return m}
  constructor(){
    // Phones freeze WebAudio when the app goes to the background: close it then
    // and let the next touch start a fresh one, so the sound always comes back.
    const wake=()=>{if(this.ctx&&this.ctx.state!=='running')this.ctx.resume().catch(()=>{})};
    for(const e of ['pointerdown','touchend','keydown'])addEventListener(e,wake,true);
    document.addEventListener('visibilitychange',()=>{if(document.hidden&&this.ctx){this.setRolling(false);this.ctx.close().catch(()=>{});this.ctx=null;this.master=null}});
  }
  private ensure():AudioContext|null{
    if(this.muted)return null;
    if(!this.ctx){
      const C=window.AudioContext||(window as any).webkitAudioContext;
      if(!C)return null;
      this.ctx=new C();this.master=this.ctx.createGain();this.master.gain.value=0.35;this.master.connect(this.ctx.destination);
    }
    if(this.ctx.state!=='running')this.ctx.resume().catch(()=>{});
    return this.ctx;
  }
  private tone(type:OscillatorType,freq:number,dur:number,vol:number,when=0,glide?:number):void{
    const ctx=this.ensure();if(!ctx||!this.master)return;
    const t=ctx.currentTime+when,o=ctx.createOscillator(),g=ctx.createGain();
    o.type=type;o.frequency.setValueAtTime(freq,t);if(glide)o.frequency.exponentialRampToValueAtTime(glide,t+dur);
    g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(0.001,t+dur);
    o.connect(g);g.connect(this.master);o.start(t);o.stop(t+dur+0.03);
  }
  private noise(dur:number,vol:number,freq:number,when=0):void{
    const ctx=this.ensure();if(!ctx||!this.master)return;
    const t=ctx.currentTime+when,len=Math.ceil(ctx.sampleRate*dur),buf=ctx.createBuffer(1,len,ctx.sampleRate),d=buf.getChannelData(0);
    for(let i=0;i<len;i++)d[i]=Math.random()*2-1;
    const src=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();
    src.buffer=buf;f.type='bandpass';f.frequency.value=freq;g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(0.001,t+dur);
    src.connect(f);f.connect(g);g.connect(this.master);src.start(t);
  }
  /** The reels' rattle, looping while any reel is moving. */
  setRolling(on:boolean):void{
    if(on===this.rolling)return;
    this.rolling=on;clearInterval(this.rollTimer);
    if(!on||this.muted)return;
    this.noise(0.25,0.09,1400);
    let k=0;
    this.rollTimer=window.setInterval(()=>{this.tone('triangle',k%2?300:250,0.035,0.05);this.noise(0.03,0.04,2600);k++},78);
  }
  reelStop(i:number):void{this.tone('sine',140+i*16,0.1,0.22);this.noise(0.05,0.12,900)}
  win(big=false):void{
    const seq=big?[523,659,784,1046,1318,1568]:[659,784,1046];
    seq.forEach((f,i)=>{this.tone('square',f,0.14,0.06,i*0.09);this.tone('triangle',f*2,0.14,0.04,i*0.09)});
  }
  lose():void{this.tone('triangle',330,0.16,0.07);this.tone('triangle',247,0.28,0.06,0.12)}
  coin():void{this.tone('square',1500+Math.random()*400,0.07,0.05);this.tone('triangle',2600,0.05,0.03,0.03)}
  click():void{this.tone('square',900,0.04,0.05)}
  flip():void{this.noise(0.14,0.14,3200);this.tone('triangle',600,0.08,0.05,0.04,1150)}
  doubleWin():void{[660,880,1320].forEach((f,i)=>this.tone('square',f,0.12,0.07,i*0.08));this.tone('triangle',1760,0.32,0.06,0.26)}
  doubleLose():void{this.tone('sawtooth',220,0.38,0.05,0,110);this.tone('triangle',165,0.45,0.06,0.1,80)}
  collect():void{for(let i=0;i<8;i++){this.tone('square',1300+((i*137)%500),0.08,0.05,i*0.055);this.noise(0.03,0.03,4000,i*0.055)}}
}
export const cgSound=new CgSound();
type Choice = 'red' | 'black' | 'collect';
type Meter = {balance:number; setBalance(v:number):void; setWin(v:number):void; message(v:string):void};
// Red / black gamble on a confirmed win. In real play every choice is dealt and
// recorded by the server (/api/game/double); the card only shows its answer.
export async function offerDouble(hud:Meter, win:number, roundId:string, real:boolean, game:string) {
  let amount=Math.round(win*100);
  if(amount<=0 || (real && !roundId)) return;
  let step=0;
  const dialog=document.createElement('dialog');
  dialog.className='cg-double';
  dialog.setAttribute('aria-label','Dublaj roșu sau negru');
  dialog.innerHTML=`
    <header><small>CRX CASINO</small><h2>Roșu / Negru</h2><span class="round-step"></span></header>
    <div class="stakes"><div><small>Câștig actual</small><b class="amount"></b></div><div><small>La dublare</small><b class="potential"></b></div></div>
    <div class="felt"><div class="playing-card" aria-hidden="true"><div class="turner">
      <div class="back"><b>CrX</b></div><div class="face"><span class="corner"></span><b class="pip"></b><span class="corner lower"></span></div>
    </div></div></div>
    <p class="status" role="status">Alege culoarea cărții.</p>
    <p class="balance" aria-live="polite"></p>
    <div class="colors"><button type="button" data-choice="red"><i>♥</i> Roșu</button><button type="button" data-choice="black"><i>♠</i> Negru</button></div>
    <button type="button" class="collect" data-choice="collect">Încasează</button>
    <p class="detail"></p>`;
  const card=dialog.querySelector<HTMLElement>('.playing-card')!;
  const delay=(ms:number)=>new Promise(resolve=>setTimeout(resolve,matchMedia('(prefers-reduced-motion: reduce)').matches?0:ms));
  const group=(s:string)=>s.replace(/^(\d+)(?=,)/,m=>m.replace(/\B(?=(\d{3})+(?!\d))/g,'.'));
  const fmt=(v:number)=>group((v/100).toFixed(2).replace('.',','))+' cr.';
  function reveal(color:string){
    const bytes=crypto.getRandomValues(new Uint8Array(2));
    const suit=(color==='red'?['♥','♦']:['♠','♣'])[bytes[0]%2];
    const rank=['A','2','3','4','5','6','7','8','9','10','J','Q','K'][bytes[1]%13];
    card.querySelectorAll('.corner').forEach(el=>el.textContent=rank+'\n'+suit);
    card.querySelector('.pip')!.textContent=suit;
    card.dataset.color=color;
    card.classList.add('revealed');
    return rank+' '+suit;
  }
  const buttons=[...dialog.querySelectorAll<HTMLButtonElement>('button')];
  document.body.append(dialog);dialog.showModal();
  dialog.oncancel=e=>e.preventDefault();
  const message=dialog.querySelector('.status')!;
  const balanceLine=dialog.querySelector('.balance')!;
  const showBalance=(cents:number)=>{balanceLine.textContent='Sold: '+fmt(cents)};
  showBalance(Math.round(hud.balance*100));
  const refresh=()=>{
    dialog.querySelector('.amount')!.textContent=fmt(amount);
    dialog.querySelector('.potential')!.textContent=amount && step<3?fmt(amount*2):'—';
    dialog.querySelector('.round-step')!.textContent='Cartea '+Math.min(step+1,3)+' din 3';
    dialog.querySelector('.detail')!.textContent=amount?'O alegere greșită pierde câștigul de '+fmt(amount):'';
  };
  refresh();
  (dialog.querySelector('[data-choice=collect]') as HTMLButtonElement).focus();
  await new Promise<void>(resolve=>{
    let locked=false,finished=false,pending:Choice|null=null;
    dialog.onclick=async e=>{
      const button=(e.target as Element).closest<HTMLButtonElement>('button');
      if(!button||locked)return;
      if(finished){resolve();return}
      const choice=button.dataset.choice as Choice;
      if(pending && pending!==choice)return;
      pending=choice;locked=true;buttons.forEach(b=>b.disabled=true);cgSound.click();
      message.textContent=choice==='collect'?'Se încasează…':'Se întoarce cartea…';
      try{
        if(choice!=='collect' && card.classList.contains('revealed')){
          card.classList.remove('revealed');await delay(420);
        }
        let color:string|null=null, balanceCents=Math.round(hud.balance*100);
        if(real){
          let response:Response;
          try{response=await fetch('/api/game/double',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({roundId,game,step,choice})})}
          catch{throw Error('Conexiune întreruptă. Apasă din nou aceeași opțiune.')}
          const data=await response.json().catch(()=>({}));
          if(!response.ok){
            if(response.status===401){finished=true;window.parent.postMessage({type:'club:login'},location.origin);throw Error('Sesiunea a expirat.')}
            if(response.status===400){finished=true;throw Error(data.error||'Runda a expirat.')}
            throw Error('Conexiune întreruptă. Apasă din nou aceeași opțiune.');
          }
          amount=data.amount;color=data.color;balanceCents=data.balanceCents;
        }else if(choice!=='collect'){
          color=(crypto.getRandomValues(new Uint8Array(1))[0]&1)?'red':'black';
          balanceCents+=choice===color?amount:-amount;amount=choice===color?amount*2:0;
        }
        hud.setBalance(balanceCents/100);hud.setWin(amount/100);showBalance(balanceCents);
        if(choice==='collect'){cgSound.collect();message.textContent='Încasat: '+fmt(amount);await delay(250);resolve();return}
        cgSound.flip();const name=reveal(color!);
        await delay(460);amount?cgSound.doubleWin():cgSound.doubleLose();
        step++;pending=null;refresh();
        message.textContent=name+' · '+(color==='red'?'Roșu':'Negru')+'. '+(amount?'Ai ghicit! Câștigul este acum '+fmt(amount):'Nu ai ghicit. Dublaj pierdut.');
        if(!amount||step===3){finished=true;dialog.querySelector('.detail')!.textContent=amount?'Limita de trei cărți a fost atinsă. Câștigul este în sold.':'Runda s-a încheiat.'}
      }catch(err){message.textContent=err instanceof Error?err.message:'Reîncearcă aceeași alegere.'}
      finally{
        locked=false;
        for(const b of buttons)b.disabled=!!pending && b.dataset.choice!==pending;
        if(finished){dialog.querySelector<HTMLElement>('.colors')!.hidden=true;const end=buttons[2];end.disabled=false;end.textContent='Continuă';end.focus()}
      }
    };
  });
  dialog.close();dialog.remove();
}
