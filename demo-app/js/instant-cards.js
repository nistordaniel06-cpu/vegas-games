// r36.51 Instant games: the list and the lobby cards (the games themselves load from instant.js when opened)
import { esc } from './ui.js';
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
  { id: 'dice3', name: 'Three Dice', line: 'Totals, pairs and triples' }
];
export function instantCards(n = 99) {   // n: how many (the Home page keeps its first three)
  return `<div class="tg-row ig-row">${INSTANT.slice(0, n).map(g => `<a class="tg-card ig-card" href="#/instant/${g.id}"><span class="tg-cv"><img src="/assets/tables/${g.id}-cover.webp" alt="" width="420" height="560" loading="lazy" decoding="async"><span class="ig-new">ORIGINAL</span></span><span class="tg-nm">${esc(g.name)}</span></a>`).join('')}</div>`;
}

