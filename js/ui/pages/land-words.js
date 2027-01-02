// The words around land that is created out of the sea: its part of the page of the ships, and the bar while it is planned. What can be made is for the rules to say, see filling.js.
import { tx, tr } from '../../language/lang.js';
import { h, icon, button, cash, tiles } from '../dom.js';

/** state: what planGround() found, with planned: how many tiles were drawn, next: what the first tile costs, note and drawing; quick: it began with a tap on the map, ordered: on a tile that is on its way, special: names of islands with tiles of the plan inside their border. tap: what the player does to a tile, in one word. slim: a small screen. */
export function landWords({ planned = 0, count = 0, cost = 0, next = 0, reason = '', note, drawing, quick, ordered, special = [] }, { tap, slim }) {
  const status = note || (drawing ? 'Let go when you have them all. Nothing is made yet.'
    : ordered ? 'New land is being made here. It is there in the morning.'
    : !planned ? tx`${tap} the water beside your land, or hold and drag over it. The next tile costs ${cash(next)}.`
    : reason ? count ? tx`${count} of ${planned} can be made. ${reason}` : reason : special.length ? tx`Green: inside the border of ${special.join(', ')}. It will be just like the island.` : slim ? '' : quick && planned === 1 ? tx`${tap} more water to add to it. It is there in the morning.` : 'It is there in the morning. Every tile makes the next one dearer.');
  return { name: planned ? tiles(planned) : 'New land', status, bad: !drawing && (Boolean(note) || Boolean(reason)), go: count ? slim ? tx`Make for ${cash(cost)}` : tx`Make ${tiles(count)} for ${cash(cost)}` : tr('Make land'), top: '', undo: false };
}
/** On the page of the ships, once the open sea has begun. onMake(): goes to the map to plan it. */
export const landPart = (game, onMake) => game.canMakeGround && h('section', { class: 'make-land' }, h('h3', {}, 'Land out of the sea'),
  h('p', { class: 'describe' }, 'Have ground made in the sea beside your land. Inside the dashed border, 3 tiles around an island, it is just like the island: the same season, weather and soil, and its own buildings can stand there. Further out it is like home. Islands may grow together.'),
  game.works.length > 0 && h('p', { class: 'hint' }, tx`Tomorrow morning: ${tiles(game.works.length)}.`),
  h('div', { class: 'item-foot' }, h('p', { class: 'offer' }, icon('coin'), h('span', {}, tx`The next tile: ${cash(game.tilePrice)}`)), button('btn-small btn-wood', 'Make land', onMake, undefined, { 'data-k': 'make-land' })));
