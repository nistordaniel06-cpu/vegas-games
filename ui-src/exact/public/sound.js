// Lobby sounds (jackpot cards, cashier). Synthesized, no audio files; muted
// together with the games through localStorage 'cg-sound'.
let ctx=null,master=null;
const muted=()=>{try{return localStorage.getItem('cg-sound')==='off'}catch{return false}};
function ensure(){
 if(muted())return null;
 if(!ctx){const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;ctx=new C();master=ctx.createGain();master.gain.value=0.35;master.connect(ctx.destination)}
 if(ctx.state!=='running')ctx.resume().catch(()=>{});
 return ctx;
}
function tone(type,freq,dur,vol,when=0,glide){
 const c=ensure();if(!c)return;
 const t=c.currentTime+when,o=c.createOscillator(),g=c.createGain();
 o.type=type;o.frequency.setValueAtTime(freq,t);if(glide)o.frequency.exponentialRampToValueAtTime(glide,t+dur);
 g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(0.001,t+dur);o.connect(g);g.connect(master);o.start(t);o.stop(t+dur+0.03);
}
export const sound={
 click(){tone('square',900,0.04,0.05)},
 flip(){tone('triangle',520,0.09,0.06,0,1200);tone('square',1400,0.03,0.03,0.05)},
 match(n){tone('triangle',660+n*160,0.14,0.07)},
 fanfare(tier){
  const seq={bronze:[523,659,784],silver:[523,659,784,1046],ruby:[523,659,784,1046,1318],gold:[523,659,784,1046,1318,1568,2093]}[tier]||[523,659,784];
  seq.forEach((f,i)=>{tone('square',f,0.2,0.07,i*0.12);tone('triangle',f/2,0.2,0.06,i*0.12)});
  tone('triangle',seq.at(-1)*2,0.7,0.05,seq.length*0.12);
 },
 sent(){tone('triangle',880,0.08,0.06);tone('triangle',1320,0.12,0.05,0.08)}
};
// Phones freeze WebAudio in the background: close it when hidden, restart on the next touch.
for(const e of ['pointerdown','touchend','keydown'])addEventListener(e,()=>{if(ctx&&ctx.state!=='running')ctx.resume().catch(()=>{})},true);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&ctx){ctx.close().catch(()=>{});ctx=null;master=null}});
