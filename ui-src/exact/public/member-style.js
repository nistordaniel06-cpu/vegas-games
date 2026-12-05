export const themes=[['club','CrX']];
export const frames=[['classic','Clasic'],['silver','Argint'],['aurora','Aurora']];
export function unlocked(key,stats){
 return key==='classic'||(key==='silver'&&stats.spins>=1)||(key==='aurora'&&stats.titles>=3);
}
