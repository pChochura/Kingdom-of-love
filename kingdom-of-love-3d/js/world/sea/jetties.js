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
/** Where the jetty of a shore tile runs: from the edge of the board out to water deep enough for a boat. Where the coast bends back in front of it, that is only found diagonally. */
export function jettyOf(x, y) {
  const l = GEO[LANDS.indexOf(landAt(x, y))], from = [x - HOME, y - HOME];
  const run = ([dx, dz]) => {
    let d = 0.5; while (d < 6 && inlandAt(l, from[0] + dx * d, from[1] + dz * d) > -0.45) d += 0.05;
    const wet = d < 6;
    // Out into deep water, but not onto the other side of a narrow bay.
    let more = 0.55; while (more > 0 && (l.shape || MADE) && inlandAt(l, from[0] + dx * (d + more), from[1] + dz * (d + more)) > -0.4) more -= 0.05;
    d += more;
    return { l, x: from[0], z: from[1], dx, dz, wet, length: d, end: new THREE.Vector3(from[0] + dx * d, 0, from[1] + dz * d) };
  };
  const shortest = ways => ways.map(run).sort((a, b) => b.wet - a.wet || a.length - b.length)[0], sides = shoreSides(x, y), straight = shortest(sides);
  if (!straight || straight.wet) return straight;
  const aslant = shortest(sides.flatMap(([dx, dz]) => [1, -1].map(k => [dx + k * dz, dz + k * dx])).filter(([dx, dz]) => !landAt(x + dx, y + dz)).map(([dx, dz]) => [dx * Math.SQRT1_2, dz * Math.SQRT1_2]));
  return aslant?.wet ? aslant : straight;
}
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
  if (boat) { const b = rowboat(), d = j.length - 0.3; b.position.set(j.x + j.dx * d + j.dz * 0.4, SEA + 0.04, j.z + j.dz * d - j.dx * 0.4); b.rotation.y = turn - Math.PI / 2; b.scale.setScalar(1.25); g.add(b); }
  return g;
}
