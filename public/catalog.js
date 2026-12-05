export const slugs = ["papyrus-mirror", "harvest-cross", "island-triad", "coral-crown", "solar-twins", "ronin-seal", "enchanted-echo", "ocean-compass", "jade-triad", "nova-sevens", "nitro-pulse", "ember-crown"];
export const games = slugs.map(slug => slug.replace(/(^|-)(\w)/g, (_, dash, letter) => (dash ? ' ' : '') + letter.toUpperCase()));
games[slugs.indexOf('ember-crown')] = 'Sizzling Hot';
import {nights} from './nights.js';
export const originalCount=slugs.length;
for(const {slug} of nights){
 slugs.push(slug);
 games.push(slug.split('-').map(part=>part[0].toUpperCase()+part.slice(1)).join(' '));
}
import {arcade} from './arcade.js';
for(const game of arcade){slugs.push(game.slug);games.push(game.title)}
import {atlas} from './atlas.js';
for(const game of atlas){slugs.push(game.slug);games.push(game.title)}
