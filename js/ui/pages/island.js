// The page of one island: the season there now, what is special about it, its weather, and how far new land is like it. No game logic.
import { tr, tx } from '../../language/lang.js';
import { BUILDABLE, LANDS, SEASONS, TYPES } from '../../rules/game.js';
import { ALWAYS, BORDER, TILES, hasBorder, isPlain } from '../../rules/land/lands.js';
import { WEATHER } from '../../rules/weather.js';
import { button, h, icon, nameOf, people, tiles } from '../dom.js';
import { LIFE } from './islands.js';

/** What is good or bad about living there, beside the words that an offer has for it, see LIFE. */
const PERKS = {
  volcano: ['Houses beside the crater lose love, as they do beside a quarry.'],
  ruins: ['Every old wall raises love by 0.3% a day, and a dig site beside walls finds more. They can be dug out for nothing.'],
  springs: ['The hot spring raises love by 1% a day and counts as green for the houses beside it.'],
  forest: ['Every ancient tree raises love by 1% a day and counts as green for houses up to 2 tiles away.'],
};
const perksOf = l => [...LIFE[l.kind]?.slice(1) ?? [], ...PERKS[l.kind] ?? []];
const aboutOf = (game, l) => l === LANDS[0] ? 'Your first island, where the kingdom began.' : l.kind === 'storm' && game.storm?.won ? 'It was the island of the Storm Queen. Now it is yours for good.' : l.text;
/** Why it is this season there. */
const whySeason = (game, l) => l === LANDS[0] ? '' : game.heldSeason(l) ? 'The Season Clock holds it here until the year is over.' : ALWAYS[l.kind] ? 'This season never ends here.'
  : game.ownSeason(l) ? tx`At home it is ${game.season.name.toLowerCase()}.` : 'The same season as at home.';

/** row: from pieces.js. onGo(land): goes there on the map. isHere(land): whether it is in view already. */
export function createIsland({ row, onGo, isHere }) {
  /** An island in a list, as the way to its page. */
  const link = (game, nav, l, words) => {
    const season = game.seasonAt(l);
    return h('button', { type: 'button', class: 'island-open', 'data-k': `go-island-${l.name}`, title: tx`About ${l.name}`, onclick: e => { e.currentTarget.focus(); nav.go('island', l.name); } },
      h('b', {}, l.name), h('span', { class: 'island-now' }, icon(season.id), h('span', { class: 'sr' }, season.name, '. '), h('span', {}, words)), icon('arrow', 'page-arrow'));
  };
  function render(game, nav, name) {
    const l = LANDS.find(o => o.name === name);
    if (!l) return [];
    const season = game.seasonAt(l), why = whySeason(game, l), perks = perksOf(l), only = l.kind ? BUILDABLE.filter(t => TYPES[t].land === l.kind) : [], all = TILES.get(l), added = all.length - l.tiles.length, plain = added && hasBorder(l) ? all.filter(([x, y]) => isPlain(x, y)).length : 0;
    const { worse, better } = game.hasWeather && l !== LANDS[0] ? game.climate.climateOf(l.name, l.kind) : { worse: [], better: [] };
    return [h('p', { class: 'describe' }, aboutOf(game, l)),
      h('section', { class: 'island-season' }, icon(season.id, 'weather-big'), h('div', {}, h('h3', {}, tx`${season.name} now`), why && h('p', {}, why), h('p', { class: 'hint' }, SEASONS.find(s => s.id === season.id).text), game.heldSeason(l) && h('p', { class: 'hint' }, 'What a season adds to the money counts less when it lasts all year.'))),
      (perks.length > 0 || only.length > 0) && h('section', {}, h('h3', {}, 'What is special here'), h('ul', { class: 'perks' }, perks.map(p => h('li', {}, icon('star'), h('span', {}, p))), only.length > 0 && h('li', {}, icon('hammer'), h('span', {}, tx`Only here: ${only.map(nameOf).join(', ')}`)))),
      worse.length + better.length > 0 && h('section', {}, h('h3', {}, 'Weather'), h('ul', { class: 'perks' }, [[worse, id => tx`${WEATHER[id].name} hits harder`], [better, id => tx`${WEATHER[id].name} is milder`]].flatMap(([ids, say]) => ids.map(id => h('li', {}, icon(`w-${id}`), h('span', {}, say(id))))))),
      h('dl', { class: 'facts' }, row('people', 'People', people(game.peopleOn(l))), row('map', 'Land', tiles(all.length), added > 0 && tx`${tiles(added)} made out of the sea`)),
      hasBorder(l) && game.canMakeGround && h('p', { class: 'hint' }, tx`New land up to ${BORDER} tiles from its old shore is just like the island: the same season, weather and soil, and its own buildings can stand there. Further out it is like home.`),
      plain > 0 && h('p', { class: 'hint' }, tx`${tiles(plain)} of it lie further out.`),
      !isHere(l) && h('div', { class: 'island-look' }, button('btn-wood', 'Go there', () => onGo(l), 'map', { 'data-k': 'go-there' }))];
  }
  return { link, page: { title: name => tr(name), back: 'home', render } };
}
