// The shape of the land: where every island lies, how far its shore reaches and how high it rises. Also ground that was created, and that of tomorrow.
import * as THREE from 'three';
import { LANDS, landAt as landNow } from '../../rules/kingdom.js';
import { TILES, inBorder, isMade as madeNow } from '../../rules/land/lands.js';
import { HOME, SEA, clamp, smooth } from '../measures.js';

// Every land with its centre in the world. margin: how wide the shore is. hills: how high the wild parts rise.
// meadow: colour the grass leans to, and how much. wild: how often each kind of plant grows, compared with home. tries: how many plants to try outside the tiles of a land of this size.
const NATURE = {
  home: { margin: 1, hills: 1, phase: 0, meadow: ['#5f9e3f', 0], wild: {}, tries: 2600, of: 15 },
  rich: { margin: 0.7, hills: 1.2, phase: 1.9, meadow: ['#4f9a4a', 0.35], wild: { flowers: 2, wildTree: 1.6, wildPine: 0.4 }, tries: 1200, of: 7 },
  rock: { margin: 0.7, hills: 2.4, phase: 4.1, meadow: ['#a39a86', 0.72], wild: { rock: 6, grass: 0.5, flowers: 0.2, wildTree: 0.1, wildPine: 1.2 }, tries: 1100, of: 6 },
  coral: { margin: 0.7, hills: 0.45, phase: 2.7, meadow: ['#ead9a4', 0.66], wild: { rock: 0.6, grass: 0.6, flowers: 1.3, wildTree: 0.4, wildPine: 0 }, tries: 900, of: 5 },
  plain: { margin: 0.7, hills: 0.9, phase: 5.3, meadow: ['#8fbf4e', 0.25], wild: { flowers: 1.8, wildTree: 0.8, wildPine: 0.6 }, tries: 1000, of: 7 },
  springs: { margin: 0.7, hills: 0.8, phase: 6.1, meadow: ['#8ccf7a', 0.35], wild: { flowers: 2.6, grass: 1.2, rock: 1.2, wildTree: 0.7, wildPine: 0 }, tries: 1000, of: 7 },
  forest: { margin: 0.7, hills: 1.3, phase: 1.6, meadow: ['#3f7d42', 0.55], wild: { flowers: 0.8, grass: 1.5, wildTree: 2.6, wildPine: 1.6 }, tries: 1300, of: 7 },
  volcano: { margin: 0.7, hills: 2, phase: 2.2, meadow: ['#6f6660', 0.7], wild: { rock: 5, grass: 0.7, flowers: 0.5, wildTree: 0.25, wildPine: 1 }, tries: 1100, of: 7 },
  ruins: { margin: 0.7, hills: 0.8, phase: 3.8, meadow: ['#a9a663', 0.5], wild: { rock: 1.6, grass: 1.3, flowers: 1.5, wildTree: 0.9, wildPine: 0.2 }, tries: 1000, of: 7 },
  snowy: { margin: 0.7, hills: 1.7, phase: 1.2, meadow: ['#dfe8ee', 0.8], wild: { rock: 2.6, grass: 0.12, flowers: 0, bush: 0.25, wildTree: 5, wildPine: 1.4 }, pines: true, tries: 2000, of: 7 },
  storm: { margin: 0.7, hills: 2.1, phase: 4.7, meadow: ['#66786a', 0.55], wild: { rock: 3.2, grass: 1.1, flowers: 0.4, wildTree: 0.45, wildPine: 2 }, tries: 1100, of: 7 },
  rosmere: { margin: 0.7, hills: 0.9, phase: 0.7, meadow: ['#7fae4a', 0.3], wild: { flowers: 2 }, tries: 1300, of: 9 },
  ironholt: { margin: 0.7, hills: 1.8, phase: 3.3, meadow: ['#8d8468', 0.55], wild: { rock: 3, flowers: 0.3 }, tries: 1300, of: 9 },
  old: { margin: 0.7, hills: 1.1, phase: 0.4, meadow: ['#93a05c', 0.4], wild: { grass: 0.35, flowers: 0.5, rock: 2, wildTree: 0.6 }, tries: 800, of: 15 },
};
export const natureOf = l => l.kind ?? l.rival ?? (l.old ? 'old' : 'home');
export const geoOf = lands => lands.map((l, i) => {
  if (l.shape) return openGeo(l);
  const n = NATURE[natureOf(l)], margin = l.size < 5 ? 0.55 : n.margin, alike = lands.slice(0, i).filter(o => natureOf(o) === natureOf(l)).length; // a tiny island has a narrow shore, and no two of a kind look the same
  return { ...l, ...n, land: l, margin, phase: n.phase + alike * 1.3, tries: Math.round(n.tries * ((l.size + 9 * margin) / (n.of + 9 * n.margin)) ** 2), half: l.size / 2, hx: l.size / 2, hz: l.size / 2, cx: l.x + (l.size - 1) / 2 - HOME, cz: l.y + (l.size - 1) / 2 - HOME };
});
/** An island of the open sea: its shore follows its tiles. rim: every tile at the edge, with how wide the shore is there: narrow where other land is close by, so that bays stay open. */
function openGeo(l) {
  const n = NATURE[l.kind], on = new Set(l.tiles.map(([x, y]) => x + ',' + y)), has = (x, y) => on.has(x + ',' + y), around = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  const across = (x, y) => around.some(([dx, dy]) => { if (has(x + dx, y + dy)) return false; for (let k = 2; k < 7; k++) if (has(x + dx * k, y + dy * k)) return true; return false; });
  const edge = l.tiles.filter(([x, y]) => around.some(([dx, dy]) => !has(x + dx, y + dy))), narrow = edge.filter(([x, y]) => across(x, y));
  const rim = edge.map(([x, y]) => { const far = Math.min(4, ...narrow.map(([i, j]) => Math.hypot(i - x, j - y))); return { x: x - HOME, z: y - HOME, wide: 0.95 + 0.75 * far / 4 }; });
  const margin = 0.45; // no shore is wider than four times that
  return { ...l, ...n, land: l, rim, has, margin, phase: l.x * 0.7 + l.y * 1.3, tries: Math.round(n.tries * (l.w + 4) * (l.h + 4) / (n.of + 9 * n.margin) ** 2), hx: l.w / 2, hz: l.h / 2, cx: l.x + (l.w - 1) / 2 - HOME, cz: l.y + (l.h - 1) / 2 - HOME };
}
// The land as it is, or as it will be tomorrow while that is worked out ahead, see readyLand(). ahead: the ordered tiles, number of the tile -> [x, y, name of the land].
let ahead = null;
export function setAhead(tiles) { ahead = tiles; }
export const numberOf = (x, y) => (x + 128) * 256 + y + 128;
export const landAt = (x, y) => { const o = ahead && ahead.get(numberOf(x, y)); return o ? LANDS.find(l => l.name === o[2]) : landNow(x, y); };
export const isMade = (x, y) => ahead !== null && ahead.has(numberOf(x, y)) || madeNow(x, y);
/** The land whose ground a tile is like, see soilAt() in the rules; null for water and for created ground that is like home. */
export const soilOf = (x, y) => { const l = landAt(x, y); return l && (!isMade(x, y) || inBorder(l, x, y)) ? l : null; };
const madeOf = l => { const now = TILES.get(l).slice(l.tiles.length); return ahead ? [...now, ...[...ahead.values()].filter(o => o[2] === l.name).map(([x, y]) => [x, y])] : now; };
export const madeNames = () => LANDS.map(l => madeOf(l).join(' ')).join('|');
/** Does all steps of something that can also be done bit by bit. */
export const atOnce = steps => { for (;;) { const { done, value } = steps.next(); if (done) return value; } };
const SHORE = 1.7; // no shore of its own is wider
/**
 * All ground that was created, as one more piece of land without a name: it has a shore of its own towards the open sea, and lies flat against the lands it touches. null while there is none.
 * blocks: its rim in small squares, so that nobody has to ask all of it.
 */
export let MADE = null;
export function setMade(geo) { MADE = geo; }
export function madeGeo() {
  const tiles = LANDS.flatMap(madeOf); if (!tiles.length) return null;
  const xs = tiles.map(t => t[0]), ys = tiles.map(t => t[1]), x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) - x + 1, h = Math.max(...ys) - y + 1, around = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  const has = (i, j) => Boolean(landAt(i, j)), blocks = new Map(), rim = [];
  for (const [i, j] of tiles) {
    if (!around.some(([dx, dy]) => !has(i + dx, j + dy))) continue;
    const narrow = around.some(([dx, dy]) => { if (has(i + dx, j + dy)) return false; for (let k = 2; k < 6; k++) if (has(i + dx * k, j + dy * k)) return true; return false; }), r = { x: i - HOME, z: j - HOME, wide: narrow ? 0.95 : 1.4 };
    rim.push(r); const key = (i >> 3) + ',' + (j >> 3), b = blocks.get(key) ?? blocks.set(key, { x0: r.x, x1: r.x, z0: r.z, z1: r.z, rim: [] }).get(key);
    b.x0 = Math.min(b.x0, r.x); b.x1 = Math.max(b.x1, r.x); b.z0 = Math.min(b.z0, r.z); b.z1 = Math.max(b.z1, r.z); b.rim.push(r);
  }
  const n = NATURE.home;
  return { ...n, name: 'created ground', kind: 'plain', shape: true, made: true, x, y, w, h, has, own: isMade, tiles, rim, blocks: [...blocks.values()], hills: 0.35, margin: 0.45, phase: 0.9, tries: rim.length * 5, hx: w / 2, hz: h / 2, cx: x + (w - 1) / 2 - HOME, cz: y + (h - 1) / 2 - HOME };
}
export const GEO = []; // as LANDS, from createWorld() on: islands of the open sea come and go with syncLands()

// ---------- shape of the island ----------
const lobes = a => 0.5 + 0.22 * Math.sin(a * 3 + 0.6) + 0.17 * Math.sin(a * 5 + 2.1) + 0.11 * Math.sin(a * 8 + 4);
export const bumps = (x, z) => 0.5 + 0.28 * Math.sin(x * 0.9 + 1.7) * Math.cos(z * 0.8 + 0.4) + 0.22 * Math.sin(x * 1.7 - z * 1.3 + 2);
const ragged = (l, x, z) => 0.8 + 0.2 * Math.sin(x * 0.8 + l.phase) * Math.cos(z * 0.7 + l.phase * 2);
/** How far inside the shoreline a spot is, for an island with an outline of its own. */
export function inlandOf(l, x, z) {
  const k = ragged(l, x, z); let best = -Infinity;
  if (l.has(Math.round(x + HOME), Math.round(z + HOME))) return k;
  const look = rim => { for (const r of rim) { const dx = Math.max(Math.abs(x - r.x) - 0.5, 0), dz = Math.max(Math.abs(z - r.z) - 0.5, 0), v = r.wide * k - Math.sqrt(dx * dx + dz * dz); if (v > best) best = v; } };
  if (!l.blocks) look(l.rim); else for (const b of l.blocks) { const dx = Math.max(b.x0 - 0.5 - x, x - b.x1 - 0.5, 0), dz = Math.max(b.z0 - 0.5 - z, z - b.z1 - 0.5, 0); if (SHORE - Math.sqrt(dx * dx + dz * dz) > best) look(b.rim); }
  return best;
}
/** What survey() tells, for such an island. The side it faces is that of all tiles close by, so that there is no crease in a bay. */
function surveyShape(l, x, z) {
  const inland = inlandOf(l, x, z), turn = Math.sin(x * 0.45 + l.phase) * Math.cos(z * 0.4 - l.phase); let off = Infinity, south = 0, sum = 0;
  if (l.has(Math.round(x + HOME), Math.round(z + HOME))) return { off: 0, south, turn, inland, full: inland };
  for (const b of l.blocks ?? [l]) if (!l.blocks || x > b.x0 - 5 && x < b.x1 + 5 && z > b.z0 - 5 && z < b.z1 + 5) for (const r of b.rim) {
    const dx = Math.max(Math.abs(x - r.x) - 0.5, 0), dz = Math.max(Math.abs(z - r.z) - 0.5, 0), d = Math.hypot(dx, dz), w = Math.exp(-3 * d);
    off = Math.min(off, d); south += d && w * dz / d * Math.sign(z - r.z); sum += w;
  }
  return { off, south: south / (sum || 1), turn, inland, full: inland + off };
}
/** Distance to the board of a land (0 on it) and to its shoreline (positive inland). south: how much the shore faces the player; turn: what varies along it; full: how wide it is, where that is little. */
export function survey(l, wx, wz) {
  const found = wildSurvey(l, wx, wz), { off, inland } = found;
  // Where created ground comes close, a wild shore draws back: the water that ships need between the two has to be seen.
  if (MADE && !l.made && off > 0 && inland > -0.5) found.inland = Math.min(inland, Math.max(madeFar(wx, wz) - off - 1, 0.95 - off));
  return found;
}
/** How far the closest created ground is, up to 5: no shore reaches further than that. */
function madeFar(x, z) {
  const a = x + HOME, b = z + HOME, i = Math.round(a), j = Math.round(b); let best = 5;
  for (let r = 0; r < 6 && r - 1 < best; r++) for (let y = j - r; y <= j + r; y++) for (let k = i - r; k <= i + r; k += Math.abs(y - j) === r ? 1 : 2 * r) if (isMade(k, y)) best = Math.min(best, Math.hypot(Math.max(Math.abs(a - k) - 0.5, 0), Math.max(Math.abs(b - y) - 0.5, 0)));
  return best;
}
function wildSurvey(l, wx, wz) {
  if (l.shape) return surveyShape(l, wx, wz);
  const x = wx - l.cx, z = wz - l.cz;
  const off = Math.hypot(Math.max(Math.abs(x) - l.half, 0), Math.max(Math.abs(z) - l.half, 0)), a = Math.atan2(z, x);
  const corner = Math.abs(Math.sin(a * 2)) ** 3; // tighter at the corners, so the outline turns round
  return { off, south: Math.sin(a), turn: Math.sin(a * 2 + 1.3), full: 9, inland: (1.55 + 2.45 * clamp(lobes(a + l.phase), 0, 1) * (1 - corner * 0.75)) * l.margin - off };
}
/** How far a spot is from created ground, up to 1; inside it how deep, as a negative number. */
export function besideMade(x, z) {
  const i = Math.round(x + HOME), j = Math.round(z + HOME), a = x + HOME - i, b = z + HOME - j, free = (dx, dy) => !isMade(i + dx, j + dy) && !landAt(i + dx, j + dy);
  if (isMade(i, j)) return -Math.min(free(1, 0) ? 0.5 - a : 0.5, free(-1, 0) ? 0.5 + a : 0.5, free(0, 1) ? 0.5 - b : 0.5, free(0, -1) ? 0.5 + b : 0.5);
  let best = 1;
  for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) if (isMade(i + dx, j + dy)) best = Math.min(best, Math.hypot(Math.max(Math.abs(a - dx) - 0.5, 0), Math.max(Math.abs(b - dy) - 0.5, 0)));
  return best;
}
/** The height of a land by itself. Its wild shore sinks where ground was created on it, and comes down to that ground around it. */
export function heightAt(l, x, z, found = survey(l, x, z)) {
  const h = wildHeight(l, x, z, found);
  if (!MADE || l.made || found.off === 0) return h;
  const far = besideMade(x, z);
  return far < 0 ? Math.min(h, -0.15 * smooth(0, 0.3, -far)) : h > 0 ? h * smooth(0, 0.8, far) : h;
}
/** The same for all land together: the ground one stands on, and how far inland it is. l: the land it is on. */
export const groundHeight = (l, x, z) => MADE ? Math.max(heightAt(l, x, z), heightAt(MADE, x, z)) : heightAt(l, x, z);
export const inlandAt = (l, x, z) => MADE ? Math.max(survey(l, x, z).inland, inlandOf(MADE, x, z)) : survey(l, x, z).inland;
function wildHeight(l, x, z, found) {
  const { off, south, turn, inland, full } = found;
  if (off === 0) return 0;
  const cliff = smooth(0.1, 0.6, turn * 0.45 - south * 0.6);
  const under = Math.min(0, inland + 0.4) * 0.6 - 0.07;
  const beach = SEA + under + (0.07 - SEA) * smooth(-0.4, Math.min(1.35, full), inland), wall = SEA + under + (0.07 - SEA) * smooth(-0.12, 0.3, inland);
  const front = smooth(-0.2, 0.75, south), tall = THREE.MathUtils.lerp(1.15, 0.28, front) * l.hills;
  return THREE.MathUtils.lerp(beach, wall, cliff) + tall * bumps(x, z) * smooth(0.1, 1.5, off) * smooth(THREE.MathUtils.lerp(0.7, 0.05, cliff), 2.1, inland);
}
