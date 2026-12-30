// The field of a battle in Warlord, made from what stands on a land: which tiles are open, where walls are, and what raiders go for. See battle.js, which knows no kingdom.
import { SIZE, TYPES, hasDoor, isPlant, landAt, tilesOf } from './kingdom.js';
import { GATE, GROUND, HOUSE, ROAD, SOFT, TOWER, WALL, WATER } from './battle.js';

const HALF = (SIZE - 1) / 2, ROADS = new Set(['Road', 'PavedRoad', 'CartRoad', 'Plaza']), SHIPS = 3;

/**
 * land: with a strip of beach around it. figures: all that stands there. shore: from shoreOf() in world.js. isGate(f): which pieces of wall open for defenders.
 * Returns what Battle needs, and figures: which one each house, tower and tile belongs to; toWorld(p), toField(p): between its places and those of the world.
 */
export function fieldOf(land, figures, shore, isGate = () => false) {
  const w = land.w + 2, h = land.h + 2, tiles = new Uint8Array(w * h), x0 = land.x - 1, y0 = land.y - 1, owner = Array(w * h).fill(null), houses = [], towers = [];
  const cell = (x, y) => (y - y0) * w + x - x0, toWorld = p => ({ x: p.x + x0 - HALF, z: p.z + y0 - HALF }), toField = p => ({ x: p.x - x0 + HALF, z: p.z - y0 + HALF });
  for (const f of figures) if (!TYPES[f.type].onTop) for (const [x, y] of tilesOf(f)) owner[cell(x, y)] = f;
  const near = c => { for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if (owner[c + j * w + i]) return true; return false; };
  for (let c = 0; c < tiles.length; c++) {
    const x = x0 + c % w, y = y0 + Math.floor(c / w), f = owner[c];
    if (landAt(x, y) !== land) tiles[c] = x === x0 || y === y0 || x === x0 + w - 1 || y === y0 + h - 1 ? GROUND : WATER;
    else tiles[c] = !f ? near(c) ? GROUND : SOFT : ROADS.has(f.type) ? ROAD : isPlant(f) ? SOFT : f.type === 'Wall' ? isGate(f) ? GATE : WALL : f.type === 'Watchtower' ? TOWER : HOUSE; // trees and rocks grow on wild land
  }
  for (const f of figures) {
    const list = tilesOf(f), spot = { x: list.reduce((n, t) => n + t[0], 0) / list.length - x0, z: list.reduce((n, t) => n + t[1], 0) / list.length - y0 };
    if (f.type === 'Watchtower') towers.push({ ...spot, figure: f }); else if (hasDoor(f) && f.type !== 'Barracks') houses.push({ ...spot, tiles: list.map(([x, y]) => cell(x, y)), figure: f });
  }
  // The square: the plaza, or the open tile closest to all homes.
  const plaza = figures.find(f => f.type === 'Plaza'); let square = plaza && { x: plaza.x - x0, z: plaza.y - y0 }, least = Infinity;
  if (!square) for (let c = 0; c < tiles.length; c++) if (owner[c] ? tiles[c] === ROAD : tiles[c] === GROUND) { const p = { x: c % w, z: Math.floor(c / w) }, d = houses.reduce((n, o) => n + Math.abs(o.x - p.x) + Math.abs(o.z - p.z), 0); if (d < least) { least = d; square = p; } }
  // Three ships side by side, and none on a jetty.
  const at = a => toField({ x: shore.x + shore.dx * 1.2 + shore.dz * a, z: shore.z + shore.dz * 1.2 - shore.dx * a }), berths = [];
  const dry = p => p.x > 0.4 && p.z > -0.31 && p.x < w - 0.4 && p.z < h - 0.69 && shore.decks.every(d => { const o = toField(d), x = p.x - o.x, z = p.z - o.z; return Math.abs(x * d.dz - z * d.dx) > 0.75 || x * d.dx + z * d.dz < 0; });
  for (const room of [1.15, 0.6, 0]) for (let off = 0; off < 14 && berths.length < SHIPS; off += 0.2) for (const s of [1, -1]) { const p = at(off * s); if (berths.length < SHIPS && dry(p) && berths.every(b => Math.abs(b.x - p.x) + Math.abs(b.z - p.z) > room)) berths.push(p); }
  if (!berths.length) berths.push(at(0));
  return { w, h, tiles, square, berths: berths.sort((a, b) => a.x - b.x || a.z - b.z), houses, towers, owner, toWorld, toField };
}
/** What a worker gets of it: nothing but numbers. */
export const plainField = ({ w, h, tiles, square, berths, houses, towers }) => ({ w, h, tiles, square, berths, houses: houses.map(({ x, z, tiles }) => ({ x, z, tiles })), towers: towers.map(({ x, z }) => ({ x, z })) });
