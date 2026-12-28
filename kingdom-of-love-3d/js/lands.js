// The land of a kingdom: where every island lies, and the goals that fit it. Which map it is stands in the save as `start`; without one it is the classic map.
// A save holds only the id and the seed. So whatever landsFor() makes of them must stay the same for ever, or old kingdoms would find themselves in the sea:
// never change the order of anything random here, a size, a place or a list of names. A new kind of map gets a new id.
import { visited } from './visit.js';

const SAVE = 'kingdom-of-love';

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
};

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
const shoreOf = l => l.name === 'Home' ? 4 : l.size > 4 ? 2.8 : 2.2;
/** In front of home a small boat goes round. */
const BOATING = { x: 2, y: 21, w: 19, h: 7 };
function gap(a, b) {
  const dx = Math.max(a.x - b.x - (b.w ?? b.size), b.x - a.x - (a.w ?? a.size), 0), dy = Math.max(a.y - b.y - (b.h ?? b.size), b.y - a.y - (a.h ?? a.size), 0);
  return Math.sqrt(dx * dx + dy * dy);
}
/** Whether a land can lie here: ships pass between any two shores, and an army has room off the town of a rival. */
const fits = (l, others) => l.x >= WEST && l.y >= NORTH && l.x + l.size <= EAST && l.y + l.size <= SOUTH && gap(l, BOATING) >= 4 && others.every(o => gap(l, o) >= shoreOf(l) + shoreOf(o) + (o.rival ? 5 : 3));

function randomLands(seed) {
  let state = Math.imul(seed + 1, 0x9e3779b1);
  const rng = () => { // whole numbers only, so that every browser gets the same land
    state = state + 0x6d2b79f5 | 0;
    let t = Math.imul(state ^ state >>> 15, 1 | state); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  const int = (lo, hi) => lo + Math.floor(rng() * (hi - lo + 1)), draw = list => list.splice(int(0, list.length - 1), 1)[0];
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
    const l = { name: 'Old Kingdom', x, y, size: 15, old: true, text: 'Where your people came from.' }, far = gap(l, lands[0]);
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
  const { id, seed = 0, old } = goodStart(start) ? start ?? { id: 'classic' } : bad(), lands = (id === 'random' ? randomLands(seed) : FIXED[id]).map(l => ({ ...l, ...(l.landing && { landing: { ...l.landing } }) }));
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

// ---------- the land in use ----------
// These stay the same arrays for ever; useStart() fills them anew. The scene is built once for what they hold when the page loads.
/** All land, in one grid of tiles. Home is first; the islands open up once a ship brings settlers to their landing. kind: rich, rock, coral or plain. */
export const LANDS = [];
/** What the player can settle. */
export const ISLANDS = [];
/** Every tile of a land, as [x, y]. */
export const TILES = new Map();
const WIDE = 256, grid = new Uint8Array(WIDE * WIDE); // number of the land on every tile, from 1
export const landAt = (x, y) => x < -128 || x > 127 ? undefined : LANDS[grid[(y + 128) * WIDE + x + 128] - 1];
const SIDES = [[-1, 0], [0, -1], [1, 0], [0, 1]];
/** Which sides of a tile face the sea, as [dx, dy]. */
export function shoreSides(x, y) {
  const l = landAt(x, y);
  return l ? SIDES.filter(([dx, dy]) => landAt(x + dx, y + dy) !== l) : [];
}

const known = new Map(), followers = []; // start -> its land: the same objects whenever it is used again
let current; // as in a save
export const startNow = () => current;
/** Calls back now and whenever another start is used, with what landsFor() gives. */
export function onStart(tell) { followers.push(tell); tell(known.get(JSON.stringify(current))); }
/** Fills LANDS and everything that hangs on it for a start. Throws when there is no such start, and changes nothing then. */
export function useStart(start) {
  if (!goodStart(start)) bad();
  const next = plainStart(start), key = JSON.stringify(next);
  if (current !== undefined && key === JSON.stringify(current)) return;
  if (!known.has(key)) known.set(key, landsFor(next));
  const all = known.get(key);
  current = next;
  LANDS.splice(0, LANDS.length, ...all.lands);
  ISLANDS.splice(0, ISLANDS.length, ...LANDS.filter(l => l.kind));
  TILES.clear(); grid.fill(0);
  LANDS.forEach((l, n) => {
    const tiles = Array.from({ length: l.size ** 2 }, (_, i) => [l.x + i % l.size, l.y + Math.floor(i / l.size)]);
    TILES.set(l, tiles);
    for (const [x, y] of tiles) grid[(y + 128) * WIDE + x + 128] = n + 1;
  });
  for (const tell of followers) tell(all);
}
/** Does something that may use another start, and comes back to this one. */
export function apart(work) {
  const before = current;
  try { return work(); } finally { useStart(before); }
}

/** The start of the kingdom this browser keeps, or of the one that is visited. Anything odd means the classic map; whether the rest can be read is up to Game. */
function kept() {
  try { const { start } = visited ? visited.save : JSON.parse(localStorage.getItem(SAVE)); return goodStart(start) ? start : null; } catch { return null; }
}
useStart(kept());
