/**

Copyright (c) 2012 Clint Bellanger

MIT License:

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.


Sounds by Brandon Morris (CC-BY 3.0)
Art by Clint Bellanger (CC-BY 3.0)

*/

var match_payout = [];
match_payout[7] = 4; // 3Down
match_payout[6] = 6; // 2Down
match_payout[5] = 8; // 1Down
match_payout[1] = 10; // 1Up
match_payout[2] = 15; // 2Up
match_payout[3] = 20; // 3Up
match_payout[4] = 25; // OrangeRed
match_payout[0] = 50; // AlienHead
match_payout[9] = 75; // Bacon
match_payout[10] = 100; // Narwhal
match_payout[8] = 250; // CakeDay

var payout_ups = 6; // Any 3 Ups
var payout_downs = 2; // Any 3 Downs

var reels = [];
reels[0] = new Array(2,1,7,1,2,7,6,7,3,10,1,6,1,7,3,4,3,2,4,5,0,6,10,5,6,5,8,3,0,9,5,4);
reels[1] = new Array(6,0,10,3,6,7,9,2,5,2,3,1,5,2,1,10,4,5,8,4,7,6,0,1,7,6,3,1,5,9,7,4);
reels[2] = new Array(1,4,2,7,5,6,4,10,7,5,2,0,6,4,10,1,7,6,3,0,5,7,2,3,9,3,5,6,1,8,1,3);

function calc_line(s1, s2, s3) {

  // perfect match
  if (s1 == s2 && s2 == s3) {
    return match_payout[s1];
  }

  // special case #1: triple ups
  if ((s1 == 1 || s1 == 2 || s1 == 3) &&
      (s2 == 1 || s2 == 2 || s2 == 3) &&
      (s3 == 1 || s3 == 2 || s3 == 3)) {
    return payout_ups;
  }

  // special case #2: triple down
  if ((s1 == 5 || s1 == 6 || s1 == 7) &&
      (s2 == 5 || s2 == 6 || s2 == 7) &&
      (s3 == 5 || s3 == 6 || s3 == 7)) {
    return payout_downs;
  }

  // special case #3: bacon goes with everything
  if (s1 == 9) {
    if (s2 == s3) return match_payout[s2];

    // wildcard trip ups
    if ((s2 == 1 || s2 == 2 || s2 == 3) &&
        (s3 == 1 || s3 == 2 || s3 == 3)) return payout_ups;

    // wildcard trip downs
    if ((s2 == 5 || s2 == 6 || s2 == 7) &&
        (s3 == 5 || s3 == 6 || s3 == 7)) return payout_downs;
  
  }
  if (s2 == 9) {
    if (s1 == s3) return match_payout[s1];

    // wildcard trip ups
    if ((s1 == 1 || s1 == 2 || s1 == 3) &&
        (s3 == 1 || s3 == 2 || s3 == 3)) return payout_ups;

    // wildcard trip downs
    if ((s1 == 5 || s1 == 6 || s1 == 7) &&
        (s3 == 5 || s3 == 6 || s3 == 7)) return payout_downs;

  }
  if (s3 == 9) {
    if (s1 == s2) return match_payout[s1];

    // wildcard trip ups
    if ((s1 == 1 || s1 == 2 || s1 == 3) &&
        (s2 == 1 || s2 == 2 || s2 == 3)) return payout_ups;

    // wildcard trip downs
    if ((s1 == 5 || s1 == 6 || s1 == 7) &&
        (s2 == 5 || s2 == 6 || s2 == 7)) return payout_downs;
  }

  // check double-bacon
  if (s2 == 9 && s3 == 9) return match_payout[s1];
  if (s1 == 9 && s3 == 9) return match_payout[s2];
  if (s1 == 9 && s2 == 9) return match_payout[s3];

  // no reward
  return 0;
}


export function karmaRound(rng){
 const stops=reels.map(strip=>Math.floor(rng.next()*strip.length));
 const grid=Array.from({length:9},(_,i)=>reels[i%3][(stops[i%3]+Math.floor(i/3))%32]);
 const hits=new Set();let pay=0;
 for(const line of [[0,1,2],[3,4,5],[6,7,8],[0,4,8],[6,4,2]]){
  const win=calc_line(...line.map(i=>grid[i]));if(win){pay+=win;line.forEach(i=>hits.add(i))}
 }
 pay/=5;
 return {base:{grid,hits:[...hits],pay},free:[],hold:[],totalWin:pay};
}
// Four reels; four, five or six matching crystals anywhere pay once per colour.
export function prismRound(rng){
 const grid=Array.from({length:12},()=>Math.floor(rng.next()*8));
 let pay=0;const hits=[];
 for(let id=0;id<8;id++){
  const cells=grid.flatMap((v,i)=>v===id?[i]:[]);
  if(cells.length>=4){pay+=[1,3,9,18,36,72,144,288,576][cells.length-4];hits.push(...cells)}
 }
 return {base:{grid,hits,pay},free:[],hold:[],totalWin:pay};
}
