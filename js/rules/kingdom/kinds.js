// Questions about types that need no kingdom: where one may stand, what it makes, who uses what, and what to call it.
import { tr, tx } from '../../language/lang.js';
import { QUALITY, TYPES, alive, canTurn, farmEarns, foodOf, isTree, tilesOf, truffleEarns, woodOf } from './types.js';
import { ALWAYS, ISLANDS, SEA_KINDS, TILES, isMade, isPlain, landAt, shoreSides } from '../land/lands.js';
import { goodSite } from '../mega.js';

/** The people these had room for by their level before edition 3; in edition 3 as many as at level 1, unless `room` said otherwise. Now nobody lives there: only for reading old saves. */
export const OLD_ROOM = { Church: [5, 8, 11, 14, 17, 20, 23, 26], Granary: [2, 3, 4, 4, 5, 5, 6, 6], Sawmill: [2, 4, 5, 6, 7, 8, 9, 10], Mill: [2, 3, 4, 5, 6, 7, 8, 9] };
/** The old room of such a figure, else undefined. */
export const oldRoom = f => OLD_ROOM[f.type]?.[f.level - 1];
/** Whether a figure of an old save may have this `room`. */
export const goodRoom = ({ type, room }) => room === undefined || Object.hasOwn(OLD_ROOM, type) && Number.isInteger(room) && room > OLD_ROOM[type][0] && room <= OLD_ROOM[type].at(-1);
export const BUILDABLE = Object.keys(TYPES).filter(t => !TYPES[t].fixed && !TYPES[t].keepsake).sort((a, b) => TYPES[a].cost[0] - TYPES[b].cost[0]);
/** How many people live there. lodgers: those who moved in when homes and workplaces were told apart, on top of what its level has room for. */
export const roomIn = f => (TYPES[f.type].cap?.[f.level - 1] ?? 0) + (f.lodgers ?? 0);
/** Whether people go in and out of a figure. */
export const hasDoor = f => Boolean(roomIn(f) || TYPES[f.type].jobs && f.type !== 'Market' || f.type === 'Barracks');
/** The islands where a type can stand that needs a special one. */
export const placesFor = type => ISLANDS.filter(l => l.kind === TYPES[type].land).map(l => l.name);
/** Whether a type only stands on a kind of island that the open sea has and no map. */
export const isSea = type => SEA_KINDS.has(TYPES[type].land);
/** Whether nothing of this type can live on a land because winter never ends there: plants, what sows them, and what is only good for them. */
export const freezes = (type, land) => ALWAYS[land.kind] === 'winter' && Boolean(TYPES[type].maxLife || TYPES[type].sows || type === 'Pasture' || type === 'GreatOak');
/** Whether something can change its place at all. What takes several tiles, or stands on something, stays where it is. */
export const canMove = type => !TYPES[type].fixed && !TYPES[type].size && !TYPES[type].on;
/** Whether a figure stands at the sea with one of its tiles. */
export const atShore = f => tilesOf(f).some(([x, y]) => shoreSides(x, y).length > 0);
/**
 * Whether what a save says about the tiles and the building of a figure can be true: all of it on the land where it begins, `turned` only where that matters, and how far it is and what was paid for it, see goodSite().
 * Whether something else stands there too is up to whoever knows the other figures.
 */
export const goodBuild = f => {
  const t = TYPES[f.type], land = landAt(f.x, f.y);
  return (f.turned === undefined || f.turned === true && canTurn(f.type)) && (!t.size || tilesOf(f).every(([x, y]) => landAt(x, y) === land)) && goodSite(f, t);
};
/** Whether this kind of land is right for a type: some need a special island, mega structures one of the open sea. */
export const suits = (type, land) => { const t = TYPES[type]; return (!t.land || t.land === land.kind) && (!t.mega || Boolean(land.shape)) && !freezes(type, land); };
/** What created ground is like beyond the border of its island: ordinary, with the seasons and the weather of home, whichever land it counts to. */
const COMMON = { home: true };
/** What decides season, weather, soil and what can be built on a tile: the land it is on, or COMMON. */
export const soilAt = (x, y) => isPlain(x, y) ? COMMON : landAt(x, y);
/** Whether the ground under a figure is right for it; the land it counts to has to be, too. */
export const soilSuits = f => { const t = TYPES[f.type], tiles = tilesOf(f); return !tiles.some(([x, y]) => freezes(f.type, soilAt(x, y))) && !(t.land && tiles.some(([x, y]) => isPlain(x, y))); };
/** For a figure that stands already: whether its land and the ground under it are right. Plants may stand on created ground beside the snow: they could be planted there before it was winter on it too. */
export const goodGround = (f, land) => { const t = TYPES[f.type]; return (!t.land || t.land === land.kind) && (!t.mega || Boolean(land.shape)) && (soilSuits(f) || !t.land && tilesOf(f).every(([x, y]) => isMade(x, y))); };
export const FROZEN = land => tx`It is always winter on ${land.name}. Nothing grows here.`;
/** Whether some of the ground that was created at a land is like home. */
export const hasPlain = land => TILES.get(land).length > land.tiles.length && TILES.get(land).some(([x, y]) => isPlain(x, y));
export const labelOf = type => TYPES[type].label ?? type;
/** What really stands on the tile once this is built: a better road is laid as a Road of a higher level, over the old one too. */
export const laid = (type, level = 1) => TYPES[type].lays ? { type: 'Road', level: TYPES[type].lays } : { type, level };
/** What a figure is built as: a road of level 2 is a paved road. */
export const kindOf = f => f.type !== 'Road' || f.level < 2 ? f.type : f.level > 2 ? 'CartRoad' : 'PavedRoad';

// Who uses what: a building with a reach, and what everything it can use is worth to it now (0: nothing). The same for what stands near and for what comes by road.
// shared: users of a kind share a source. The order matters: a sawmill needs to know its wood before a carpenter can tell what it is worth.
export const USES = {
  Sawmill: { shared: true, worth: (g, f, o) => woodOf(o) },
  Mill: { shared: true, worth: (g, f, o) => o.type === 'Wheat' && alive(o) ? o.level : 0 },
  Farm: { worth: (g, f, o) => o.type === 'Walnut' ? (alive(o) ? truffleEarns(f, o) / farmEarns(f) : 0) : foodOf(g, o) },
  Carpenter: { shared: true, worth: (g, f, o) => o.type === 'Sawmill' ? g.woodsOf(o).size : 0 },
  Weaver: { shared: true, worth: (g, f, o) => o.type === 'Farm' ? g.sheepOf(o) : 0 },
  ShepherdHut: { shared: true, worth: (g, f, o) => o.type === 'Farm' ? g.sheepOf(o) : 0 },
  Glassworks: { shared: true, worth: (g, f, o) => o.type === 'Sawmill' && g.woodsOf(o).size ? 1 : 0 },
};
export const USERS = Object.keys(USES);
// Everything that takes part in it.
export const TRADED = new Set([...USERS, ...Object.keys(QUALITY), 'Nursery', 'Wheat', 'Pasture', 'Clover']);
/** What a level unlocks beyond better numbers, or ''. path: the way that was chosen at level 4. choosing: whether there is a choice at all; without one the first way is what comes. */
export const perkOf = (type, level, path, choosing = true) => {
  const { paths, perks } = TYPES[type], way = level === 4 && (paths?.find(p => p.id === path) ?? (choosing ? null : paths?.[0]));
  return way ? `${tr(way.name)}. ${tr(way.text)}` : level === 4 && paths ? tx`You choose: ${paths[0].name.toLowerCase()} or ${paths[1].name.toLowerCase()}.` : perks?.[level] ?? '';
};

export const GOODS = Object.keys(TYPES).filter(t => !isSea(t)).map(t => TYPES[t].good).filter(Boolean);
/** What only one of the rivals has. Markets, ships and goals do not count it as a kind of goods. */
export const FOREIGN = { Spices: 'rosmere', Iron: 'ironholt' };
export const ALL_GOODS = [...GOODS, ...Object.keys(FOREIGN)];
/** What is only made in the open sea. It counts as a kind of goods where it is made; nobody else knows it, so merchants and rivals do not trade in it. */
export const SEA_GOODS = [...new Set(Object.keys(TYPES).filter(isSea).map(t => TYPES[t].good))].filter(g => g && !FOREIGN[g]);

// Whose work changes, wherever they stand, when one of these is built or raised. What is up to NEAR tiles away is always looked at.
export const NEAR = 3;
export const WATER = ['Well', 'Pond', 'Canal', 'Sprinkler'];
export const STIRS = {
  Sawmill: ['Sawmill'], Nursery: ['Nursery', 'Sawmill'], Mill: ['Mill'], Market: ['Market'], Library: ['Library'], Inn: ['Inn'], Well: ['Mill'], Pond: ['Mill'], Canal: ['Mill'], Sprinkler: ['Mill'],
  Lighthouse: ['Fishery', 'Pearlery'], GreatOak: [...Object.keys(QUALITY), 'House'], Carpenter: ['Carpenter'], Weaver: ['Weaver'], ShepherdHut: ['ShepherdHut'], Museum: ['Museum'], SledgeRun: ['SledgeRun'], Bathhouse: ['Bathhouse'], InstrumentMaker: ['InstrumentMaker'], Guildhall: Object.keys(TYPES).filter(t => TYPES[t].jobs || TYPES[t].harvests),
};
export const ALONG_ROADS = ['Granary', 'Market', 'Church', 'Library', 'Carpenter', 'SledgeRun'], FOR_PEOPLE = ['Market', 'Library', 'Cathedral', 'SledgeRun'];
const NAMES = { Wheat: 'wheat field', Cherry: 'cherry tree', Walnut: 'walnut tree', Clover: 'patch of clover', Wildflowers: 'patch of wildflowers', Heather: 'patch of heather' };
const PLURALS = { Glassworks: 'glassworks', Church: 'churches', LoveArch: 'love arches', Barracks: 'barracks', Clover: 'patches of clover', Wildflowers: 'patches of wildflowers', Heather: 'patches of heather' };
/** 'a house', '3 houses', '4 buildings' for a mix, '4 trees' for a mix of trees. */
export const countOf = figures => {
  const n = figures.length, type = kindOf(figures[0]), one = NAMES[type] ?? labelOf(type).toLowerCase();
  if (n === 1) return `${/^[aeiou]/.test(one) ? 'an' : 'a'} ${one}`;
  return `${n} ${figures.every(f => kindOf(f) === type) ? PLURALS[type] ?? (one + 's').replace(/ys$/, 'ies') : figures.every(isTree) ? 'trees' : 'buildings'}`;
};

/** At most GLANCE of many places, evenly spread over the lands; few places stay as they are. Trying one takes about a millisecond, and a dozen islands have hundreds. */
const GLANCE = 40;
export const glance = places => places.length <= 2 * GLANCE ? places : Array.from({ length: GLANCE }, (_, i) => places[Math.floor((i + 0.5) * places.length / GLANCE)]);
