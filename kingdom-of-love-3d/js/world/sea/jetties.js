// Jetties: where each runs, how high its planks lie, and its model.
import * as THREE from 'three';
import { LANDS, shoreSides } from '../../rules/kingdom.js';
import { PALETTE as C, box, cyl } from '../kit.js';
import { GEO, MADE, groundHeight, inlandAt, landAt } from '../land/shape.js';
import { HOME, SEA } from '../measures.js';
import { rowboat } from '../models/isles.js';

/** Figures with a jetty of their own. */
export const JETTY = new Set(['Harbour', 'Fishery', 'Landing', 'Pearlery']);

// ---------- jetties ----------
/** A jetty from a tile in one direction: from the edge of the board out to water deep enough for a boat. wet: whether there is any. near: only just as far as that water. */
function run(x, y, [dx, dz]) {
  const l = GEO[LANDS.indexOf(landAt(x, y))], from = [x - HOME, y - HOME];
  let d = 0.5; while (d < 6 && inlandAt(l, from[0] + dx * d, from[1] + dz * d) > -0.45) d += 0.05;
  const wet = d < 6, near = d + 0.1;
  // Out into deep water, but not onto the other side of a narrow bay.
  let more = 0.55; while (more > 0 && (l.shape || MADE) && inlandAt(l, from[0] + dx * (d + more), from[1] + dz * (d + more)) > -0.4) more -= 0.05;
  return jetty({ l, x: from[0], z: from[1], dx, dz, wet, near }, d + more);
}
const jetty = (j, length) => ({ ...j, length, end: new THREE.Vector3(j.x + j.dx * length, 0, j.z + j.dz * length) });
/** The ways between two sides that lead over no land beside the tile. */
const slanted = (x, y, sides) => sides.flatMap(([dx, dz]) => [1, -1].map(k => [dx + k * dz, dz + k * dx])).filter(([dx, dz], i, all) => !landAt(x + dx, y + dz) && all.findIndex(o => o[0] === dx && o[1] === dz) === i).map(([dx, dz]) => [dx * Math.SQRT1_2, dz * Math.SQRT1_2]);
/** Where the jetty of a shore tile runs when it is the only one: the shortest way. Where the coast bends back in front of it, that is only found diagonally. */
export function jettyOf(x, y) {
  const shortest = ways => ways.map(w => run(x, y, w)).sort((a, b) => b.wet - a.wet || a.length - b.length)[0], sides = shoreSides(x, y), straight = shortest(sides);
  if (!straight || straight.wet) return straight;
  const aslant = shortest(slanted(x, y, sides));
  return aslant?.wet ? aslant : straight;
}

// Many jetties side by side: each takes a way that keeps clear of the others, of their boats and ships, and of land.
const ROWING = new Set(['Fishery', 'Pearlery']), ROUNDS = 12;
/** What a jetty takes up on the water: lines from a to b, r wide to both sides. */
function roomOf({ type, level }, j) {
  const line = (from, to, aside, r) => ({ ax: j.x + j.dx * from + j.dz * aside, az: j.z + j.dz * from - j.dx * aside, bx: j.x + j.dx * to + j.dz * aside, bz: j.z + j.dz * to - j.dx * aside, r }), planks = line(0.55, j.length, 0, 0.25);
  if (ROWING.has(type)) return [planks, line(j.length - 0.55, j.length - 0.05, 0.4 * j.side, 0.14)];
  if (type === 'Harbour') return [planks, ...[1, -1].slice(0, level).map(side => line(j.length - 0.6, j.length + 0.4 + 2 * Math.floor((level - (side > 0 ? 1 : 2)) / 2), 0.8 * side, 0.25))];
  return [planks];
}
const off = (px, pz, { ax, az, bx, bz }) => { const x = bx - ax, z = bz - az, k = Math.min(1, Math.max(0, ((px - ax) * x + (pz - az) * z) / (x * x + z * z))); return Math.hypot(px - ax - x * k, pz - az - z * k); };
/** How far a spot is from the planks of a jetty. */
export const offJetty = (j, x, z) => off(x, z, roomOf({}, j)[0]);
const cross = (p, q) => { const side = (l, x, z) => (l.bx - l.ax) * (z - l.az) - (l.bz - l.az) * (x - l.ax); return side(p, q.ax, q.az) * side(p, q.bx, q.bz) < 0 && side(q, p.ax, p.az) * side(q, p.bx, p.bz) < 0; };
/** The box around such lines. */
const boxOf = room => ({ x0: Math.min(...room.map(l => Math.min(l.ax, l.bx) - l.r)), x1: Math.max(...room.map(l => Math.max(l.ax, l.bx) + l.r)), z0: Math.min(...room.map(l => Math.min(l.az, l.bz) - l.r)), z1: Math.max(...room.map(l => Math.max(l.az, l.bz) + l.r)) });
/** How much two jetties are in each other's way: 0 when they are not. */
function clash(a, b) {
  const p = a.box, q = b.box; if (p.x1 < q.x0 || q.x1 < p.x0 || p.z1 < q.z0 || q.z1 < p.z0) return 0; // most are far apart
  let sum = 0;
  for (const p of a.room) for (const q of b.room) {
    const gap = cross(p, q) ? 0 : Math.min(off(p.ax, p.az, q), off(p.bx, p.bz, q), off(q.ax, q.az, p), off(q.bx, q.bz, p)), into = p.r + q.r - gap;
    if (into > 0.01) sum += (p === a.room[0] && q === b.room[0] ? 12 : 5) * (1 + into);
  }
  return sum;
}
/** Every way the jetty of a figure can take: [{ j, room, box, cost }], box: around its room, cost: how good it is by itself, in tiles of length. */
function waysOf(f) {
  const sides = shoreSides(f.x, f.y), out = [], quay = !ROWING.has(f.type);
  const add = (way, slant) => {
    const j = run(f.x, f.y, way); let over = 0;
    for (let d = 0.8; d < j.length; d += 0.2) if ([-0.2, 0, 0.2].some(a => landAt(Math.round(f.x + j.dx * d + j.dz * a), Math.round(f.y + j.dz * d - j.dx * a)))) over++;
    // Ships lie at a quay: it leads straight out and all the way if it can.
    for (const length of j.wet && !quay && j.near < j.length - 0.1 ? [j.length, j.near] : [j.length]) for (const side of quay ? [1] : [1, -1]) {
      const k = { ...jetty(j, length), side }; const room = roomOf(f, k); out.push({ j: k, room, box: boxOf(room), cost: length + (j.wet ? 0 : 60) + over * 4 + (slant ? quay ? 8 : 0.8 : 0) + (length < j.length ? 0.9 : 0) + (side < 0 ? 0.05 : 0) });
    }
  };
  for (const s of sides) add(s, false);
  for (const s of slanted(f.x, f.y, sides)) add(s, true);
  return out.sort((a, b) => a.cost - b.cost);
}
let measured = { land: [], ways: new Map() };
/** Where all these figures at the shore have their jetties: Map of 'x,y' -> jetty. The same figures always give the same. */
export function planJetties(figures) {
  // Measuring the coast takes most of the time, and it only changes with the land.
  const land = [MADE, ...GEO]; if (land.length !== measured.land.length || land.some((l, i) => l !== measured.land[i])) measured = { land, ways: new Map() };
  const waysAt = f => { const key = [f.type, f.level, f.x, f.y].join(); if (!measured.ways.has(key)) measured.ways.set(key, waysOf(f)); return measured.ways.get(key); };
  const all = [...figures].sort((a, b) => a.y - b.y || a.x - b.x).map(f => ({ f, ways: waysAt(f) })), REACH = 16; // no two further apart can meet
  for (const o of all) { o.now = o.ways[0]; o.near = all.filter(n => n !== o && Math.abs(n.f.x - o.f.x) + Math.abs(n.f.y - o.f.y) < REACH); }
  const costOf = (o, way, but) => way.cost + o.near.reduce((n, e) => e === but ? n : n + clash(way, e.now), 0);
  const best = (o, but) => o.ways.reduce((m, way) => { const cost = way.cost >= m.cost ? Infinity : costOf(o, way, but); return cost < m.cost ? { way, cost } : m; }, { way: o.now, cost: costOf(o, o.now, but) });
  for (let round = 0, moved = true; round < ROUNDS && moved; round++) {
    moved = false;
    for (const o of all) { const { way } = best(o); if (way !== o.now) { o.now = way; moved = true; } }
    // Two that are in each other's way may both have to move at once.
    if (!moved) for (const o of all) for (const e of o.near) if (clash(o.now, e.now)) {
      const was = [o.now, e.now], sum = () => costOf(o, o.now) + costOf(e, e.now, o); let least = sum() - 0.01, found = was;
      for (const way of o.ways) { o.now = way; e.now = best(e).way; const cost = sum(); if (cost < least) { least = cost; found = [o.now, e.now]; } e.now = was[1]; }
      [o.now, e.now] = found; moved ||= found !== was;
    }
  }
  join(all);
  return new Map(all.map(({ f, now }) => [`${f.x},${f.y}`, now.j]));
}
/** Where there is no room for all, a jetty that would cross another one ends there, as a branch of it and without a boat. A quay always goes all the way. */
function join(all) {
  const held = new Map(); // how long a jetty has to stay for those that end at it
  for (const o of all) for (const e of o.near) {
    const [p, q] = [o.now.room[0], e.now.room[0]]; if (all.indexOf(e) < all.indexOf(o) || !cross(p, q)) continue;
    const met = (a, b) => { let d = 0.55; while (d < a.length && off(a.x + a.dx * d, a.z + a.dz * d, b) > 0.2) d += 0.05; return d; };
    const ends = [[o, e], [e, o]].map(([it, on]) => ({ it, on, at: met(it.now.j, on.now.room[0]), from: met(on.now.j, it.now.room[0]) + 0.4 })).filter(({ it, at }) => ROWING.has(it.f.type) && at >= (held.get(it) ?? 0) && at > 0.7);
    const best = ends.sort((a, b) => a.it.now.j.length - a.at - (b.it.now.j.length - b.at))[0]; if (!best) continue;
    const { it, on, at, from } = best, j = { ...jetty(it.now.j, at), joined: true };
    it.now = { ...it.now, j, room: [roomOf({}, j)[0]] }; held.set(on, Math.max(held.get(on) ?? 0, from));
  }
}
/** How many pairs of these jetties cross each other or run into each other: { x, z, dx, dz, length }. */
export const tangled = jetties => { const all = jetties.map(j => roomOf({}, j)[0]); return all.reduce((n, p, i) => n + all.slice(i + 1).filter(q => cross(p, q)).length, 0); };
/** How high the planks of a jetty lie at distance d from the middle of its tile. */
export function planksAt(j, d) {
  const level = d => Math.max(groundHeight(j.l, j.x + j.dx * d, j.z + j.dz * d) + 0.05, SEA + 0.27);
  return Math.max(level(d - 0.2), level(d), level(d + 0.2));
}
export function jettyModel(j, boat) {
  const g = new THREE.Group(), turn = Math.atan2(j.dx, j.dz), STEP = 0.125;
  for (let d = 0.52, i = 0; d < j.length; d += STEP, i++) {
    const px = j.x + j.dx * d, pz = j.z + j.dz * d, y = planksAt(j, d);
    g.add(box(0.46 - (i % 3) * 0.015, 0.03, STEP - 0.012, i % 2 ? C.wood : C.woodLight, [px, y, pz], { rot: [0, turn, 0] }));
    if (i % 5 === 4 || d + STEP >= j.length) for (const s of [-1, 1]) g.add(cyl(0.026, 0.03, y - SEA + 0.62, C.woodDark, [px + s * j.dz * 0.21, SEA - 0.5, pz - s * j.dx * 0.21], { sides: 6 }));
  }
  if (boat && !j.joined) { const b = rowboat(), d = j.length - 0.3; b.position.set(j.x + j.dx * d + j.dz * 0.4 * j.side, SEA + 0.04, j.z + j.dz * d - j.dx * 0.4 * j.side); b.rotation.y = turn - Math.PI / 2; b.scale.setScalar(1.25); g.add(b); }
  return g;
}
