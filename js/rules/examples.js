// Small towns for "How to play" that show what helps what. Only what stands where is written here: what it earns comes from the rules, so the numbers can never be out of date.
import { Kingdom } from './kingdom.js';
import { TYPES } from './kingdom/types.js';
import { apart, useStart } from './land/lands.js';

/** The letters of a map: what stands there. A dot is a free tile. */
const SIGNS = { H: 'House', T: 'Tree', C: 'Conifer', U: 'Walnut', S: 'Sawmill', J: 'Carpenter', M: 'Mill', w: 'Wheat', o: 'Well', P: 'Pond', c: 'Canal', s: 'Sprinkler', F: 'Farm', p: 'Pasture', V: 'Weaver', D: 'ShepherdHut', A: 'Apiary', K: 'Market', r: 'Road', '=': 'Road' };
/** Everyone is at work, on a plain summer day, at a love that neither adds to the income nor takes from it. */
class Example extends Kingdom {
  constructor() { super(['Home'], 1); this.love = 60; this.day = 11; }
  get staffing() { return 1; }
}

const GRAIN = ['wwFw', 'wwFw', 'wPMw', 'wwwF'], WOOL = ['FFFF', 'FVpF', 'FDpp', 'FpFF'];
/**
 * type: what has to be unlocked. about: the letter of the building it is about. measure: 'love' when it is about the love of the whole town and not about what that building earns.
 * views: [{ name, map, levels: { letter: level }, paths: { letter: id }, choice, says }], from the poorest to the best; choice: only where the player decides what a building becomes at level 4.
 * tab, recipe: for the plans of whole quarters, their short name and how to get there, as the lines of a topic.
 */
export const EXAMPLES = {
  homes: { name: 'Same town, sawmill moved', about: 'S', type: 'Sawmill', measure: 'love', views: [
    { name: 'In the street', map: ['TTT.HTH', 'T.T.HS.', 'TTT.HTH'], levels: { H: 3, T: 3, S: 3 }, says: 'The noise takes the love that the trees bring to the houses, and few trees are left for the saw.' },
    { name: 'In the wood', map: ['TTT.HTH', 'TST.H..', 'TTT.HTH'], levels: { H: 3, T: 3, S: 3 }, says: 'One free tile is enough. The houses keep their green, and the saw reaches eight trees.' }] },
  water: { name: 'One pond, two ways to the field', about: 'M', type: 'Canal', views: [
    { name: 'With a sprinkler', map: ['...wwMww', 'P....s..', '...wwwww'], levels: { P: 7, M: 8 }, says: 'The plants live, but the wheat stays small: a sprinkler counts as the smallest pond.' },
    { name: 'With a canal', map: ['...wwMww', 'Pccccccc', '...wwwww'], levels: { P: 7, M: 8 }, says: 'A canal carries the full level of the pond. The same fields grow tall.' }] },
  goods: { name: 'A wood far from the sawmill', about: 'S', type: 'PavedRoad', views: [
    { name: 'One gap', map: ['CCC.....', 'CCC==r=S', 'CCC.....'], levels: { C: 3, S: 4, '=': 2 }, says: 'One tile of plain road, and no wood arrives at all.' },
    { name: 'Paved all the way', map: ['CCC.....', 'CCC====S', 'CCC.....'], levels: { C: 3, S: 4, '=': 2 }, says: 'The road only has to touch the edge of the wood. It brings the three best trees.' }] },
  grain: { name: 'The grain quarter', tab: 'Grain', about: 'M', type: 'Farm', views: [
    { name: 'Small pond', map: GRAIN, levels: { P: 1, M: 8, F: 4 }, says: 'A mill of level 8, but the wheat is thirsty: it grows only one level above the pond, and one more with a good farm.' },
    { name: 'Small mill', map: GRAIN, levels: { P: 8, M: 3, F: 4 }, says: 'Now the water is there, but the wheat grows no taller than the mill allows, and the mill reaches only the tiles beside it.' },
    { name: 'Both big', map: GRAIN, levels: { P: 8, M: 8, F: 4 }, says: 'Mill, wheat and water multiply each other. From level 5 on, a mill in the middle reaches the whole square.' },
    { name: 'And heavy millstones', choice: true, map: GRAIN, levels: { P: 8, M: 8, F: 4 }, paths: { M: 'stones', F: 'stall' }, says: 'The most that 16 tiles can earn. The stones wear down one field every night, and the water of a level 8 pond heals it.' }],
  recipe: [
    ['First', 'The mill to level 5 and the pond to 4, with wheat on every other tile.'], ['Then', 'A farm of level 3 instead of one field, then mill and pond in turns, the pond one level behind.'], ['At the end', 'Three farms of level 4, and mill and pond at level 8.'],
    ['The choice at level 4', 'Heavy millstones are for good, and they only pay with a level 8 pond. If yours stays smaller, take Sowers.', 'choice'], ['Keep in mind', 'The mill is loud, so no houses beside it. Its people live elsewhere.']] },
  wool: { name: 'The wool quarter', tab: 'Wool', about: 'V', type: 'Weaver', views: [
    { name: 'Two farms', map: ['....', 'FV.F', '.D..', '....'], levels: { F: 4, V: 4, D: 4 }, says: 'Weavers and shepherds earn from every sheep. Two farms keep only a few.' },
    { name: 'Farms all around', map: ['FFFF', 'FV.F', 'FD.F', 'FFFF'], levels: { F: 4, V: 4, D: 4 }, says: 'Every farm up to 2 tiles away brings its own sheep.' },
    { name: 'And pastures', map: WOOL, levels: { F: 4, V: 4, D: 4 }, says: 'A pasture brings one more sheep to every farm that reaches it. For four of them it is worth giving up two farms.' },
    { name: 'And winter coats', choice: true, map: WOOL, levels: { F: 4, V: 4, D: 4 }, paths: { V: 'coats', D: 'smoked', F: 'stall' }, says: 'Winter coats earn a quarter more, and so does smoked cheese. In winter all cloth earns half as much again.' }],
  recipe: [
    ['First', 'One farm, one weaver, and pastures between them.'], ['Then', 'More farms around the same weaver, and a shepherd hut that uses the same sheep.'], ['Keep in mind', 'It needs no water, but many people work here. Without them, everything stands still.']] },
  market: { name: 'The market street', tab: 'Market', about: 'K', type: 'Market', views: [
    { name: 'Two kinds of goods', map: ['.......', 'TT.....', 'TSJ....', 'rrrrrrr', 'HTHKHTH'], levels: { T: 3, S: 4, J: 3, H: 4, K: 3 }, says: 'Timber and furniture. What a market earns goes by the number of kinds, times itself.' },
    { name: 'Seven kinds', map: ['...o...', 'TTMwUp.', 'TSJAFVD', 'rrrrrrr', 'HTHKHTH'], levels: { T: 3, S: 4, J: 3, M: 3, o: 2, A: 3, F: 3, V: 3, D: 3, U: 3, H: 4, K: 3 }, says: 'Flour, honey, truffles, cloth and cheese as well. After seven kinds, each new one adds much less.' }],
  recipe: [
    ['First', 'A market on a road with houses, because they are its customers.'], ['Then', 'One new kind of goods after the other. A small workshop counts as much as a big one.'], ['Keep in mind', 'The workshops can stand anywhere. Only houses and carpenters need the road to the market.']] },
};
/** The views of an example that this game can have. */
export const viewsOf = (example, game) => example.views.filter(v => !v.choice || game.choosing);

/**
 * Builds one view of an example and lets the rules work it out. use({ kingdom, focus, coverage, money, love, feels, box }) runs while the classic map is in use; then the map of the player comes back.
 * focus: the building it is about, money: what it earns a day, love: what the whole town brings before its people take any, feels: Map of figure -> the love it has more or less because of the building,
 * box: [x, y, w, h], the tiles of the map.
 */
export const withExample = ({ about }, { map, levels, paths = {} }, use) => apart(() => {
  useStart({ id: 'classic' });
  const k = new Example(), w = map[0].length, x0 = 7 - Math.floor(w / 2), y0 = 7 - Math.floor(map.length / 2);
  let focus;
  map.forEach((row, j) => [...row].forEach((sign, i) => {
    if (sign === '.') return;
    const f = { type: SIGNS[sign], x: x0 + i, y: y0 + j, level: levels[sign] ?? 1, ...(paths[sign] && { path: paths[sign] }) };
    if (sign === about) focus = f;
    k.figures.push(f);
  }));
  for (const f of k.figures) { if (TYPES[f.type].selfGrows) f.level = k.fieldOf(f).level; if (TYPES[f.type].maxLife) f.life = k.maxLife(f); }
  const all = k.figures, coverage = k.coverage(focus), loves = () => coverage.targets.map(t => k.production(t.figure).love), now = loves();
  k.figures = all.filter(f => f !== focus); const before = loves(); k.figures = all;
  return use({ kingdom: k, focus, coverage, money: k.production(focus).money, love: k._sum().love + k.drain, feels: new Map(coverage.targets.map((t, i) => [t.figure, now[i] - before[i]])), box: [x0, y0, w, map.length] });
});
