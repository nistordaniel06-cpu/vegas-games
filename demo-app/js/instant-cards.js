// r36.51 Instant games: the list and the lobby cards (the games themselves load from instant.js when opened)
import { esc } from './ui.js';
import * as st from './store.js';
import { hid } from './store.js';
export const INSTANT = [
  { id: 'crash', name: 'Rocket Rush', line: 'Cash out before the rocket flies away' },
  { id: 'mines', name: 'Mine Field', line: 'Step across the field, dodge the bombs' },
  { id: 'plinko', name: 'Gold Drop', line: 'Drop the ball, land on a multiplier' },
  // r37.13: these six load instant2.js
  { id: 'jacks', name: 'Vegas Jacks', line: 'Video poker: keep the best cards' },
  { id: 'deuces', name: 'Vegas Deuces', line: 'Video poker with four wild deuces' },
  { id: 'keno', name: 'Vegas Keno', line: 'Pick up to 10 numbers of 80' },
  { id: 'hilo', name: 'High Card', line: 'Higher or lower than the last card' },
  { id: 'dice', name: 'Lucky Line', line: 'Set the line, over or under' },
  { id: 'dice3', name: 'Three Dice', line: 'Totals, pairs and triples' },
  // r37.14: these four load instant3.js
  { id: 'dt', name: 'Dragon Tiger', line: 'One card each, the higher wins' },
  { id: 'tcp', name: 'Vegas Three Card', line: 'Three cards against the dealer' },
  { id: 'scratch', name: 'Scratch Cards', line: 'Six tickets to scratch' },
  { id: 'bingo', name: 'Vegas Bingo', line: 'One hall, a draw every 5 minutes', live: 1 },
  // r37.21: these four load instant4.js
  { id: 'derby', name: 'Vegas Derby', line: 'Six horses, a race every minute', live: 1 },
  { id: 'rbingo', name: 'Reel Bingo', line: 'Ten turns of the reel, twelve lines' },
  { id: 'reddog', name: 'Red Dog', line: 'Will the third card fall between?' },
  { id: 'stud', name: 'Vegas Stud', line: 'Five cards against the dealer' },
  // r37.24: loads instant5.js
  { id: 'kenolive', name: 'Keno Live', line: 'One draw a minute, the same for all', live: 1 }
];
export const instantOn = () => INSTANT.filter(g => !hid('in:' + g.id));   // r37.15: without the ones hidden in the admin
export function instantCards(n = 99) {   // n: how many (the Home page keeps its first three)
  return `<div class="tg-row ig-row">${instantOn().slice(0, n).map(g => `<a class="tg-card ig-card" href="#/instant/${g.id}"><span class="tg-cv"><img src="${st.tcov(g.id)}" alt="" width="420" height="560" loading="lazy" decoding="async">${g.live ? '<span class="ig-new">LIVE</span>' : ''}</span><span class="tg-nm">${esc(g.name)}</span></a>`).join('')}</div>`;
}

