// The islands of the open sea on the page of the ships: what is for sale, what is on its way. And what was dug out on them. No game logic.
import { SEA_KINDS } from '../../rules/land/lands.js';
import { readShape } from '../../rules/land/shapes.js';
import { FINDS } from '../../rules/land/finds.js';
import { TYPES, BUILDABLE } from '../../rules/game.js';
import { h, icon, button, cash, tiles, nameOf } from '../dom.js';
import { tx, tr } from '../../language/lang.js';
import { landPart } from './land-words.js';

const KIND = { plain: 'Green island', volcano: 'Volcano', ruins: 'Ruins',
  snowy: 'Snowy island',
  springs: 'Hot springs',
  forest: 'Old forest',
};
/** What is different about living there, to know before paying: first in a few words, then in full. */
export const LIFE = {
  springs: ['Winter never comes there', 'When it is winter everywhere else, it is spring there: plants go on growing and no home gets cold.'],
  forest: ['Ancient trees that nobody may fell', 'Its ancient trees stay where they stand. Treehouses can be built on them.'],
  snowy: ['Always winter: nothing grows there', 'It is winter there all year. Trees, flowers, fields, pastures, farms and nurseries cannot be there.', 'Homes there need timber all year, bought or from any sawmill of yours. A warm home is cosy and gives love, as if it stood beside a tree. In a cold one people cost more love.'],
};
/** What can only be built on this kind of island, without its large buildings: those are told apart, as they do not fit everywhere. */
const onlyOn = kind => BUILDABLE.filter(t => TYPES[t].land === kind && !TYPES[t].size && SEA_KINDS.has(kind));

/** Everything about an offer that is worth knowing before paying. */
function facts(o) {
  const only = onlyOn(o.kind);
  return [h('p', {}, tr(KIND[o.kind]), ', ', tiles(readShape(o.shape).tiles.length)),
    LIFE[o.kind] && h('p', { class: 'island-life' }, LIFE[o.kind][0]),
    only.length > 0 && h('p', { class: 'unlocks' }, tx`Only here: ${only.map(nameOf).join(', ')}`),
    o.large.map(({ type, fits }) => h('p', { class: `island-fits ${fits ? '' : 'not'}` }, icon(fits ? 'check' : 'close'), h('span', {}, fits ? tx`Room for: ${nameOf(type)}` : tx`No room for: ${nameOf(type)}`)))];
}

/** islandView(offer): the island from the air, as a canvas; it takes a moment. order, entry, why, openDialog: from ui.js. onBuy(name): pays for an island. onMake(): goes on to plan new land. */
export function createSea({ openDialog, islandView, order, why, onBuy, onMake }) {
  const views = new Map(), waiting = []; let timer = 0; // views: what an island is made of -> its picture; the page of the ships is drawn anew after every change
  const KEPT = 40; // more than can be for sale and on their way at once
  /** One picture at a time, with room to breathe between them; the page opens first. */
  function next() {
    timer = 0;
    const job = waiting.shift(); if (!job) return;
    if (job.el.isConnected) job.draw();
    timer = setTimeout(next, job.el.isConnected ? 120 : 0);
  }
  /** An island from the air. */
  function picture({ kind, name, shape, stands }) {
    const key = JSON.stringify([kind, shape, stands]), el = h('canvas', { class: 'island-view', width: 720, height: 480, 'aria-hidden': 'true' });
    const draw = () => {
      if (!views.has(key)) { if (views.size >= KEPT) views.delete(views.keys().next().value); views.set(key, islandView({ kind, name, shape, stands })); }
      el.getContext('2d').drawImage(views.get(key), 0, 0);
    };
    if (views.has(key)) draw(); else { waiting.push({ el, draw }); timer ||= setTimeout(next, 260); }
    return el;
  }
  /** An island in a list: seen from the air, with its words below and what to do about it beside them. */
  const card = (o, lines, side) => h('li', { class: 'island' }, picture(o), h('div', {}, h('b', {}, o.name), lines), side);
  const left = by => by === 1 ? 'You can buy one more island.' : tx`You can buy ${by} more islands.`;
  function confirm(o, game) {
    openDialog({
      title: tx`Buy ${o.name}?`, cls: 'dialog-island', body: h('div', { class: 'dialog-body' }, h('div', { class: 'island-scene' }, picture(o), h('div', { class: 'island-words' }, facts(o))),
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
      landPart(game, onMake),
      sea.coming.length > 0 && h('section', {}, h('h3', {}, 'Tomorrow morning'), h('ul', { class: 'sea-list' }, sea.coming.map(o => card(o, h('p', {}, tr(KIND[o.kind]), ', ', tiles(readShape(o.shape).tiles.length)))))),
      h('section', {}, h('h3', {}, 'Islands for sale'),
        free <= 0 ? h('p', { class: 'describe' }, tx`You have ${sea.most} islands in the open sea. Your captains cannot look after more.`)
          : [h('p', { class: 'hint' }, 'They wait for you as long as you like. Every island you buy makes the next one dearer.', ' ', free <= 3 && left(free)),
            h('ul', { class: 'sea-list' }, sea.offers.map(o => card(o, [facts(o), h('p', { class: 'offer' }, h('span', { class: 'pair' }, icon('coin'), cash(o.cost))), why(o.reason)],
              button('btn-small btn-wood', 'Buy', () => confirm(o, game), undefined, { disabled: Boolean(o.reason), 'data-k': `buy-${o.name}`, 'aria-label': tx`Buy ${o.name}` }))))])];
  }
  /** What was dug out so far, for the page of a museum. */
  const finds = game => game.finds.length > 0 && [h('h3', {}, tx`Finds: ${game.finds.length} of ${FINDS.length}`), h('ul', { class: 'perks' }, FINDS.filter(f => game.finds.includes(f.id)).map(f => h('li', { class: 'done' }, icon('star'), h('span', {}, h('b', {}, f.name), '. ', f.text))))];
  return { part, finds };
}
