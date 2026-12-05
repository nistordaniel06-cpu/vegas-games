// Registers Vegas Crown on the server: its engine and its bet list (0.10 - 100 cr.). Runs after scripts/vgpatch.mjs.
import {readFileSync,writeFileSync} from 'node:fs';
const f='api/club.js';let s=readFileSync(f,'utf8');
const pairs=[
['import{rtpBase as ie}from"../public/rtp-base.js";','import{rtpBase as ie}from"../public/rtp-base.js";import{crownRound as vgCrown}from"../scripts/crown-math.js";R.includes("vegas-crown")||(R.push("vegas-crown"),z.push("Vegas Crown"));Ue.push(vgCrown);ie["vegas-crown"]={rtp:95.44,p0:.743};const VGCB=[10,20,30,40,50,60,80,90,100,120,140,160,180,200,250,300,350,400,450,500,600,700,800,900,1000,1200,1400,1600,1800,2000,2500,3000,3500,4000,5000,6000,7000,8000,9000,10000];'],
['d(m>=0&&e.play?.type==="base"&&Ze.includes(s),"Joc sau miză invalidă.")','d(m>=0&&e.play?.type==="base"&&(e.game==="vegas-crown"?VGCB:Ze).includes(s),"Joc sau miză invalidă.")']];
if(s.includes('vgCrown'))console.log('Vegas Crown already on the server.');
else{for(const [a,b] of pairs){const n=s.split(a).length-1;if(n!==1)throw Error('Vegas Crown server: match '+n+' for '+a.slice(0,50));s=s.replace(a,()=>b)}writeFileSync(f,s);console.log('Vegas Crown registered on the server.')}
