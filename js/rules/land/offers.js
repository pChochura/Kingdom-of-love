// The islands of the open sea that are for sale: what is on offer, what it costs, and what of it a save may hold. Pure rules, no rendering. See "The open sea" in RULES.md.
import { LANDS, STANDS, freeNames, goodStands, goodName, placeIsland, shoreTiles } from './lands.js';
import { OUTLINES, makeShape, readShape, rngOf } from './shapes.js';

/** How many islands of the open sea one kingdom can have, and how many are for sale at a time. */
export const SEA_MOST = 30, SEA_OFFERS = 3;
/** The kinds for sale: least and most tiles. room: the building that must always fit, [w, h], either way round. */
const SIZES = { plain: { tiles: [20, 80] }, volcano: { tiles: [40, 80], room: [4, 4] }, ruins: { tiles: [25, 60], room: [1, 4] },
  springs: { tiles: [21, 35], room: [3, 3] },
  forest: { tiles: [35, 80], room: [3, 3] },
  snowy: { tiles: [25, 60], room: [3, 3] },
};
const LEFT = 12; // tiles that stay free on a special island beside its large building
export const isSpecial = kind => kind !== 'plain';
const SPECIAL = Object.keys(SIZES).filter(isSpecial);
const CRATER = [[0, 0], [1, 0], [0, 1], [1, 1]];
const keyOf = (x, y) => (y + 64) * 256 + x + 64;

/** The tiles taken by what stands on an island from the start, as numbers. */
const standing = (kind, stands = []) => new Set(stands.flatMap(([x, y]) => (kind === 'volcano' ? CRATER : [[0, 0]]).map(([i, j]) => keyOf(x + i, y + j))));
/** Every place where w by h tiles find room, as lists of tiles. */
function places(tiles, [w, h], taken) {
  const land = new Set(tiles.map(([x, y]) => keyOf(x, y))), out = [];
  for (const [i, j] of w === h ? [[w, h]] : [[w, h], [h, w]]) for (const [x, y] of tiles) {
    const all = Array.from({ length: i * j }, (_, n) => keyOf(x + n % i, y + Math.floor(n / i)));
    if (all.every(k => land.has(k) && !taken.has(k))) out.push(all);
  }
  return out;
}
/** Whether a building of this size fits, whichever tile at the shore becomes the landing. */
export function fitsOn({ kind, shape, stands }, size) {
  const s = readShape(shape), all = places(s.tiles, size, standing(kind, stands));
  return all.length > 0 && shoreTiles(s).every(([x, y]) => all.some(p => !p.includes(keyOf(x, y))));
}
/** Whether an island keeps what is promised of its kind: room for its large building, and enough beside it. */
function isRoomy(o) {
  const { room } = SIZES[o.kind];
  return !room || readShape(o.shape).tiles.length - standing(o.kind, o.stands).size - 1 - room[0] * room[1] >= LEFT && fitsOn(o, room);
}

/** Where the crater goes: as close to the middle as the large building leaves it. null when there is no room for both. */
function craterOf(shape) {
  const { tiles } = readShape(shape), land = new Set(tiles.map(([x, y]) => keyOf(x, y))), mid = i => tiles.reduce((n, t) => n + t[i], 0) / tiles.length - 0.5, [cx, cy] = [mid(0), mid(1)];
  const able = tiles.filter(([x, y]) => CRATER.every(([i, j]) => land.has(keyOf(x + i, y + j)))).sort((a, b) => Math.hypot(a[0] - cx, a[1] - cy) - Math.hypot(b[0] - cx, b[1] - cy));
  return able.map(at => [at]).find(stands => isRoomy({ kind: 'volcano', shape, stands })) ?? null;
}
/** Old walls: a few short rows, as if houses had stood there. */
function wallsOf(shape, rng) {
  const { tiles } = readShape(shape), land = new Set(tiles.map(([x, y]) => keyOf(x, y))), int = n => Math.floor(rng() * n), want = Math.min(8, 3 + Math.floor(tiles.length / 10)), stands = [], used = new Set();
  for (let again = 0; again < 40 && stands.length < want; again++) {
    const [x, y] = tiles[int(tiles.length)], across = int(2);
    for (let n = 0, long = 2 + int(2); n < long && stands.length < want; n++) {
      const i = x + (across ? n : 0), j = y + (across ? 0 : n);
      if (land.has(keyOf(i, j)) && !used.has(keyOf(i, j))) { used.add(keyOf(i, j)); stands.push([i, j]); }
    }
  }
  return stands;
}
/** Whether all tiles around what stands there hang together along their sides, so that a road gets everywhere: nobody can take these away. */
function isWhole({ kind, shape, stands }) {
  const taken = standing(kind, stands), left = new Set(readShape(shape).tiles.map(([x, y]) => keyOf(x, y)).filter(k => !taken.has(k))), way = [...left].slice(0, 1);
  for (const k of way) if (left.delete(k)) way.push(...[1, -1, 256, -256].map(d => k + d).filter(n => left.has(n)));
  return !left.size;
}
/** A hot spring: anywhere the large building leaves room for it. null when there is no such place. */
function springOf(shape, rng) {
  const left = [...readShape(shape).tiles];
  while (left.length) {
    const stands = left.splice(Math.floor(rng() * left.length), 1), o = { kind: 'springs', shape, stands };
    if (isRoomy(o) && isWhole(o)) return stands;
  }
  return null;
}
const GROVE = 3; // ancient trees that a great treehouse wants around it
/** Ancient trees: a grove around a place for the large building, the others anywhere. null when that does not work out, or would not with some landing. */
function treesOf(shape, rng) {
  const s = readShape(shape), { tiles } = s, all = places(tiles, SIZES.forest.room, new Set()), stands = [], draw = list => list.splice(Math.floor(rng() * list.length), 1)[0];
  if (!all.length) return null;
  const middle = all[Math.floor(rng() * all.length)], near = ([x, y], [corner]) => { const i = x + 64 - corner % 256, j = y + 64 - Math.floor(corner / 256); return i > -3 && i < 5 && j > -3 && j < 5; }; // up to 2 tiles away
  const free = tiles.filter(([x, y]) => !middle.includes(keyOf(x, y))), grove = free.filter(t => near(t, middle));
  while (stands.length < GROVE && grove.length) stands.push(draw(grove));
  const others = free.filter(t => !stands.includes(t)), want = Math.min(8, 2 + Math.floor(tiles.length / 10));
  while (stands.length < want) stands.push(draw(others));
  const o = { kind: 'forest', shape, stands }, good = places(tiles, SIZES.forest.room, standing('forest', stands)).filter(p => stands.filter(t => near(t, p)).length >= GROVE);
  return isRoomy(o) && isWhole(o) && shoreTiles(s).every(([x, y]) => good.some(p => !p.includes(keyOf(x, y)))) ? stands : null;
}
/** What stands on a special island from the start. */
const STAND = {
  volcano: craterOf, ruins: wallsOf,
  springs: springOf,
  forest: treesOf,
};
/** One island for sale: { kind, name, shape, stands? }; null when no name is left. */
function designOffer(kind, rng, taken) {
  const names = freeNames(kind, taken), int = (lo, hi) => lo + Math.floor(rng() * (hi - lo + 1)), name = names[int(0, names.length - 1)], [least, most] = SIZES[kind].tiles;
  if (!name) return null;
  for (;;) {
    const shape = makeShape(OUTLINES[int(0, OUTLINES.length - 1)], int(least, most), int(0, 1e6));
    if (kind === 'plain') return { kind, name, shape };
    if (!STANDS[kind]) { if (isRoomy({ kind, shape })) return { kind, name, shape }; continue; }
    const stands = STAND[kind](shape, rng);
    if (stands && isRoomy({ kind, shape, stands })) return { kind, name, shape, stands };
  }
}
/**
 * The offers with new ones in the free places, up to SEA_OFFERS. owned: the islands a kingdom has or has bought, as records. seed: of the kingdom; its own dice stay where they are.
 * The first three have a volcano among them. There is always an ordinary island, and always a special one.
 */
export function fillOffers(offers, owned, seed) {
  const out = [...offers], first = !offers.length && !owned.length;
  while (out.length < SEA_OFFERS) {
    const rng = rngOf((seed * 31 + owned.length * 7919 + out.length * 104729) % 2147483647), count = kind => [...out, ...owned].filter(o => o.kind === kind).length;
    // The special kind the player has seen least comes first.
    const roll = rng(), least = Math.min(...SPECIAL.map(count)), rare = SPECIAL.filter(k => count(k) === least), special = first && !out.length ? 'volcano' : rare[Math.floor(rng() * rare.length)];
    const kind = !out.some(o => isSpecial(o.kind)) ? special : !out.some(o => !isSpecial(o.kind)) || roll < 0.5 ? 'plain' : special;
    const offer = designOffer(kind, rng, [...out, ...owned].map(o => o.name));
    if (!offer) break;
    out.push(offer);
  }
  return out;
}

/** How many people the last rank asks for on the classic map: where it is fewer, prices are lower. */
export const CLASSIC = 280;
// Prices. FIRST: the first special island of 49 tiles on a map with the goals of the classic one.
const FIRST = 50000, USUAL = 49, PLAIN = 0.5, AFTER = { special: 1.5, plain: 1.35 }, STEEP = 12, LATER = 1.1; // STEEP: how many islands raise the price that much, every one after them only by LATER
/** What an island costs a kingdom that owns these already. people: how many the last rank asks for on this map: where the goals are low, so are the prices. */
export function priceOf(offer, owned, people) {
  const steep = owned.slice(0, STEEP), special = steep.filter(o => isSpecial(o.kind)).length, tiles = readShape(offer.shape).tiles.length;
  const price = FIRST * tiles / USUAL * AFTER.special ** special * AFTER.plain ** (steep.length - special) * LATER ** (owned.length - steep.length) * (isSpecial(offer.kind) ? 1 : PLAIN) * Math.min(1, people / CLASSIC);
  return Math.round(price / 500) * 500;
}

// ---- in a save, where nothing is trusted
const goodOffer = o => Boolean(o) && typeof o.kind === 'string' && Object.hasOwn(SIZES, o.kind) && goodName(o.name) && !LANDS.some(l => l.name === o.name) && (s => s && s.tiles.length >= 20 && s.tiles.length <= 80 && goodStands(o.kind, o.stands, s.tiles))(readShape(o.shape)) && isRoomy(o);
const plainOffer = ({ kind, name, shape, stands }) => ({ kind, name, shape, ...(stands && { stands: stands.map(s => [...s]) }) });
/** What a save says about the open sea: { offers, coming, told }; null when it cannot be true. owned: how many islands the kingdom has already. coming: bought, with a place, what was paid and nobody there yet. */
export function readSea(s, owned) {
  if (!s || typeof s !== 'object' || !Array.isArray(s.offers) || s.offers.length > SEA_OFFERS || !Array.isArray(s.coming) || owned + s.coming.length > SEA_MOST || typeof s.told !== 'boolean') return null;
  const all = [...s.offers, ...s.coming], coming = [];
  if (!all.every(goodOffer) || new Set(all.map(o => o.name)).size !== all.length) return null;
  for (const o of s.coming) {
    if (!Number.isInteger(o.x) || !Number.isInteger(o.y) || !Number.isFinite(o.paid) || o.paid < 0 || o.paid > 1e12) return null;
    const record = placeIsland(o, coming);
    if (!record) return null;
    coming.push({ ...record, paid: o.paid });
  }
  return { offers: s.offers.map(plainOffer), coming, told: s.told };
}
