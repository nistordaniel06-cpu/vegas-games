// r36.51 Instant games: the list and the lobby cards (the games themselves load from instant.js when opened)
import { esc } from './ui.js';
export const INSTANT = [
  { id: 'crash', name: 'Rocket Rush', line: 'Cash out before the rocket flies away' },
  { id: 'mines', name: 'Mine Field', line: 'Step across the field, dodge the bombs' },
  { id: 'plinko', name: 'Gold Drop', line: 'Drop the ball, land on a multiplier' }
];
export function instantCards() {
  return `<div class="tg-row ig-row">${INSTANT.map(g => `<a class="tg-card ig-card" href="#/instant/${g.id}"><span class="tg-cv"><img src="/assets/tables/${g.id}-cover.webp" alt="" width="420" height="560" loading="lazy" decoding="async"><span class="ig-new">ORIGINAL</span></span><span class="tg-nm">${esc(g.name)}</span></a>`).join('')}</div>`;
}

