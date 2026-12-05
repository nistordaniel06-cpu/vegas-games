// Cell indexes run left to right, then top to bottom. Forty unique fixed paylines.
const shapes=['11111','00000','22222','01210','21012','00122','22100','10001','12221','01010','21212','01110','21112','10101','12121','00011','22211','11000','11222','00200','22022','02220','20002','01122','21100','01222','21000','11100','11122','00100','22122','10012','12210','01012','21210','12021','10201','02020','20202','02120'];
const paths=shapes.map(s=>Array.from(s,(row,col)=>Number(row)*5+col));
export function nightRound(config,rng){
 const rand=n=>Math.floor(rng.next()*n);
 function reel(){const n=rand(1000);return n<32?5:n<73?6:n<158?7:rand(5)}
 function spin(mult){
  const grid=Array.from({length:15},reel);
  let units=0;
  const hits=new Set();
  for(const path of paths.slice(0,config.lines)){
   let face=-1,length=0;
   for(const i of path){
    const id=grid[i];
    if(id>=6||(id!==5&&face>=0&&id!==face))break;
    if(face<0&&id!==5)face=id;
    length++;
   }
   if(length>=3){
    units+=([0,0,0,2,8,27][length])*(face<0?6:2+face);
    path.slice(0,length).forEach(i=>hits.add(i));
   }
  }
  return {grid,hits:[...hits],pay:Math.round(100*units*mult/config.lines)/100};
 }
 const base=spin(1);
 const free=base.grid.filter(id=>id===6).length>=3?Array.from({length:config.free},()=>spin(config.mult)):[];
 const held=base.grid.map(id=>id===7?1+rand(3):0);
 const hold=[];
 let bank=0;
 if(held.filter(Boolean).length>=5){
  let lives=3;
  while(lives>0){
   let added=false;
   for(let i=0;i<held.length;i++)if(!held[i] && rand(100)<5){held[i]=1+rand(5);added=true}
   lives=added?3:lives-1;
   hold.push({coins:[...held],lives});
   if(held.every(Boolean))break;
  }
  bank=held.reduce((sum,v)=>sum+v,0);
 }
 const totalWin=Math.round(100*(base.pay+free.reduce((sum,s)=>sum+s.pay,0)+bank))/100;
 return {base,free,hold,bank,totalWin};
}
