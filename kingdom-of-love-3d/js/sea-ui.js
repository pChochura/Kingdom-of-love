// The islands of the open sea on the page of the ships: what is for sale, what is on its way. And what was dug out on them. No game logic.
import { SEA_KINDS } from './lands.js';
import { readShape } from './shapes.js';
import { FINDS } from './finds.js';
import { TYPES, BUILDABLE } from './game.js';
import { h, icon, button, cash, tiles, nameOf } from './dom.js';
import { tx, tr } from './lang.js';

const KIND = { plain: 'Green island', volcano: 'Volcano', ruins: 'Ruins',
  snowy: 'Snowy island',
  springs: 'Hot springs',
  forest: 'Old forest',
};
/** What is different about living there, to know before paying: first in a few words, then in full. */
const LIFE = {
  springs: ['Winter never comes there', 'When it is winter everywhere else, it is spring there: plants go on growing and no home gets cold.'],
  forest: ['Ancient trees that nobody may fell', 'Its ancient trees stay where they stand. Treehouses can be built on them.'],
  snowy: ['Always winter: nothing grows there', 'It is winter there all year. Trees, flowers, fields, pastures, farms and nurseries cannot be there.', 'Homes there need timber all year, bought or from any sawmill of yours. A warm home is cosy and gives love, as if it stood beside a tree. In a cold one people cost more love.'],
};
/** What can only be built on this kind of island, without its large buildings: those are told apart, as they do not fit everywhere. */
const onlyOn = kind => BUILDABLE.filter(t => TYPES[t].land === kind && !TYPES[t].size && SEA_KINDS.has(kind));

/** The outline of an island as a small map: its tiles, and what stands on some of them from the start. */
function drawing({ kind, shape, stands = [] }) {
  const { tiles: land, w, h: high } = readShape(shape), size = Math.max(w, high) + 1.6, x0 = (size - w) / 2, y0 = (size - high) / 2, n = v => Number(v.toFixed(2));
  const tile = ([x, y], wide = 1, by = 0) => `M${n(x0 + x - by)} ${n(y0 + y - by)}h${wide + 2 * by}v${wide + 2 * by}h${-wide - 2 * by}z`, all = by => land.map(t => tile(t, 1, by)).join('');
  const dots = (cls, r) => stands.map(([x, y]) => `<circle class="${cls}" cx="${n(x0 + x + 0.5)}" cy="${n(y0 + y + 0.5)}" r="${r}"/>`).join('');
  const marks = kind === 'springs' ? dots('map-warm', 0.44) + dots('map-pool', 0.27)
    : kind === 'forest' ? dots('map-crown', 0.56) + dots('map-top', 0.27)
    : kind === 'volcano' ? stands.map(([x, y]) => `<circle class="map-rock" cx="${n(x0 + x + 1)}" cy="${n(y0 + y + 1)}" r="1"/><circle class="map-fire" cx="${n(x0 + x + 1)}" cy="${n(y0 + y + 1)}" r=".48"/>`).join('')
    : stands.map(([x, y]) => `<rect class="map-wall" x="${n(x0 + x + 0.17)}" y="${n(y0 + y + 0.17)}" width=".66" height=".66" rx=".12"/>`).join('');
  const el = h('span', { class: `island-map map-${kind}`, 'aria-hidden': 'true' });
  el.innerHTML = `<svg viewBox="0 0 ${n(size)} ${n(size)}"><path class="map-shore" d="${all(0.32)}"/><path class="map-land" d="${all(0.02)}"/><path class="map-lines" d="${all(0)}"/>${marks}</svg>`; // numbers only
  return el;
}

/** Everything about an offer that is worth knowing before paying. */
function facts(o) {
  const only = onlyOn(o.kind);
  return [h('p', {}, tr(KIND[o.kind]), ', ', tiles(readShape(o.shape).tiles.length)),
    LIFE[o.kind] && h('p', { class: 'island-life' }, LIFE[o.kind][0]),
    only.length > 0 && h('p', { class: 'unlocks' }, tx`Only here: ${only.map(nameOf).join(', ')}`),
    o.large.map(({ type, fits }) => h('p', { class: `island-fits ${fits ? '' : 'not'}` }, icon(fits ? 'check' : 'close'), h('span', {}, fits ? tx`Room for: ${nameOf(type)}` : tx`No room for: ${nameOf(type)}`)))];
}

/** order, entry, why, openDialog: from ui.js. onBuy(name): pays for an island. */
export function createSea({ openDialog, order, entry, why, onBuy }) {
  const left = by => by === 1 ? 'You can buy one more island.' : tx`You can buy ${by} more islands.`;
  function confirm(o, game) {
    openDialog({
      title: tx`Buy ${o.name}?`, cls: 'dialog-island', body: h('div', { class: 'dialog-body' }, h('div', { class: 'island-head' }, drawing(o), h('div', {}, facts(o))),
        LIFE[o.kind]?.slice(1).map(words => h('p', { class: 'describe' }, words)),
        h('p', { class: 'describe' }, 'Settlers sail tonight. The island is yours in the morning.'),
        h('p', { class: 'hint' }, 'It keeps one ship busy until its landing has level 4. Prices for buildings begin low there: every island counts its own.'),
        game.rules.raids && h('p', { class: 'hint' }, 'It lies too far out for your rivals: nobody can raid it or take it.'),
        h('p', { class: 'hint' }, tx`You keep ${cash(Math.floor(game.money - o.cost))}.`)),
      actions: [{ label: 'Not now', cls: 'btn-plain', focus: true }, { label: tx`Buy for ${cash(o.cost)}`, cls: 'btn-rose', icon: 'coin', run: order(() => onBuy?.(o.name)) }],
    });
  }
  /** What is for sale and what is on its way; nothing before the open sea begins. */
  function part(game) {
    const sea = game.seaOffers;
    if (!sea) return null;
    const free = sea.most - sea.owned;
    return [
      sea.coming.length > 0 && h('section', {}, h('h3', {}, 'Tomorrow morning'), h('ul', { class: 'sea-list' }, sea.coming.map(o => entry(o.name, h('p', {}, tr(KIND[o.kind]), ', ', tiles(readShape(o.shape).tiles.length)), drawing(o))))),
      h('section', {}, h('h3', {}, 'Islands for sale'),
        free <= 0 ? h('p', { class: 'describe' }, tx`You have ${sea.most} islands in the open sea. Your captains cannot look after more.`)
          : [h('p', { class: 'hint' }, 'They wait for you as long as you like. Every island you buy makes the next one dearer.', ' ', free <= 3 && left(free)),
            h('ul', { class: 'sea-list islands' }, sea.offers.map(o => h('li', { class: o.reason ? 'blocked' : '' }, drawing(o), h('div', {}, h('b', {}, o.name), facts(o), h('p', { class: 'offer' }, h('span', { class: 'pair' }, icon('coin'), cash(o.cost))), why(o.reason)),
              button('btn-small btn-wood', 'Buy', () => confirm(o, game), undefined, { disabled: Boolean(o.reason), 'data-k': `buy-${o.name}`, 'aria-label': tx`Buy ${o.name}` }))))])];
  }
  /** What was dug out so far, for the page of a museum. */
  const finds = game => game.finds.length > 0 && [h('h3', {}, tx`Finds: ${game.finds.length} of ${FINDS.length}`), h('ul', { class: 'perks' }, FINDS.filter(f => game.finds.includes(f.id)).map(f => h('li', { class: 'done' }, icon('star'), h('span', {}, h('b', {}, f.name), '. ', f.text))))];
  return { part, finds };
}
