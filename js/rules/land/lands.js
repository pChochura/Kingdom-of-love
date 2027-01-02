// The land of a kingdom: where every island lies, and the goals that fit it. Which map it is stands in the save as `start`; without one it is the classic map.
// A save holds only the id and the seed. So whatever landsFor() makes of them must stay the same for ever, or old kingdoms would find themselves in the sea:
// never change the order of anything random here, a size, a place or a list of names. A new kind of map gets a new id.
import { SIDES, rngOf, makeShape, readShape, writeShape } from './shapes.js';
import { STORMWATCH, LANDING, TILES as STORM_TILES } from './storm-map.js';

/** The ways to begin. */
export const STARTS = [
  { id: 'classic', name: 'Classic', text: 'A good home, and an island on three sides.' },
  { id: 'isle', name: 'Small isle', text: 'Little land and lower goals: a shorter game with a crown of its own.' },
  { id: 'scattered', name: 'Scattered islands', text: 'A small home among eight small islands. Ships sail early here.' },
  { id: 'great', name: 'Great land', text: 'One big home. The islands are few and tiny.' },
  { id: 'winter', name: 'Long winters', text: 'The classic land, but winter lasts twice as long.' },
  { id: 'random', name: 'Random', text: 'Land that nobody has seen before.' },
];
// What is special about an island. Names: enough of each for the most that one map can have.
const KINDS = {
  rich: { text: 'Rich soil. Plants never age here, and grapes grow.', names: ['Greenholm', 'Clovermead', 'Fernhill', 'Honeydew', 'Applewick', 'Vinemoor'] },
  rock: { text: 'Bare rock. A quarry finds stone here.', names: ['Stonehook', 'Greyfell', 'Flintrock', 'Slatehorn', 'Boulder Isle', 'Ravenscar'] },
  coral: { text: 'Warm shallows. Divers find pearls here.', names: ['Coral Cay', 'Pearl Reef', 'Shell Bank', 'Starfish Key', 'Mermaid Rock', 'Turtle Cay'] },
  plain: { text: 'A green meadow with room for homes.', names: ['Gull Island', 'Windmere', 'Larkmoor', 'Sandy Nook', 'Maple Isle', 'Castaway Isle', 'Moonlit Isle', 'Swan Island', 'Lantern Isle', 'Hazel Point', 'Otter Isle', 'Bluebell Isle'] },
  storm: { text: 'The island of the Storm Queen. Nobody settles here: it has to be won.', names: [] }, // see placeStormwatch
  // Only in the open sea.
  volcano: { text: 'A sleeping volcano. Glass and iron are made here.', names: ['Emberfell', 'Cinder Peak', 'Ashmoor', 'Smoky Rock', 'Lava Isle', 'Firefly Peak', 'Copper Peak', 'Sleeping Giant'] },
  ruins: { text: 'Old walls that nobody remembers. The ground hides old things.', names: ['Lost Harbour', 'Old Pillars', 'Ivy Walls', 'Forgotten Isle', 'Marble Bay', 'Echo Isle', 'Mosaic Isle', 'Silent Stones'] },
  springs: { text: 'Hot springs. Winter never comes here.', names: ['Misty Pools', 'Kettle Isle', 'Lotus Isle', 'Bubbling Bay', 'Jasmine Isle', 'Warmwater', 'Pearl Mist', 'Steamy Hollow'] },
  forest: { text: 'An old forest. Nobody may fell its ancient trees.', names: ['Elderwood', 'Owl Island', 'Mossy Hollow', 'Whispering Wood', 'Greenshade', 'Acorn Isle', 'Deepwood', 'Hollow Oak'] },
  snowy: { text: 'It is always winter here. Nothing grows, but warm homes are cosy.', names: ['Frostholm', 'Snowcap', 'Icicle Isle', 'Winterwick', 'Polar Rock', 'White Haven', 'Northern Light', 'Penguin Isle'] },
};
/** What stands on an island of a kind before anybody comes: a crater of 2 by 2 tiles, or old walls, a hot spring or ancient trees of one tile each. See TYPES. */
export const STANDS = {
  volcano: 'Crater', ruins: 'OldWall',
  springs: 'HotSpring',
  forest: 'AncientTree',
};
/** Kinds with one of these and no more. */
const SINGLE = ['volcano', 'springs'];
/** The kinds of islands that only the open sea has, with something of their own to build. */
export const SEA_KINDS = new Set([
  ...Object.keys(STANDS),
  'snowy',
]);
/** The season that never ends on an island of a kind. Everywhere else the calendar decides, see Kingdom.seasonAt(). */
export const ALWAYS = { snowy: 'winter' };

// Names for the islands of the open sea, on top of those above that a map has not used.
const MORE_NAMES = ['Driftwood Isle', 'Heron Island', 'Willow Isle', 'Foxglove Isle', 'Seal Rock', 'Thyme Island', 'Cloudberry Isle', 'Puffin Island', 'Amber Isle', 'Rowan Isle', 'Dolphin Island', 'Evening Isle',
  'Lavender Isle', 'Juniper Isle', 'Pebble Isle', 'Curlew Island', 'Sunrise Isle', 'Whale Rock', 'Hedgehog Isle', 'Poppy Isle', 'Birch Island', 'Kite Island', 'Tern Island', 'Bramble Isle', 'Coral Moon', 'Harvest Isle', 'Snowdrop Isle', 'Fiddler Isle'];

/** Tiles are counted from the first tile of the classic home, so the middle of every home is this one. The centre of the 3D world lies there too. */
const MIDDLE = 7;
const homeOf = size => ({ name: 'Home', x: MIDDLE - (size - 1) / 2, y: MIDDLE - (size - 1) / 2, size });
/** An island. Its landing is in the middle of the side that faces home, unless one is given. */
function island(kind, name, x, y, size, landing = landingOf({ x, y, size })) { return { name, x, y, size, landing, kind, text: KINDS[kind].text }; }
function landingOf({ x, y, size }) {
  const half = Math.floor(size / 2), dx = x + half - MIDDLE, dy = y + half - MIDDLE;
  return Math.abs(dx) >= Math.abs(dy) ? { x: dx > 0 ? x : x + size - 1, y: y + half } : { x: x + half, y: dy > 0 ? y : y + size - 1 };
}
// Home of the rivals. Nobody can settle these; see rivals.js.
const rosmere = (x, y) => ({ name: 'Rosmere', x, y, size: 9, landing: { x, y: y + 4 }, rival: 'rosmere', text: 'Merchants with full purses.' });
const ironholt = (x, y) => ({ name: 'Ironholt', x, y, size: 9, landing: { x: x + 8, y: y + 4 }, rival: 'ironholt', text: 'Soldiers with sharp swords.' });

const CLASSIC = [homeOf(15), island('rich', 'Greenholm', 25, 0, 7), { ...island('rock', 'Stonehook', -16, -2, 6), text: 'Bare rock. The only place for a quarry.' }, island('coral', 'Coral Cay', 8, -16, 5), rosmere(43, -19), ironholt(-37, -23)];
const FIXED = {
  classic: CLASSIC, winter: CLASSIC,
  isle: [homeOf(11), island('rich', 'Clovermead', 23, 4, 5), island('rock', 'Greyfell', -12, 1, 4), island('coral', 'Pearl Reef', 6, -12, 4), rosmere(39, -16), ironholt(-33, -20)],
  scattered: [homeOf(9), island('rich', 'Fernhill', 22, 2, 5), island('rock', 'Flintrock', -12, 7, 5), island('coral', 'Shell Bank', 5, -11, 4),
    island('plain', 'Gull Island', -9, -7, 5), island('plain', 'Swan Island', 18, -11, 4), island('plain', 'Sandy Nook', 25, 14, 4), island('plain', 'Otter Isle', -8, 21, 3), island('plain', 'Lantern Isle', 33, -5, 3), rosmere(44, -23), ironholt(-34, -19)],
  great: [homeOf(19), island('rich', 'Applewick', 27, 4, 4), island('rock', 'Slatehorn', -16, 1, 4), island('coral', 'Turtle Cay', 6, -15, 3), rosmere(45, -19), ironholt(-40, -23)],
};

// ---------- random land ----------
export const SEEDS = 32 ** 4;
const LETTERS = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // none that look alike
/** The seed of a random map as four letters, to tell somebody. */
export const codeOf = seed => [15, 10, 5, 0].map(bits => LETTERS[seed >> bits & 31]).join('');
/** The seed of a code somebody typed, or null. */
export function seedOf(code) {
  const at = [...String(code).toUpperCase().replace(/[\s-]/g, '')].map(c => LETTERS.indexOf(c));
  return at.length === 4 && !at.includes(-1) ? at.reduce((n, i) => n * 32 + i) : null;
}

const MOST_LAND = 409; // tiles of home and islands together: with the rivals 15% more than on the classic map
const WEST = -42, EAST = 57, NORTH = -30, SOUTH = 31; // no land beyond
/** How far the shore reaches out at most. */
const shoreOf = l => l.name === 'Home' ? 4 : l.size <= 4 ? 2.2 : 2.8;
/** In front of home a small boat goes round. */
const BOATING = { x: 2, y: 21, w: 19, h: 7 };
function gap(a, b) {
  const dx = Math.max(a.x - b.x - (b.w ?? b.size), b.x - a.x - (a.w ?? a.size), 0), dy = Math.max(a.y - b.y - (b.h ?? b.size), b.y - a.y - (a.h ?? a.size), 0);
  return Math.sqrt(dx * dx + dy * dy);
}
/** Whether ships pass between this shore and all others, and an army has room off the town of a rival. */
const clear = (l, others) => gap(l, BOATING) >= 4 && others.every(o => gap(l, o) >= shoreOf(l) + shoreOf(o) + (o.rival ? 5 : 3));
/** Whether a land of the map can lie here. */
const fits = (l, others) => l.x >= WEST && l.y >= NORTH && l.x + l.size <= EAST && l.y + l.size <= SOUTH && clear(l, others);

function randomLands(seed) {
  const rng = rngOf(seed), int = (lo, hi) => lo + Math.floor(rng() * (hi - lo + 1)), draw = list => list.splice(int(0, list.length - 1), 1)[0];
  const home = homeOf([9, 11, 13, 13, 15, 15, 17][int(0, 6)]), count = int(3, 8), left = MOST_LAND - home.size ** 2;
  const want = Math.min(left, Math.max(count * 14, int(230, MOST_LAND) - home.size ** 2)), shares = Array.from({ length: count }, () => 0.5 + rng()), sum = shares.reduce((a, b) => a + b);
  // Every map has one of each special kind, large enough to be of use.
  const sizes = shares.map((s, i) => Math.min(10, Math.max(i < 3 ? 4 : 3, Math.round(Math.sqrt(want * s / sum)))));
  while (sizes.reduce((n, s) => n + s * s, 0) > left) sizes[sizes.lastIndexOf(Math.max(...sizes))]--;
  const kinds = sizes.map((_, i) => ['rich', 'rock', 'coral'][i] ?? (rng() < 0.6 ? 'plain' : ['rich', 'rock', 'coral'][int(0, 2)]));
  const names = Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [k, [...v.names]])), islands = [];
  // The rivals first, on either side, far enough out that every island finds a place between them and home.
  const swap = rng() < 0.5, towns = [rosmere, ironholt].map((town, i) => {
    const east = (i === 0) !== swap, far = int(22, 28), l = town(east ? home.x + home.size + far : home.x - far - 9, int(NORTH, 8));
    l.landing.x = east ? l.x : l.x + 8;
    return l;
  });
  const placed = [home, ...towns];
  for (const i of sizes.map((_, i) => i).sort((a, b) => sizes[b] - sizes[a] || a - b)) { // the large ones while there is room
    const size = sizes[i], name = draw(names[kinds[i]]);
    for (let k = 0; k < (i < 3 ? 900 : 340); k++) { // one too many is left out before it lies beyond the rivals
      const reach = 11 + Math.floor(k / 20), l = { name, size, x: int(home.x - reach - size, home.x + home.size + reach), y: int(home.y - reach - size, home.y + home.size + reach) };
      if (gap(l, home) > reach || !fits(l, placed)) continue;
      placed.push(l); islands[i] = island(kinds[i], name, l.x, l.y, size);
      break;
    }
  }
  return [home, ...islands.filter(Boolean), ...towns];
}

/** Where the old kingdom lies, for those who have one: the open sea closest to home. South of every island there is always room. */
function oldLand(lands) {
  let best = null, least = Infinity;
  for (let y = NORTH - 10; y <= SOUTH + 10; y++) for (let x = WEST; x <= EAST - 15; x++) {
    const l = { name: 'Old Kingdom', x, y, size: 15, w: 15, h: 15, old: true, text: 'Where your people came from.' }, far = gap(l, lands[0]);
    if (far >= 20 && far < least && gap(l, BOATING) >= 4 && lands.every(o => gap(l, o) >= shoreOf(l) + shoreOf(o) + 4)) { best = l; least = far; }
  }
  return best;
}

// ---------- goals ----------
const five = n => Math.round(n / 5) * 5;
/** What the ranks ask for on this land: one entry for each of RANKS. */
function goalsOf(id, lands) {
  const islands = lands.filter(l => l.kind), n = islands.length, all = lands.reduce((sum, l) => sum + (l.rival ? 0 : l.size ** 2), 0) / 335; // of the classic land
  const share = all > 1 ? 1 + (all - 1) / 3 : all; // on more land people are not made happy any sooner
  // The towns of rivals count for the last two when they join, and they are the same size everywhere.
  const goals = [{ population: five(40 + 40 * share) }, { population: five(140 * (0.2 + 0.8 * share)), islands: n < 4 ? n : Math.ceil(n * 0.6) }, { population: five(280 * (0.2 + 0.8 * share)), islands: n < 4 ? n : Math.ceil(n * 0.75) }];
  if (id === 'isle') [50, 80, 130].forEach((population, i) => Object.assign(goals[i], { population }, i === 2 && { name: 'Pearl Crown', rivals: 1 }));
  if (id === 'scattered') [4, 5].forEach((islands, i) => { goals[i + 1].islands = islands; }); // every one of them takes a ship for good
  return [{}, id === 'scattered' ? { early: ['Harbour'] } : {}, {}, {}, ...goals];
}
/** What settling costs, for one island after the other. Many small islands are not as dear as three large ones. */
function pricesOf(id, lands) {
  const islands = lands.filter(l => l.kind), n = islands.length;
  if (id === 'scattered') return [150, 250, 400, 600, 900, 1300, 1800, 2500];
  if (n < 4) return [400, 2000, 6000];
  const last = Math.min(6000, 160 * islands.reduce((sum, l) => sum + l.size ** 2, 0) / n);
  return islands.map((_, i) => Math.round(400 * (last / 400) ** (i / (n - 1)) / 50) * 50);
}

/** Everything about a start: { lands, ranks: what to change in RANKS, seasons: days of each, settle: prices }. The same start always gives the same. */
export function landsFor(start) {
  const { id, seed = 0, old } = goodStart(start) ? start ?? { id: 'classic' } : bad(), lands = (id === 'random' ? randomLands(seed) : FIXED[id]).map(l => ({ ...l, w: l.size, h: l.size, ...(l.landing && { landing: { ...l.landing } }) }));
  const ranks = goalsOf(id, lands), settle = pricesOf(id, lands);
  if (old) lands.push(oldLand(lands));
  return { lands, ranks, settle, seasons: { spring: 10, summer: 10, autumn: 10, winter: id === 'winter' ? 20 : 10 } };
}
const bad = () => { throw new Error('Unreadable save'); };
/** Whether this can stand in a save. */
export const goodStart = s => s === undefined || s === null || typeof s === 'object' && STARTS.some(o => o.id === s.id) && Object.keys(s).every(k => ['id', 'seed', 'old'].includes(k))
  && (s.id === 'random' ? Number.isInteger(s.seed) && s.seed >= 0 && s.seed < SEEDS : s.seed === undefined) && (s.old === undefined || s.old === true);
/** A start as it stands in a save: null for the plain classic map, which older saves know nothing about. */
const plainStart = s => !s || s.id === 'classic' && !s.old ? null : { id: s.id, ...(s.id === 'random' && { seed: s.seed }), ...(s.old && { old: true }) };
export const sameStart = (a, b) => JSON.stringify(plainStart(a)) === JSON.stringify(plainStart(b));

// ---------- islands of the open sea ----------
// A kingdom can own more islands than its map has. They come during play, in any outline (see shapes.js), and stand in the save as `islands`, each one a record
// { kind, name, x, y, shape, landing, stands? }: shape as in shapes.js, x, y the corner of the box around it, landing: [x, y] counted from there. stands: where what is in
// STANDS stood when the island came, [[x, y]] counted the same way. So an island stays as it was offered whatever becomes of the code that made it. They follow after all land of the map, in the order they came.
const EDGE = 116, OUT = 14, APART = 4, STORMY = 10; // no island beyond so many tiles, nor so close to home; and the least water between two boxes that a save may have; and around Stormwatch
export const goodName = n => typeof n === 'string' && n.length <= 30 && /^\p{L}+(['’ -]\p{L}+)*$/u.test(n);
/** Whether `stands` can be true for an island of this kind: [[x, y]], all of it on land and nothing on the landing. */
export function goodStands(kind, stands, tiles, landing) {
  if (!Object.hasOwn(STANDS, kind)) return stands === undefined;
  const crater = kind === 'volcano', land = new Set(tiles.map(String)), used = new Set(landing && [String(landing)]);
  return Array.isArray(stands) && (SINGLE.includes(kind) ? stands.length === 1 : stands.length > 0 && stands.length < 30) && stands.every(s => Array.isArray(s) && s.length === 2 && s.every(Number.isInteger)
    && (crater ? [[0, 0], [1, 0], [0, 1], [1, 1]] : [[0, 0]]).every(([i, j]) => { const t = String([s[0] + i, s[1] + j]); return land.has(t) && !used.has(t) && used.add(t); }));
}
/** The land of a good record or offer. Without a place it lies in the middle, where home is: to look at it. */
export function landOf({ kind, name, shape, stands, x, y }) {
  const s = readShape(shape); x ??= MIDDLE - Math.floor(s.w / 2); y ??= MIDDLE - Math.floor(s.h / 2);
  return { name, kind, x, y, w: s.w, h: s.h, shape, ...(stands && { stands: stands.map(([i, j]) => [i, j]) }), tiles: s.tiles.map(([i, j]) => [x + i, y + j]) };
}
/** The land that a record stands for; null when there is something wrong with it. others: all land so far. */
function openLand(record, others) {
  const { kind, name, x, y, shape, landing, stands } = record ?? {}, s = readShape(shape), whole = n => Number.isInteger(n) && Math.abs(n) <= EDGE;
  if (!s || typeof kind !== 'string' || !Object.hasOwn(KINDS, kind) || !goodName(name) || !whole(x) || !whole(y) || !whole(x + s.w) || !whole(y + s.h) || !Array.isArray(landing) || landing.length !== 2
    || !s.tiles.some(([i, j]) => i === landing[0] && j === landing[1]) || !goodStands(kind, stands, s.tiles, landing)) return null;
  const l = { ...landOf(record), landing: { x: x + landing[0], y: y + landing[1] }, text: KINDS[kind].text };
  if ((kind === 'storm' || name === STORMWATCH) && (kind !== 'storm' || name !== STORMWATCH || shape !== STORM_SHAPE || String(landing) !== String(LANDING))) return null; // always the same island
  if (name === 'Old Kingdom' || others.some(o => o.name === name || gap(l, o) < APART)) return null;
  return shoresOf(l).has(tileOf(l.landing.x, l.landing.y)) ? l : null;
}
/** Names that an island of this kind can still get. taken: names that are given away already. */
export const freeNames = (kind, taken = []) => { const free = list => list.filter(n => !taken.includes(n) && !LANDS.some(l => l.name === n)), own = free(KINDS[kind].names); return own.length && kind !== 'plain' ? own : [...own, ...free(MORE_NAMES)]; };
/** The tiles at the shore of a shape that has no place yet, from readShape(). */
export const shoreTiles = s => { const shores = shoresOf({ x: 0, y: 0, w: s.w, h: s.h, tiles: s.tiles }); return s.tiles.filter(([x, y]) => shores.has(tileOf(x, y))); };
/** What an island is before it has a place: { kind, name, shape }. outline: one of OUTLINES. The seed decides the shape. Without a name it gets the first one that no land has, nor anybody in `taken`. */
export const designIsland = ({ kind = 'plain', outline, tiles, seed, taken = [], name = freeNames(kind, taken)[0] }) => ({ kind, name, shape: makeShape(outline, tiles, seed) });
/**
 * The record of an island with a place in the open sea: the one closest to home where ships still pass on every side. null when there is no room left, or no name.
 * x, y: a place of its own instead. coming: records of islands that are on their way, so that it keeps clear of them. Nothing changes yet: that is up to useStart().
 */
export function placeIsland({ kind, name, shape, stands, x, y }, coming = []) {
  const s = readShape(shape), [home] = LANDS, lands = [...LANDS]; for (const o of coming) lands.push(openLand(o, lands) ?? bad());
  if (!s) return null;
  if (x === undefined) {
    let least = Infinity; const ground = [...madeOn].map(k => ({ x: k % WIDE - 128, y: Math.floor(k / WIDE) - 128, w: 1, h: 1 })), free = l => ground.every(o => gap(l, o) >= 8);
    for (let j = -EDGE; j + s.h <= EDGE; j++) for (let i = -EDGE; i + s.w <= EDGE; i++) {
      const l = { x: i, y: j, w: s.w, h: s.h }, far = (2 * i + s.w - 1 - 2 * MIDDLE) ** 2 + (2 * j + s.h - 1 - 2 * MIDDLE) ** 2; // twice the way from middle to middle
      if (far < least && gap(l, home) >= OUT && clear(l, lands) && free(l)) { least = far; x = i; y = j; }
    }
    if (x === undefined) return null;
  }
  const record = { kind, name, x, y, shape, landing: landingOn({ x, y, w: s.w, h: s.h, tiles: s.tiles.map(([i, j]) => [x + i, y + j]) }, stands && blocked(kind, stands)), ...(stands && { stands }) };
  return openLand(record, lands) && record;
}
const STORM_SHAPE = writeShape(STORM_TILES), FAR_NORTH = -66; // how far north of home its first row lies
/** The record of Stormwatch, at the northern edge of the open sea. It keeps away from the land that is there already, and later islands keep away from it. coming: as in placeIsland(). */
export function placeStormwatch(coming = []) {
  const { w, h } = readShape(STORM_SHAPE), lands = [...LANDS]; for (const o of coming) lands.push(openLand(o, lands) ?? bad());
  for (let y = FAR_NORTH; y >= -EDGE; y--) for (let k = 0; k <= EDGE; k++) { // straight ahead, else a little to the side, else further out
    const x = MIDDLE - (w >> 1) + (k % 2 ? -1 : 1) * Math.ceil(k / 2);
    if (lands.every(l => gap({ x, y, w, h }, l) >= STORMY)) return { kind: 'storm', name: STORMWATCH, x, y, shape: STORM_SHAPE, landing: [...LANDING] };
  }
  return null;
}
/** The tiles that `stands` covers, as text. */
const blocked = (kind, stands) => new Set(stands.flatMap(([i, j]) => (kind === 'volcano' ? [[0, 0], [1, 0], [0, 1], [1, 1]] : [[0, 0]]).map(([a, b]) => String([i + a, j + b]))));
/** The tile closest to home from where the open sea can be seen: no bay, so that every ship finds in. taken: tiles it cannot be, counted from the corner. */
function landingOn(l, taken) {
  const land = new Set(l.tiles.map(([x, y]) => tileOf(x, y))), free = ([x, y, dx, dy]) => { for (let k = 1; k < 30; k++) if (land.has(tileOf(x + dx * k, y + dy * k))) return false; return true; };
  const shores = shoresOf(l), far = ([x, y]) => (x - MIDDLE) ** 2 + (y - MIDDLE) ** 2;
  const able = l.tiles.filter(([x, y]) => !taken?.has(String([x - l.x, y - l.y])) && (shores.get(tileOf(x, y)) ?? []).some(([dx, dy]) => free([x, y, dx, dy]))), [x, y] = able.reduce((a, b) => far(b) < far(a) ? b : a);
  return [x - l.x, y - l.y];
}

// ---------- the land in use ----------
// These stay the same arrays for ever; useStart() fills them anew. An island that comes during play is added at the end, and what is there already stays the same object.
/**
 * All land, in one grid of tiles. Home is first; the islands open up once a ship brings settlers to their landing. kind: rich, rock, coral or plain, in the open sea also one of SEA_KINDS or storm. x, y, w, h: the box around it.
 * Land of the map is square, with a `size`; an island of the open sea has a `shape` instead, and not every tile of its box belongs to it: ask TILES or landAt().
 */
export const LANDS = [];
/** What the player can settle. */
export const ISLANDS = [];
/** Every tile of a land, as [x, y]: those it always had, l.tiles, and the ground that was created there. */
export const TILES = new Map();
const WIDE = 256, grid = new Uint8Array(WIDE * WIDE); // number of the land on every tile, from 1
export const landAt = (x, y) => x < -128 || x > 127 ? undefined : LANDS[grid[tileOf(x, y)] - 1];
const tileOf = (x, y) => (y + 128) * WIDE + x + 128;
const INLAND = [], shores = new Map(); // tile -> its sides
/** Which sides of a tile face the sea, as [dx, dy]. Water that no boat can get to, such as in the middle of a ring, is no sea. */
export const shoreSides = (x, y) => shores.get(tileOf(x, y)) ?? INLAND;
/** The same for every tile at the shore of a land: Map of tileOf() -> sides. A boat takes three by three tiles of water, all the way from outside, and has to touch the water beside the tile: straight ahead or half to the side, as on the steps of a stair. */
function shoresOf(l) {
  const land = new Set(l.tiles.map(([x, y]) => tileOf(x, y))), wet = (x, y) => { for (let j = y - 1; j <= y + 1; j++) for (let i = x - 1; i <= x + 1; i++) if (land.has(tileOf(i, j))) return false; return true; };
  const way = [[l.x - 3, l.y - 3]], open = new Set([tileOf(l.x - 3, l.y - 3)]);
  for (const [x, y] of way) for (const [dx, dy] of SIDES) {
    const i = x + dx, j = y + dy;
    if (i < l.x - 3 || j < l.y - 3 || i > l.x + l.w + 2 || j > l.y + l.h + 2 || open.has(tileOf(i, j)) || !wet(i, j)) continue;
    open.add(tileOf(i, j)); way.push([i, j]);
  }
  const all = new Map();
  const boat = (x, y, dx, dy) => [0, 1, -1].some(k => open.has(tileOf(x + 2 * dx + k * dy, y + 2 * dy + k * dx)));
  for (const [x, y] of l.tiles) { const sides = SIDES.filter(([dx, dy]) => !land.has(tileOf(x + dx, y + dy)) && boat(x, y, dx, dy)); if (sides.length) all.set(tileOf(x, y), sides); }
  return all;
}

// ---------- created ground ----------
// Ground that the player had made in the sea, one tile after the other, each beside its land. In a save it is `ground`: { name of a land: [x, y, x, y, ...] }. It counts to that land,
// and up to BORDER tiles from what it always had it is just like it: soil, season, weather and what can be built. Further out it is like home. Lands may grow together; each keeps its name and its tiles.
let made = {}; const madeOn = new Set(), plainOn = new Set(); // plainOn: those of them beyond the border
/** Whether a tile is created ground. */
export const isMade = (x, y) => madeOn.has(tileOf(x, y));
/** Whether a tile is created ground that is like home, whichever land it counts to. */
export const isPlain = (x, y) => plainOn.has(tileOf(x, y));
/** So many tiles around what an island always had reaches the border inside which created ground is like the island. */
export const BORDER = 3;
/** Whether a land has such a border: all but home, where there is nothing to tell apart. */
export const hasBorder = l => Boolean(l.kind ?? l.rival);
/** Whether a tile lies inside the border of this land. */
export const inBorder = (l, x, y) => hasBorder(l) && x >= l.x - BORDER && y >= l.y - BORDER && x < l.x + l.w + BORDER && y < l.y + l.h + BORDER && l.tiles.some(([i, j]) => Math.abs(i - x) <= BORDER && Math.abs(j - y) <= BORDER);
/** Every tile inside the border of a land, its own among them, as [x, y]. */
export function borderOf(l) {
  const out = [];
  for (let y = l.y - BORDER; y < l.y + l.h + BORDER; y++) for (let x = l.x - BORDER; x < l.x + l.w + BORDER; x++) if (inBorder(l, x, y)) out.push([x, y]);
  return out;
}
/** The created ground in use, as in a save. */
export const groundNow = () => Object.fromEntries(Object.entries(made).map(([name, at]) => [name, [...at]]));
/** The same with more tiles: [{ x, y, land }], land: its name. */
export function moreGround(ground, tiles) {
  const all = Object.fromEntries(Object.entries(ground).map(([name, at]) => [name, [...at]]));
  for (const { x, y, land } of tiles) (all[land] ??= []).push(x, y);
  return all;
}
export const inReach = (x, y) => Math.abs(x) <= EDGE && Math.abs(y) <= EDGE;
const tilesOfLand = l => l.tiles ??= Array.from({ length: l.size ** 2 }, (_, i) => [l.x + i % l.size, l.y + Math.floor(i / l.size)]);
/** What a save says about created ground, not trusted: land -> [[x, y]]. Every tile has to touch its land, or one of those before it. */
function readGround(ground, lands) {
  const out = new Map(); if (typeof ground !== 'object' || ground === null || Array.isArray(ground)) bad();
  const names = Object.keys(ground); if (!names.length) return out;
  const owner = new Map(lands.flatMap(l => tilesOfLand(l).map(([x, y]) => [tileOf(x, y), l])));
  for (const name of names) {
    const l = lands.find(o => o.name === name && !o.old), at = ground[name], tiles = [];
    if (!l || !Array.isArray(at) || !at.length || at.length % 2 || at.length > 2 * MOST_GROUND) bad();
    for (let i = 0; i < at.length; i += 2) {
      const x = at[i], y = at[i + 1];
      if (!Number.isInteger(x) || !Number.isInteger(y) || !inReach(x, y) || owner.has(tileOf(x, y)) || !SIDES.some(([dx, dy]) => owner.get(tileOf(x + dx, y + dy)) === l)) bad();
      owner.set(tileOf(x, y), l); tiles.push([x, y]);
    }
    out.set(l, tiles);
  }
  return out;
}
const MOST_GROUND = 20000; // more than anybody can pay for: only so that no save is without end
/** The shore of all land together, once some of it was created: islands may have grown into each other. more: tiles to add, [{ x, y }]. The same as shoresOf(). */
export function shoresWith(more = []) {
  const tiles = [...TILES.values()].flat().concat(more.map(({ x, y }) => [x, y])); let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of tiles) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const all = shoresOf({ x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, tiles });
  return { all, sides: (x, y) => all.get(tileOf(x, y)) ?? INLAND };
}
/** Lands that have grown together: land -> the first of them, for every land that touches another. */
const MASS = new Map();
/** The box around all tiles of a land, created ground too: { x, y, w, h }. */
export function boxOf(l) {
  const { x, y, w, h } = l; if (TILES.get(l).length === l.tiles.length) return { x, y, w, h };
  let x0 = x, y0 = y, x1 = x + w, y1 = y + h;
  for (const [i, j] of TILES.get(l)) { x0 = Math.min(x0, i); y0 = Math.min(y0, j); x1 = Math.max(x1, i + 1); y1 = Math.max(y1, j + 1); }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
/** The first land of all that hang together with this one: itself, as long as it is an island. */
export const massOf = l => MASS.get(l) ?? l;
/** The same for a tile. */
export const massAt = (x, y) => { const l = landAt(x, y); return l && massOf(l); };
function findMasses() {
  MASS.clear(); if (!madeOn.size) return;
  for (const l of LANDS) {
    if (MASS.has(l)) continue;
    const all = [l]; MASS.set(l, l);
    for (const o of all) for (const [x, y] of TILES.get(o)) for (const [dx, dy] of SIDES) { const n = landAt(x + dx, y + dy); if (n && !MASS.has(n)) { MASS.set(n, l); all.push(n); } }
    if (all.length < 2) MASS.delete(l);
  }
}

const known = new Map(), followers = []; // start -> its land: the same objects whenever it is used again
const reached = new Map(); // the same for the islands of the open sea, by their record
let current, extra = []; // as in a save
export const startNow = () => current;
/** The records of the islands of the open sea in use. */
export const islandsNow = () => extra.map(r => ({ ...r, landing: [...r.landing], ...(r.stands && { stands: r.stands.map(s => [...s]) }) }));
/** Calls back now and whenever another start is used, with what landsFor() gives. */
export function onStart(tell) { followers.push(tell); tell(known.get(JSON.stringify(current))); }
/**
 * Fills LANDS and everything that hangs on it for a start, and the islands of the open sea a kingdom owns: records as they stand in a save, not trusted.
 * ground: what was created, as in a save. Throws when something is wrong with any of it, and changes nothing then.
 */
export function useStart(start, islands = [], ground = {}) {
  if (!goodStart(start) || !Array.isArray(islands) || islands.length > 50) bad();
  const next = plainStart(start), key = JSON.stringify(next), same = current !== undefined && key === JSON.stringify(current);
  if (same && JSON.stringify(islands) === JSON.stringify(extra) && JSON.stringify(ground) === JSON.stringify(made)) return;
  if (!known.has(key)) known.set(key, landsFor(next));
  const all = known.get(key), lands = [...all.lands], records = [];
  for (const o of islands) {
    const l = openLand(o, lands) ?? bad(), record = { kind: l.kind, name: l.name, x: l.x, y: l.y, shape: l.shape, landing: [l.landing.x - l.x, l.landing.y - l.y], ...(l.stands && { stands: l.stands }) }, id = JSON.stringify(record);
    if (!reached.has(id)) reached.set(id, l);
    lands.push(reached.get(id)); records.push(record);
  }
  const own = readGround(ground, lands);
  current = next; extra = records; made = Object.fromEntries([...own].map(([l, tiles]) => [l.name, tiles.flat()]));
  LANDS.splice(0, LANDS.length, ...lands);
  ISLANDS.splice(0, ISLANDS.length, ...LANDS.filter(l => l.kind));
  TILES.clear(); grid.fill(0); shores.clear(); madeOn.clear(); plainOn.clear();
  LANDS.forEach((l, n) => {
    const more = own.get(l) ?? [];
    tilesOfLand(l); TILES.set(l, more.length ? [...tilesOfLand(l), ...more] : tilesOfLand(l));
    for (const [x, y] of TILES.get(l)) grid[tileOf(x, y)] = n + 1;
    for (const [x, y] of more) { madeOn.add(tileOf(x, y)); if (!inBorder(l, x, y)) plainOn.add(tileOf(x, y)); }
    if (!own.size) for (const [tile, sides] of l.shores ??= shoresOf(l)) shores.set(tile, sides);
  });
  if (own.size) for (const [tile, sides] of shoresWith().all) shores.set(tile, sides);
  findMasses();
  if (!same) for (const tell of followers) tell(all);
}
/** Does something that may use another start, and comes back to this one. */
export function apart(work) {
  const before = current, had = extra, ground = made;
  try { return work(); } finally { useStart(before, had, ground); }
}

useStart(null); // the classic map, until somebody says otherwise: saves/map.js for the page, and every Game for itself
