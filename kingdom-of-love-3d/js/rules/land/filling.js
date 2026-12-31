// Land out of the sea: once the open sea has begun, the player can have ground made beside their land, tile by tile, as far as the money lasts, until islands grow together.
// It is planned on the map, paid at once and there in the morning. What stands in a save as created ground is up to lands.js, what it is like to soilAt() in kingdom.js.
import { LANDS, RANKS, TYPES, landAt, shoreSides, tilesOf, labelOf } from '../kingdom.js';
import { SIDES, readShape } from './shapes.js';
import { hasBorder, inBorder, inReach, shoresWith } from './lands.js';
import { CLASSIC } from './offers.js';
import { tx, tr } from '../../language/lang.js';

const FIRST = 5000, MORE = 1000; // $: the first tile of a kingdom, and what every one after it costs more than the one before
const AWAY = 3, COMING = 4; // tiles of water that stay before land that is not the player's, and before an island that is on its way
/** What the next tile costs once there are so many. Where the last rank asks for few people it is less, as for islands in offers.js. */
export const tilePrice = n => Math.round((FIRST + MORE * n) * Math.min(1, RANKS.at(-1).population / CLASSIC) / 500) * 500;

/** Whether the player can add ground to a land: it has to be theirs to build on, Stormwatch all of it. */
const isMine = (g, l) => g.isOpen(l) && (l.kind !== 'storm' || Boolean(g.storm?.won));
/** The lands with a border that ground can be made around. */
export const borderedLands = g => LANDS.filter(l => hasBorder(l) && isMine(g, l));
/** Why no ground can be made here, or the land it would count to: that of the most neighbours. plan: 'x,y' -> name of the land, for tiles that come before it. */
function ownerOf(g, x, y, plan) {
  if (landAt(x, y) || plan.has(`${x},${y}`)) return { reason: 'There is land here already.' };
  if (!inReach(x, y)) return { reason: 'This is too far out at sea.' };
  const sides = new Map();
  for (const [dx, dy] of SIDES) { const l = landAt(x + dx, y + dy), name = l ? isMine(g, l) && l.name : plan.get(`${x + dx},${y + dy}`); if (name) sides.set(name, (sides.get(name) ?? 0) + 1); }
  for (let j = y - AWAY; j <= y + AWAY; j++) for (let i = x - AWAY; i <= x + AWAY; i++) { const l = landAt(i, j); if (l && !isMine(g, l)) return { reason: tx`Too close to ${l.name}, which is not yours.` }; }
  for (const o of g.sea?.coming ?? []) { const { w, h } = readShape(o.shape); if (x >= o.x - COMING && y >= o.y - COMING && x < o.x + w + COMING && y < o.y + h + COMING) return { reason: tx`${o.name} will lie here tomorrow.` }; }
  if (!sides.size) return { reason: 'New ground has to touch your land.' };
  return { land: [...sides].sort((a, b) => b[1] - a[1] || g.lands.indexOf(a[0]) - g.lands.indexOf(b[0]))[0][0] };
}
/** The lands one could walk to from home if these tiles were land: no ship has to call there. */
function withHome(tiles) {
  const more = new Set(tiles.map(t => `${t.x},${t.y}`)), way = [[LANDS[0].tiles[0][0], LANDS[0].tiles[0][1]]], seen = new Set([String(way[0])]), out = new Set();
  for (const [x, y] of way) { const l = landAt(x, y); if (l) out.add(l); for (const [dx, dy] of SIDES) { const key = `${x + dx},${y + dy}`; if (!seen.has(key) && (landAt(x + dx, y + dy) || more.has(key))) { seen.add(key); way.push([x + dx, y + dy]); } } }
  return out;
}
/** The first thing that would lose the sea if these tiles were land: ships and boats have to get in and out. '' when nothing does. */
function cutOff(g, tiles) {
  const { sides } = shoresWith(tiles), open = f => tilesOf(f).some(([x, y]) => sides(x, y).length);
  const joined = withHome(tiles);
  for (const l of LANDS) if (l.landing && !joined.has(l) && shoreSides(l.landing.x, l.landing.y).length && !sides(l.landing.x, l.landing.y).length) return tx`The landing of ${l.name} needs the sea.`;
  for (const k of [g, ...g.rivals?.kingdoms ?? []]) for (const f of k.figures) if (TYPES[f.type].shore && f.type !== 'Landing' && !open(f)) return tx`${tr(labelOf(f.type))} on ${landAt(f.x, f.y).name} needs the sea. Move it first.`;
  return '';
}
/**
 * What these tiles would come to, in this order: { tiles: [{ x, y, land, special, ok, reason, price }], count, cost, reason }. special: inside the border of that land. A tile that cannot be is left out, and so is what the money does not reach.
 * reason: why not all of it. When something would lose the sea nothing is made at all.
 */
export function planGround(g, tiles) {
  const plan = new Map(g.works.map(w => [`${w.x},${w.y}`, w.land])), out = []; let cost = 0, count = 0;
  // In whatever order they were drawn: a tile may wait for another that joins it to the land.
  const waiting = [...new Map(tiles.map(t => [`${t.x},${t.y}`, t])).values()], sorted = [], known = new Map(plan);
  for (let left = waiting, before = -1; left.length && left.length !== before;) { before = left.length; left = left.filter(t => { const { land } = ownerOf(g, t.x, t.y, known); if (land) { known.set(`${t.x},${t.y}`, land); sorted.push(t); } return !land; }); if (left.length === before) sorted.push(...left); }
  for (const { x, y } of sorted) {
    const { land, reason: no } = ownerOf(g, x, y, plan), price = tilePrice(g.madeTiles + count), left = g.money - cost, reason = no || (left < price ? tx`You need $${Math.ceil(price - left)} more.` : '');
    if (!no) plan.set(`${x},${y}`, land);
    if (!reason) { cost += price; count++; }
    out.push({ x, y, land, special: Boolean(land) && inBorder(LANDS.find(l => l.name === land), x, y), ok: !reason, reason, price });
  }
  const cut = count ? cutOff(g, [...g.works, ...out.filter(t => t.ok)]) : '';
  if (cut) return { tiles: out.map(t => ({ ...t, ok: false, reason: t.reason || cut })), count: 0, cost: 0, reason: cut };
  return { tiles: out, count, cost, reason: out.find(t => !t.ok)?.reason ?? '' };
}
/** Why a tile cannot be part of a plan with these before it; '' when it can. Money is no matter. */
export const whyNoGround = (g, x, y, before) => ownerOf(g, x, y, new Map([...g.works.map(w => [`${w.x},${w.y}`, w.land]), ...before.map(t => [`${t.x},${t.y}`, t.land ?? 'Home'])])).reason ?? '';
/** What was ordered and can still be done tonight, and what not: something may stand at the shore by now. */
export function readyGround(g) {
  const plan = new Map(), done = [], back = [];
  for (const w of g.works) { const { land } = ownerOf(g, w.x, w.y, plan); if (land) { plan.set(`${w.x},${w.y}`, land); done.push({ ...w, land }); } else back.push(w); }
  return done.length && cutOff(g, done) ? { done: [], back: g.works } : { done, back };
}
/** Orders in a save: [{ x, y, land, paid }], not trusted; null when they cannot be true. Whether they still can be made is asked when the night comes. */
export function readWorks(s) {
  if (s === undefined) return [];
  const good = w => w && Number.isInteger(w.x) && Number.isInteger(w.y) && inReach(w.x, w.y) && LANDS.some(l => l.name === w.land) && Number.isFinite(w.paid) && w.paid >= 0 && w.paid <= 1e9;
  return Array.isArray(s) && s.length && s.length <= 5000 && s.every(good) && new Set(s.map(w => `${w.x},${w.y}`)).size === s.length ? s.map(({ x, y, land, paid }) => ({ x, y, land, paid })) : null;
}
