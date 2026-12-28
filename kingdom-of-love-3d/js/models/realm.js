// What a kingdom needs to be a kingdom: Barracks, Watchtower and Wall, the Canal, and the three great landmarks
// Plaza, Great oak and Guildhall. Four levels each; Wall and Canal have none and join their neighbours instead. And the Sprinkler, which stands in a corner of what is there already.
import * as THREE from 'three';
import { PALETTE as P, glow, metal, water, rngFrom, part, box, cyl, cone, ball, prism, heartShape, bake } from '../kit.js';
import { mix, dark, group, at, live, cabin, pane, door, chimney, bush, flower, sack, lantern, beam, flag, finish } from './buildings.js';
import { taper, dome, ring, archWindow, puffyHeart, streetLamp } from './landmarks.js';
import { limb, lump, bead, windy } from './nature.js';

const { PI, sin, cos } = Math, HALF = PI / 2, TAU = PI * 2;
const STONES = [P.stone, P.stoneLight, '#c6baa8', '#a99d8d'], STEEL = '#cdd6dd', YARD = '#cfb189', STRAW = '#e5b95c', BUNTING = [P.heart, '#ffd15c', P.roofTeal, P.cream];

// ---------- shared pieces ----------
/** Box on y without the faces nobody sees. skip: r l t b f k = right, left, top, bottom, front, back. */
function bit(w, h, d, color, [x, y, z], skip = 'b', o) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.setIndex([...g.index.array].filter((_, i) => !skip.includes('rltbfk'[Math.floor(i / 6)])));
  return part(g, color, [x, y + h / 2, z], o);
}
/** Battlements round the top of a square of side w, n to a side. */
function battlements([x, y, z], w, n, color, h = 0.055) {
  const g = at([x, y, z], 0), s = w / (n * 2 - 1);
  for (let k = 0; k < 4; k++) for (let i = 0; i < n - 1; i++) { const a = i * 2 * s + s / 2 - w / 2, b = s / 2 - w / 2; g.add(bit(s, h, s, color, [[a, 0, b], [-b, 0, a], [-a, 0, -b], [b, 0, -a]][k])); }
  return g;
}
/** Coat of arms facing +z. */
const SHIELD = [[-0.5, 0.5], [-0.5, -0.05], [-0.3, -0.4], [0, -0.62], [0.3, -0.4], [0.5, -0.05], [0.5, 0.5]];
const shield = (s, color, pos, device, rim = P.gold) => at(pos, 0, prism(SHIELD.map(([a, b]) => [a * s * 1.18, b * s * 1.18]), 0.016, rim), prism(SHIELD.map(([a, b]) => [a * s, b * s]), 0.026, color), device ?? smallHeart(s * 0.62, 0.036, P.cream));
function smallHeart(s, d, color, pos = [0, 0, 0], o) {
  const g = new THREE.ExtrudeGeometry(heartShape(s), { depth: d, bevelEnabled: false, curveSegments: 2 }); g.translate(0, 0, -d / 2);
  return part(g, color, pos, o);
}
/** Hanging cloth with a swallow tail, facing +z, top edge at pos. */
const banner = (pos, w, h, color) => at(pos, 0, box(w + 0.03, 0.014, 0.018, P.gold), prism([[-w / 2, 0], [-w / 2, -h], [0, -h + w * 0.4], [w / 2, -h], [w / 2, 0]], 0.012, color), smallHeart(w * 0.62, 0.02, P.cream, [0, -h * 0.4, 0]));
/** Round disc facing +z. */
const disc = (r, d, color, pos, sides = 12) => part(new THREE.CylinderGeometry(r, r, d, sides), color, pos, { rot: [HALF, 0, 0] });
/** A string from a to b that sags, hung with pennants (or lamps). */
function garland(a, b, n, sag, lamps = false) {
  const g = group(), u = new THREE.Vector3(...a), v = new THREE.Vector3(...b), turn = -Math.atan2(v.z - u.z, v.x - u.x);
  const point = k => { const p = u.clone().lerp(v, k); p.y -= sag * 4 * k * (1 - k); return p.toArray(); };
  for (let i = 0; i < 4; i++) g.add(beam(point(i / 4), point((i + 1) / 4), 0.006, P.woodDark));
  for (let i = 0; i < n; i++) {
    const p = point((i + 0.5) / n);
    g.add(lamps && i % 2 ? bead(0.02, glow, [p[0], p[1] - 0.018, p[2]]) : prism([[-0.024, 0], [0, -0.052], [0.024, 0]], 0.006, BUNTING[i % 4], p, { rot: [0, turn, 0] }));
  }
  return g;
}

/** Small arched window; pos = middle of the sill, turn = which way it faces. Light, because a tower has many. */
function slit(w, h, [x, y, z], turn = 0) {
  const outline = (q, k) => [[-q / 2, 0], [q / 2, 0], [q / 2, k - q / 2], [q * 0.3, k - q * 0.13], [0, k], [-q * 0.3, k - q * 0.13], [-q / 2, k - q / 2]];
  const light = new THREE.ShapeGeometry(new THREE.Shape(outline(w, h).map(p => new THREE.Vector2(...p))));
  return at([x, y, z], turn, prism(outline(w + 0.028, h + 0.016), 0.018, P.stoneLight, [0, -0.004, 0]), part(light, glow, [0, 0, 0.0115]), bit(w + 0.045, 0.014, 0.03, P.stoneLight, [0, -0.012, 0.004], 'k'));
}

// ---------- barracks ----------
/** Straw man to fight with. */
const dummy = (pos, ry) => at(pos, ry, box(0.02, 0.24, 0.02, P.woodDark), box(0.21, 0.018, 0.018, P.wood, [0, 0.165, 0]), cyl(0.045, 0.035, 0.11, STRAW, [0, 0.085, 0], { sides: 7 }), ball(0.034, STRAW, [0, 0.245, 0], { detail: 0 }), disc(0.042, 0.014, P.roofRed, [0.075, 0.14, 0.02], 8));
const spear = (pos, h, lean = 0) => at(pos, 0, part(new THREE.CylinderGeometry(0.007, 0.007, h, 4), P.wood, [0, h / 2, 0], { rot: [lean, 0, 0] }), part(new THREE.ConeGeometry(0.017, 0.05, 4), STEEL, [0, h / 2 + cos(lean) * (h / 2 + 0.02), sin(lean) * (h / 2 + 0.02)], { rot: [lean, 0, 0] }));
const rack = (pos, ry) => at(pos, ry, box(0.24, 0.018, 0.022, P.wood, [0, 0.15, -0.01]), box(0.24, 0.018, 0.06, P.wood), ...[-1, 1].map(s => box(0.02, 0.18, 0.02, P.woodDark, [s * 0.11, 0, -0.01])), ...[-0.066, -0.022, 0.022, 0.066].map(x => spear([x, 0.01, 0.01], 0.25, -0.12)));
const target = (pos, ry) => at(pos, ry, beam([-0.06, 0, 0.02], [0, 0.24, -0.02], 0.014, P.woodDark), beam([0.06, 0, 0.02], [0, 0.24, -0.02], 0.014, P.woodDark), disc(0.09, 0.03, P.cream, [0, 0.15, 0.01]), disc(0.065, 0.036, P.roofRed, [0, 0.15, 0.01], 10), disc(0.04, 0.042, P.cream, [0, 0.15, 0.01], 8), disc(0.018, 0.048, P.roofRed, [0, 0.15, 0.01], 6));
/** Square stone tower with battlements, or a pointed roof when roofed. */
function keep(x, z, w, h, roof) {
  const g = at([x, 0, z], 0, bit(w + 0.04, 0.07, w + 0.04, P.stoneDark, [0, 0, 0]), bit(w, h, w, P.stone, [0, 0, 0]), box(w + 0.05, 0.035, w + 0.05, P.stoneLight, [0, h, 0]), battlements([0, h + 0.035, 0], w + 0.05, 3, P.stone));
  // a few paler blocks keep the walls from looking cast
  for (const [a, b] of [[-0.25, 0.2], [0.22, 0.42], [-0.15, 0.68], [0.28, 0.8]]) g.add(bit(w * 0.28, 0.04, w + 0.012, P.stoneLight, [a * w, b * h, 0], 'btrl'), bit(w + 0.012, 0.04, w * 0.28, P.stoneLight, [0, b * h + 0.05, a * w], 'btfk'));
  g.add(slit(0.05, 0.11, [0, h * 0.62, w / 2]), slit(0.05, 0.11, [w / 2, h * 0.62, 0], HALF), slit(0.05, 0.11, [-w / 2, h * 0.62, 0], -HALF));
  if (roof) g.add(cyl(w * 0.4, w * 0.4, 0.08, P.stoneLight, [0, h + 0.03, 0], { sides: 8 }), cone(w * 0.58, 0.26, roof, [0, h + 0.1, 0]), ball(0.024, metal, [0, h + 0.37, 0]));
  return g;
}
function Barracks(level, seed) {
  const r = rngFrom(seed), root = group(), ticks = [], roof = mix(P.roofSlate, '#3f4c68', r() * 0.6);
  root.add(box(0.94, 0.014, 0.92, YARD));
  if (level === 1) {
    // a log hut behind a palisade
    root.add(at([-0.12, 0.01, -0.22], HALF, cabin(0.32, 0.21, 0.15, 0.54, P.wood, '#b98f4e')));
    for (const y of [0.06, 0.12, 0.18]) root.add(bit(0.56, 0.012, 0.335, P.woodDark, [-0.12, y, -0.22], 'tb'));
    root.add(door([-0.2, 0.01, -0.055], 0.11, 0.17, P.roofRed), pane([0.02, 0.13, -0.055], 0.09, 0.07));
    for (let i = 0; i < 5; i++) root.add(cyl(0.024, 0.026, 0.24 + r() * 0.03, i % 2 ? P.wood : P.woodLight, [0.235 + i * 0.054, 0, -0.38], { sides: 5 }), cone(0.024, 0.045, P.woodLight, [0.235 + i * 0.054, 0.25, -0.38], { sides: 5 }));
    flag(root, [0.24, 0, -0.1], 0.6, P.heart, ticks);
  } else if (level < 4) {
    // a stone hall; the next level adds a floor and a tower
    const w = level === 2 ? 0.84 : 0.62, h = level === 2 ? 0.3 : 0.52, x = level === 2 ? 0 : -0.14, z = -0.2, f = z + 0.18;
    root.add(bit(w + 0.03, 0.06, 0.39, P.stoneDark, [x, 0, z]), at([x, 0, z], HALF, cabin(0.36, h, 0.2, w, P.stone, roof, { rows: 4 })), door([x, 0.02, f], 0.14, 0.19, P.roofRed), chimney([x - w * 0.36, h + 0.08, z - 0.06], 0.22));
    for (const s of [-1, 1]) { root.add(pane([x + s * w * 0.21, 0.17, f], 0.075, 0.09)); if (level === 2) root.add(shield(0.09, s > 0 ? P.roofTeal : P.heart, [x + s * w * 0.38, 0.17, f + 0.01])); }
    if (level === 3) {
      root.add(box(w + 0.012, 0.03, 0.375, P.woodDark, [x, 0.27, z]));
      for (const s of [-1, 0, 1]) root.add(s ? pane([x + s * w * 0.3, 0.385, f], 0.075, 0.09) : shield(0.1, P.heart, [x, 0.385, f + 0.01]));
      root.add(keep(0.31, -0.22, 0.25, 0.86)); flag(root, [0.27, 0.88, -0.22], 0.34, P.heart, ticks);
    } else flag(root, [0.24, 0.42, z], 0.32, P.heart, ticks);
  } else {
    // a little castle: gatehouse between two roofed towers
    root.add(keep(-0.32, -0.21, 0.25, 0.8, roof), keep(0.32, -0.21, 0.25, 0.8, roof));
    root.add(bit(0.4, 0.54, 0.34, P.stone, [0, 0, -0.23]), box(0.42, 0.035, 0.38, P.stoneLight, [0, 0.54, -0.23]));
    for (let i = 0; i < 3; i++) root.add(bit(0.07, 0.06, 0.05, P.stone, [(i - 1) * 0.13, 0.575, -0.07]));
    root.add(at([0, 0.57, -0.26], HALF, cabin(0.24, 0.1, 0.16, 0.34, P.stoneLight, roof)));
    root.add(archWindow(0.19, 0.27, [0, 0.014, -0.058], 0, P.woodDark, P.stoneLight), ...[-1, 0, 1].map(s => box(0.01, 0.23, 0.034, P.iron, [s * 0.05, 0.014, -0.058])), box(0.17, 0.01, 0.034, P.iron, [0, 0.12, -0.058]));
    root.add(shield(0.15, P.heart, [0, 0.43, -0.045], smallHeart(0.095, 0.04, P.gold)), banner([-0.32, 0.45, -0.07], 0.1, 0.24, P.heart), banner([0.32, 0.45, -0.07], 0.1, 0.24, P.heart));
    for (const s of [-1, 1]) root.add(slit(0.045, 0.09, [s * 0.15, 0.36, -0.06]), lantern([s * 0.145, 0.22, -0.03]));
    flag(root, [0, 0.83, -0.26], 0.4, P.heart, ticks);
  }
  // the yard where they drill
  root.add(dummy([-0.3, 0.012, 0.24], 0.35), rack([0.3, 0.012, 0.12], level === 1 ? 0 : -0.25));
  if (level >= 2) root.add(target([0.3, 0.012, 0.36], -0.35), sack([-0.4, 0.012, 0.1], 0.9));
  if (level >= 3) root.add(dummy([-0.12, 0.012, 0.34], -0.2));
  return finish(root, ticks);
}

// ---------- watchtower ----------
/** Burning beacon: an iron bowl whose flame flickers. */
function beacon(root, [x, y, z], s, ticks) {
  root.add(cyl(0.06 * s, 0.03 * s, 0.045 * s, P.iron, [x, y, z], { sides: 8 }));
  const flame = live([x, y + 0.04 * s, z], cone(0.03 * s, 0.1 * s, glow, [0, 0, 0.012 * s], { sides: 5 }), cone(0.042 * s, 0.13 * s, '#ff8a2b', [-0.004 * s, 0, -0.01 * s], { sides: 5 }), ...[0, 1, 2].map(i => cone(0.02 * s, 0.075 * s, i ? '#ffb52e' : glow, [sin(i * 2.1) * 0.032 * s, 0, cos(i * 2.1) * 0.032 * s], { sides: 4 })));
  root.add(flame); ticks.push(t => { flame.scale.set(1, 1 + 0.16 * sin(t * 9 + x) + 0.1 * sin(t * 14.3), 1); flame.rotation.y = t * 1.3; });
}
/** mask: like buildWall; the sides where a wall arrives get a stretch of wall. */
export function buildWatchtower(level, seed, mask = 0) {
  const r = rngFrom(seed), root = group(), ticks = [], roof = mix(P.roofSlate, P.roofTeal, r() * 0.4);
  for (const [bit4, turn] of ARMS) if (mask & bit4) root.add(wallArm(turn, 0.2, 0.5, 2));
  if (level === 1) {
    // a crow's nest on four splayed legs
    const y = 0.64, foot = 0.24, top = 0.15;
    for (const s of [-1, 1]) for (const e of [-1, 1]) root.add(beam([s * foot, 0, e * foot], [s * top, y + 0.02, e * top], 0.036, P.woodDark), cyl(0.045, 0.055, 0.05, P.stone, [s * foot, 0, e * foot], { sides: 6 }), box(0.022, 0.26, 0.022, P.woodDark, [s * 0.15, y, e * 0.15]));
    for (const e of [-1, 1]) root.add(beam([-0.215, 0.14, e * 0.22], [0.17, 0.52, e * 0.17], 0.018, P.wood), beam([e * 0.22, 0.14, 0.215], [e * 0.17, 0.52, -0.17], 0.018, P.wood));
    root.add(box(0.4, 0.028, 0.4, P.woodLight, [0, y, 0]));
    for (const [w, d, x, z] of [[0.38, 0.016, 0, 0.18], [0.38, 0.016, 0, -0.18], [0.016, 0.38, 0.18, 0], [0.016, 0.38, -0.18, 0]]) root.add(box(w, 0.085, d, P.wood, [x, y + 0.03, z]));
    root.add(taper(0.46, 0.2, 0.46, 0.03, 0.03, P.thatch, [0, y + 0.25, 0]), lantern([0, y + 0.16, 0]));
    for (const s of [-1, 1]) root.add(beam([s * 0.04, 0, 0.3], [s * 0.04, y + 0.02, 0.2], 0.014, P.woodDark));
    for (let i = 1; i < 8; i++) root.add(box(0.08, 0.012, 0.014, P.woodLight, [0, y * i / 8, 0.3 - 0.1 * i / 8]));
    flag(root, [0, y + 0.43, 0], 0.2, P.heart, ticks);
  } else {
    // a round stone tower that keeps getting taller
    const h = [0, 0.5, 0.86, 1.14][level - 1], rb = [0, 0.23, 0.235, 0.25][level - 1], rt = rb - 0.045, n = 12, rad = y => rb + (rt - rb) * y / h;
    root.add(cyl(rb + 0.05, rb + 0.08, 0.07, P.stoneDark, [0, 0, 0], { sides: n }), cyl(rt, rb, h, P.stone, [0, 0, 0], { sides: n }));
    for (let i = 0, count = 6 + level * 5; i < count; i++) { const a = i * 2.4 + r(), y = 0.1 + (h - 0.2) * i / count; root.add(at([0, y, 0], a, bit(0.075, 0.045, 0.03, STONES[1 + i % 3], [0, 0, rad(y) - 0.012], 'bk'))); }
    root.add(door([0, 0.02, rb - 0.008], 0.11, 0.19, P.roofRed), box(0.18, 0.03, 0.09, P.stoneLight, [0, 0, rb + 0.05]));
    for (let k = 0; k < level - 1; k++) for (const a of k % 2 ? [0, 2.4] : [0.9, -0.9]) { const y = 0.3 + k * 0.26; root.add(slit(0.045, 0.1, [sin(a) * rad(y) * 0.985, y, cos(a) * rad(y) * 0.985], a)); }
    if (level === 2) {
      // timber lookout on top
      root.add(cyl(rt + 0.07, rt, 0.05, P.woodDark, [0, h - 0.01, 0], { sides: 8 }), cyl(rt + 0.07, rt + 0.07, 0.09, P.wood, [0, h + 0.04, 0], { sides: 8 }), cyl(rt + 0.075, rt + 0.075, 0.016, P.woodLight, [0, h + 0.13, 0], { sides: 8 }));
      for (let i = 0; i < 4; i++) { const a = i * HALF + PI / 4; root.add(box(0.026, 0.22, 0.026, P.woodDark, [sin(a) * (rt + 0.02), h + 0.1, cos(a) * (rt + 0.02)])); }
      root.add(cone(rt + 0.12, 0.24, roof, [0, h + 0.31, 0]), lantern([0, h + 0.2, 0])); flag(root, [0, h + 0.53, 0], 0.2, P.heart, ticks);
    } else {
      // corbelled crown with battlements
      const R = rt + 0.055, y = h + 0.09;
      root.add(cyl(R, rt - 0.01, 0.07, P.stoneDark, [0, h - 0.03, 0], { sides: n }), cyl(R, R, 0.05, P.stoneLight, [0, h + 0.04, 0], { sides: n }));
      for (let i = 0; i < 8; i++) root.add(at([0, y, 0], (i + 0.5) * PI / 4, bit(0.085, 0.065, 0.045, P.stone, [0, 0, R - 0.02])));
      if (level === 3) { beacon(root, [0, y, 0], 1.7, ticks); flag(root, [-0.13, y, -0.1], 0.42, P.heart, ticks); root.add(banner([0, h * 0.82, rad(h * 0.72) + 0.02], 0.11, 0.28, P.heart)); }
      else {
        // a second drum with the great beacon under a gilded roof
        root.add(cyl(0.125, 0.135, 0.12, P.stone, [0, y - 0.01, 0], { sides: 10 }), cyl(0.15, 0.15, 0.025, P.stoneLight, [0, y + 0.11, 0], { sides: 10 }));
        for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; root.add(box(0.022, 0.2, 0.022, P.woodDark, [sin(a) * 0.125, y + 0.13, cos(a) * 0.125])); }
        beacon(root, [0, y + 0.13, 0], 1.25, ticks);
        root.add(cone(0.215, 0.3, roof, [0, y + 0.33, 0], { sides: 10 }), cyl(0.215, 0.215, 0.018, metal, [0, y + 0.32, 0], { sides: 10 }), ball(0.032, metal, [0, y + 0.64, 0]));
        flag(root, [0, y + 0.64, 0], 0.24, P.heart, ticks);
        for (const a of [-0.75, 0, 0.75]) root.add(at([0, 0, 0], a, banner([0, h * 0.86, rad(h * 0.74) + 0.018], 0.1, 0.32, a ? P.roofTeal : P.heart)));
        root.add(cyl(rad(0.24) + 0.014, rad(0.24) + 0.016, 0.028, metal, [0, 0.24, 0], { sides: n }));
      }
    }
  }
  if (level >= 2) root.add(sack([0.33, 0, 0.24], 0.9), at([-0.3, 0, 0.28], 0.4, box(0.11, 0.1, 0.11, P.woodLight), box(0.12, 0.018, 0.12, P.woodDark, [0, 0.086, 0])));
  else root.add(bush([-0.34, 0, 0.02], 0.055), sack([0.32, 0, 0.12], 0.8));
  if (level >= 4) for (const s of [-1, 1]) root.add(streetLamp(s * 0.17, 0.41, 0.22));
  return finish(root, ticks);
}

// ---------- wall ----------
const WALL_H = 0.3, WALL_W = 0.18;
/** Neighbour bits (like roadMask) and how far to turn a piece that points to +x. */
const ARMS = [[4, 0], [8, -HALF], [1, PI], [2, HALF]];
/** Stretch of wall from a to b along +x, then turned. Battlements stand so that the rhythm runs on into the next tile. */
function wallArm(turn, a, b, teeth, trim = true) {
  const len = b - a, x = (a + b) / 2, g = at([0, 0, 0], turn, bit(len, WALL_H, WALL_W, P.stone, [x, 0, 0], 'bl'), bit(len, 0.055, WALL_W + 0.05, P.stoneDark, [x, 0, 0], 'bl'));
  if (trim) g.add(bit(len, 0.025, WALL_W + 0.03, P.stoneLight, [x, WALL_H - 0.03, 0], 'lr'));
  for (let i = 0; i < teeth; i++) for (const s of [-1, 1]) g.add(bit(0.085, 0.065, 0.045, P.stoneLight, [0.5 - 0.0825 - i * 0.165, WALL_H, s * (WALL_W / 2 - 0.012)]));
  return g;
}
/** mask: 1 = x-1, 2 = y-1, 4 = x+1, 8 = y+1. */
export function buildWall(mask, seed) {
  const r = rngFrom(seed * 5 + mask), root = group(), arms = ARMS.filter(([b]) => mask & b), straight = mask === 5 || mask === 10;
  const course = (x, y, z, w = 0.1) => root.add(bit(w, 0.045, WALL_W + 0.012, STONES[1 + Math.floor(r() * 3)], [x, y, z], 'tb'));
  if (straight) {
    const g = at([0, 0, 0], mask === 5 ? 0 : HALF); root.add(g);
    if (seed % 4 === 1) {
      // a gate with a heart above it
      for (const s of [0, PI]) g.add(wallArm(s, 0.2, 0.5, 2, false), at([0, 0, 0], s, bit(0.1, 0.42, 0.27, P.stone, [0.17, 0, 0]), bit(0.115, 0.05, 0.285, P.stoneDark, [0.17, 0, 0], 'bt'),
        part(new THREE.ShapeGeometry(heartShape(0.09), 2), P.heart, [0, 0.36, 0.123]), bit(0.075, 0.065, 0.05, P.stoneLight, [0.1825, 0.42, 0.11]), bit(0.075, 0.065, 0.05, P.stoneLight, [0, 0.42, 0.11])));
      g.add(bit(0.24, 0.12, 0.24, P.stoneLight, [0, 0.3, 0], 'rl'), prism([[-0.12, 0], [0.12, 0], [0.12, 0.2], [0.07, 0.27], [0, 0.295], [-0.07, 0.27], [-0.12, 0.2]], 0.16, P.wood), box(0.012, 0.28, 0.17, P.woodDark), box(0.24, 0.02, 0.17, P.iron, [0, 0.07, 0]), box(0.24, 0.02, 0.17, P.iron, [0, 0.19, 0]));
    } else {
      for (const s of [0, PI]) g.add(wallArm(s, 0, 0.5, 3));
      if (seed % 4 === 2) g.add(...[-1, 1].map(s => at([0, 0, 0], s > 0 ? 0 : PI, bit(0.13, WALL_H - 0.02, 0.05, P.stoneLight, [0, 0, 0.1], 'bk')))); // buttress
      if (seed % 4 === 3) g.add(...[0, 1, 2, 3, 4].map(i => ball(0.062 - i * 0.004, i % 2 ? P.leaf : P.leafDark, [-0.25 + sin(i * 2) * 0.035, 0.03 + i * 0.056, 0.095], { detail: 0, scale: [1.25, 1, 0.5] }))); // ivy
      if (!(seed % 4)) g.add(lantern([0.02, 0.17, 0.125]), box(0.012, 0.012, 0.05, P.iron, [0.02, 0.222, 0.11]));
    }
    if (mask === 5) for (const [x, y] of [[-0.36, 0.08], [0.33, 0.16], [-0.42, 0.19], [0.4, 0.07]]) course(x, y, 0);
    return finish(root, []);
  }
  // corners, ends and crossings meet in a small square tower
  const w = 0.27, h = 0.42;
  for (const [, turn] of arms) root.add(wallArm(turn, w / 2, 0.5, 2, arms.length < 3));
  root.add(bit(w, h, w, P.stone, [0, 0, 0]), bit(w + 0.045, 0.065, w + 0.045, P.stoneDark, [0, 0, 0]), bit(w + 0.04, 0.03, w + 0.04, P.stoneLight, [0, h, 0], ''));
  for (const a of [-1, 1]) for (const b of [-1, 1]) root.add(bit(0.09, 0.065, 0.09, P.stone, [a * (w / 2 - 0.025), h + 0.03, b * (w / 2 - 0.025)]));
  if (arms.length < 3) {
    if (!(mask & 8)) root.add(lantern([0, 0.25, w / 2 + 0.03]));
    if (arms.length < 2) root.add(cone(0.13, 0.17, P.roofSlate, [0, h + 0.03, 0], { sides: 4, rot: [0, PI / 4, 0] }), ball(0.02, P.gold, [0, h + 0.21, 0], { detail: 0 }));
  }
  return finish(root, []);
}

// ---------- canal ----------
const CANAL = { half: 0.2, lip: 0.055, bed: 0.012, water: 0.034, rim: 0.056 };
/** Mesh from loose four-cornered faces, each turned towards its normal. */
function faces(quads, color) {
  const v = [], a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3();
  for (const [p, up] of quads) {
    a.set(...p[1]).sub(n.set(...p[0])); b.set(...p[2]).sub(n);
    const q = a.cross(b).dot(n.set(...up)) > 0 ? p : [p[0], p[3], p[2], p[1]];
    v.push(...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
  return part(g, color);
}
/** The banks of a canal: open lines of [x, z], each from one mouth to the next with the water on the left. */
function banks(mask, h, R) {
  if (!mask) return [Array.from({ length: 17 }, (_, i) => [cos(i / 16 * TAU) * R, sin(i / 16 * TAU) * R])];
  const arms = [[4, 0], [8, 1], [1, 2], [2, 3]].filter(([b]) => mask & b).map(([, q]) => q), alpha = Math.asin(Math.min(1, h / R));
  return arms.map((q, i) => {
    const line = [], put = (k, x, z) => { const [c, s] = [[1, 0], [0, 1], [-1, 0], [0, -1]][k]; line.push([x * c - z * s, x * s + z * c]); };
    const next = arms[(i + 1) % arms.length], turn = (next - q + 4) % 4 || 4, soft = 0.1;
    const run = (k, from, to, side) => { for (let j = 0; j < 2; j++) put(k, from + (to - from) * j / 2, side); };
    const end = turn === 1 ? h + soft : R * cos(alpha);
    if (turn === 2 && end < 0.01) { for (let j = 0; j <= 7; j++) put(q, 0.5 - j / 7, h); return line; } // straight on
    run(q, 0.5, end, h);
    if (turn === 1) for (let k = 0; k <= 3; k++) { const u = k / 3; put(q, h + soft * (1 - u) ** 2, h + soft * u ** 2); }
    else { const span = turn * HALF - 2 * alpha, steps = Math.round(span / 0.42); for (let k = 0; k <= steps; k++) { const a = alpha + span * k / steps; put(q, cos(a) * R, sin(a) * R); } }
    const back = []; for (let j = 1; j >= 0; j--) back.push(end + (0.5 - end) * (1 - j / 2));
    back.forEach(x => put(next, x, -h));
    return line;
  });
}
/** mask: 1 = x-1, 2 = y-1, 4 = x+1, 8 = y+1. */
/** A copper pipe in the corner of a tile, so that it leaves room for whatever stands there. sprays: arcs of drops turn around its head. */
export function buildSprinkler(sprays, seed) {
  const x = 0.37, z = 0.37, top = 0.7, copper = '#c8703c', dark = '#7d4327', root = group();
  root.add(cyl(0.1, 0.12, 0.07, P.stone, [x, 0, z], { sides: 8 }), cyl(0.036, 0.042, top - 0.07, copper, [x, 0.07, z], { sides: 7 }), cyl(0.056, 0.056, 0.045, dark, [x, 0.3, z], { sides: 7 }),
    cyl(0.055, 0.055, 0.022, P.roofRed, [x + 0.09, 0.31, z], { sides: 8, rot: [0, 0, Math.PI / 2] }));
  const head = group(); head.userData.live = true; head.position.set(x, top, z);
  head.add(cyl(0.07, 0.048, 0.07, dark, [0, 0, 0], { sides: 8 }));
  for (const s of [-1, 1]) {
    head.add(box(0.17, 0.034, 0.034, copper, [s * 0.1, 0.03, 0]), box(0.04, 0.05, 0.05, dark, [s * 0.2, 0.024, 0]));
    if (sprays) for (let i = 0; i < 6; i++) { // drops on their way, smaller as they fly
      const t = (i + 0.6) / 6;
      head.add(part(new THREE.OctahedronGeometry(0.046 - t * 0.016, 0), '#8fd6ea', [s * (0.2 + t * 0.5), 0.05 + t * 0.62 - t * t * 1.05, s * t * t * 0.16], { scale: [1.5, 1, 1] }));
    }
  }
  root.add(head); bake(root);
  if (sprays) root.userData.tick = t => { head.rotation.y = t * 1.5 + seed * 0.8; };
  return root;
}
export function buildCanal(mask, seed) {
  const r = rngFrom(seed * 7 + mask), root = group(), n = [1, 2, 4, 8].filter(b => mask & b).length, { half, lip, bed, rim } = CANAL;
  const R = n === 0 ? 0.33 : n === 1 ? 0.27 : half, inside = [], byTone = STONES.map(() => []);
  for (const line of banks(mask, half, R)) {
    const last = line.length - 1, closed = !mask, dir = i => { const d = [line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1]], l = Math.hypot(...d); return [-d[1] / l, d[0] / l]; };
    const inner = line.map(([x, z], i) => {
      const a = dir(i ? i - 1 : closed ? last - 1 : 0), b = dir(i < last ? i : closed ? 0 : last - 1), s = [a[0] + b[0], a[1] + b[1]], k = lip * 2 / (s[0] ** 2 + s[1] ** 2);
      return [x + s[0] * k, z + s[1] * k];
    });
    inside.push(...inner);
    for (let i = 0; i < last; i++) {
      // one coping stone: top, the side to the water and the side to the grass
      const [a, b, c, d] = [line[i], line[i + 1], inner[i + 1], inner[i]], y = rim + r() * 0.008, [nx, nz] = dir(i), up = ([x, z], h) => [x, h, z];
      byTone[Math.floor(r() * 4)].push([[up(a, y), up(b, y), up(c, y), up(d, y)], [0, 1, 0]], [[up(d, y), up(c, y), up(c, 0), up(d, 0)], [nx, 0, nz]], [[up(a, y), up(b, y), up(b, 0), up(a, 0)], [-nx, 0, -nz]]);
    }
  }
  byTone.forEach((quads, i) => quads.length && root.add(faces(quads, STONES[i])));
  // a dark bed under the water; both end under the stones, well clear of the ground and of each other
  const w = half - 0.02, floor = '#256f80', sheet = new THREE.ShapeGeometry(new THREE.Shape(inside.map(([x, z]) => new THREE.Vector2(x, -z)))); sheet.rotateX(-HALF);
  for (const [b, turn] of ARMS) if (mask & b) root.add(at([0, 0, 0], turn, faces([[[[0, bed, -w], [0.5, bed, -w], [0.5, bed, w], [0, bed, w]], [0, 1, 0]]], floor)));
  if (n < 2 || (n === 2 && mask !== 5 && mask !== 10)) { const c = new THREE.CircleGeometry(R - 0.02, 12); c.rotateX(-HALF); root.add(part(c, floor, [0, bed + 0.0005, 0])); }
  else root.add(faces([[[[-w, bed, -w], [w, bed, -w], [w, bed, w], [-w, bed, w]], [0, 1, 0]]], floor));
  root.add(part(sheet, water, [0, CANAL.water, 0]));
  // light on the ripples
  for (let i = 0; i < 4; i++) { const [b, turn] = ARMS[i], z = (r() - 0.5) * 0.18, x = 0.2 + r() * 0.14, l = 0.05 + r() * 0.05; if (mask & b) root.add(at([0, 0, 0], turn, faces([[[[x, 0.038, z], [x + l, 0.038, z - 0.006], [x + l * 1.6, 0.038, z], [x + l, 0.038, z + 0.006]], [0, 1, 0]]], '#8ed6dd'))); }

  const straight = mask === 5 || mask === 10, pad = (x, z, s) => root.add(part(new THREE.CylinderGeometry(s, s, 0.006, 8, 1, false, 0.35, TAU - 0.7), P.leafLight, [x, CANAL.water + 0.005, z], { rot: [0, r() * 6, 0] }));
  if (straight && seed % 4 === 1) {
    // flat footbridge, wide enough to carry a sack across
    const g = at([0, 0.066, 0], mask === 5 ? 0 : HALF);
    for (let i = 0; i < 5; i++) g.add(box(0.064, 0.018, 0.47 + (i % 2) * 0.014, i % 2 ? P.woodLight : P.wood, [(i - 2) * 0.07, 0, 0]));
    for (const s of [-1, 1]) { g.add(box(0.016, 0.014, 0.44, P.woodDark, [s * 0.165, 0.1, 0])); for (const e of [-1, 1]) g.add(bit(0.02, 0.115, 0.02, P.woodDark, [s * 0.165, 0, e * 0.21])); }
    root.add(g);
  } else if (straight && seed % 4 === 3) {
    root.add(at([0.1, 0.066, 0.1], mask === 5 ? 0.12 : HALF + 0.12, box(0.085, 0.016, 0.46, P.woodLight, [0, 0, mask === 5 ? -0.1 : 0]))); // a plank to step over
  }
  if (straight && seed % 4 !== 1) for (let i = 0; i < 3; i++) { // rushes on the bank
    const u = -0.32 + i * 0.03, side = 0.225; root.add(cone(0.01, 0.1 + r() * 0.05, i % 2 ? P.leaf : P.leafDark, mask === 5 ? [u, 0, -side] : [side, 0, u], { sides: 4, rot: [0, 0, (r() - 0.5) * 0.4] }));
  }
  if (n === 1 || !n) { pad(0.06, -0.05, 0.045); pad(-0.07, 0.06, 0.035); root.add(cone(0.02, 0.03, '#ff9fb5', [0.06, CANAL.water + 0.036, -0.05], { sides: 6, rot: [PI, 0, 0] })); }
  if (straight && !(seed % 4)) pad(0.05, 0.04, 0.036);
  return finish(root, []);
}

// ---------- plaza ----------
const bench = (pos, ry, l = 0.17) => at(pos, ry, box(l, 0.014, 0.052, P.woodLight, [0, 0.05, 0]), box(l, 0.04, 0.012, P.woodLight, [0, 0.082, -0.026]), ...[-1, 1].map(s => box(0.016, 0.05, 0.046, P.iron, [s * l * 0.4, 0, 0])));
function Plaza(level, seed) {
  const r = rngFrom(seed), root = group(), ticks = [], L = level, cz = L >= 3 ? 0.1 : 0.02;
  // paving: a frame, a chequer, and rings round the fountain
  root.add(box(0.96, 0.02, 0.96, L >= 4 ? P.stoneLight : P.stone), box(0.9, 0.026, 0.9, L >= 3 ? '#e6cfa4' : P.path));
  const n = 5; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if ((i + j) % 2 === 0) root.add(bit(0.168, 0.031, 0.168, L >= 4 ? '#e9a99a' : L >= 2 ? P.stoneLight : STONES[Math.floor(r() * 4)], [(i - 2) * 0.176, 0, (j - 2) * 0.176], 'brlfk'));
  const fr = 0.13 + L * 0.018;
  root.add(cyl(fr + 0.075, fr + 0.075, 0.036, L >= 2 ? P.roofRose : P.stoneDark, [0, 0, cz], { sides: 20 }), cyl(fr + 0.055, fr + 0.055, 0.04, P.stoneLight, [0, 0, cz], { sides: 20 }));

  // fountain: a basin, then one more bowl with every level
  const stone = L >= 4 ? '#fbf1dd' : P.stoneLight;
  root.add(cyl(fr + 0.02, fr + 0.01, 0.1, stone, [0, 0.03, cz], { sides: 12 }), ring(fr + 0.008, 0.016, L >= 4 ? metal : P.stone, [0, 0.132, cz], { rot: [HALF, 0, 0] }), cyl(fr - 0.012, fr - 0.012, 0.005, '#58bccb', [0, 0.128, cz], { sides: 16 }), cyl(fr - 0.01, fr - 0.01, 0.004, water, [0, 0.136, cz], { sides: 16 }));
  root.add(cyl(0.028, 0.045, 0.14 + L * 0.02, stone, [0, 0.12, cz], { sides: 8 }));
  let y = 0.26 + L * 0.02;
  const bowls = L === 1 ? [0.065] : L < 4 ? [0.095, 0.055] : [0.115, 0.075];
  bowls.forEach((b, i) => { root.add(cyl(b, b * 0.35, 0.045, stone, [0, y, cz], { sides: 10 }), cyl(b - 0.012, b - 0.012, 0.005, '#8fd9e2', [0, y + 0.045, cz], { sides: 10 })); y += 0.045; if (i < bowls.length - 1) { root.add(cyl(0.02, 0.028, 0.09, stone, [0, y, cz], { sides: 7 })); y += 0.09; } });
  if (L >= 4) { root.add(puffyHeart(0.17, 0.085, metal, [0, y + 0.1, cz])); }
  // falling drops, turning slowly
  const spray = live([0, 0.13, cz]), jets = 4 + L, reach = fr * 0.72, height = L >= 4 ? 0.3 : y - 0.07;
  for (let i = 0; i < jets; i++) for (let k = 0; k < 4; k++) { const a = i / jets * TAU, u = (k + 0.5 + (i % 2) * 0.4) / 4.6; spray.add(bead(0.009 + (k % 2) * 0.004, k % 2 ? '#c9eff6' : '#9fdfea', [sin(a) * (0.03 + u * reach), height * (1 - u * u), cos(a) * (0.03 + u * reach)])); }
  root.add(spray); ticks.push(t => { spray.rotation.y = t * 0.5; spray.scale.y = 1 + 0.07 * sin(t * 3.1); });

  // around it
  const spots = [[-0.4, 0.4], [0.4, 0.4], [-0.4, -0.4], [0.4, -0.4]], lampH = 0.36 + L * 0.03;
  if (L === 1) root.add(bench([-0.33, 0.026, 0.05], HALF), bench([0.33, 0.026, 0.05], -HALF), ...spots.map(([x, z]) => at([x, 0.02, z], 0, box(0.1, 0.05, 0.1, P.wood), bush([0, 0.03, 0], 0.05, P.heart))));
  else {
    for (const [x, z] of spots.slice(0, L >= 3 ? 2 : 4)) root.add(at([x, 0.02, z], 0, cyl(0.03, 0.04, 0.04, P.stoneDark, [0, 0, 0], { sides: 6 }), cyl(0.01, 0.014, lampH, L >= 4 ? P.gold : P.iron, [0, 0, 0], { sides: 6 }), box(0.055, 0.06, 0.055, glow, [0, lampH, 0]), cone(0.052, 0.04, P.iron, [0, lampH + 0.06, 0], { sides: 4, rot: [0, PI / 4, 0] })));
    root.add(bench([-0.37, 0.026, 0.16], HALF), bench([0.37, 0.026, 0.16], -HALF));
  }
  if (L === 2) for (const [a, b] of [[0, 1], [2, 3], [0, 2], [1, 3]]) root.add(garland([spots[a][0], lampH, spots[a][1]], [spots[b][0], lampH, spots[b][1]], 7, 0.07));
  if (L >= 3) {
    // the stage: planks, a striped canopy and curtains
    const z = -0.31, w = L >= 4 ? 0.7 : 0.6, h = L >= 4 ? 0.48 : 0.38, d = 0.24, a = L >= 4 ? P.heart : P.roofTeal;
    root.add(box(w, 0.08, d, P.wood, [0, 0.026, z]), box(w + 0.03, 0.016, d + 0.03, P.woodLight, [0, 0.104, z]), box(0.16, 0.05, 0.05, P.woodLight, [0, 0.026, z + d / 2 + 0.03]));
    root.add(box(w - 0.02, h - 0.02, 0.016, dark(a, 0.25), [0, 0.12, z - d / 2 + 0.02]));
    for (const s of [-1, 1]) root.add(cyl(0.014, 0.016, h, L >= 4 ? P.gold : P.woodDark, [s * (w / 2 - 0.02), 0.12, z + d / 2 - 0.015], { sides: 6 }), cyl(0.045, 0.03, h - 0.04, a, [s * (w / 2 - 0.05), 0.12, z - 0.05], { sides: 6 }));
    const m = L >= 4 ? 9 : 7;
    for (let i = 0; i < m; i++) { const x = ((i + 0.5) / m - 0.5) * (w + 0.04), c = i % 2 ? P.cream : a, k = Math.abs(i - (m - 1) / 2) / m; root.add(part(new THREE.BoxGeometry((w + 0.04) / m, 0.016, d + 0.08), c, [x, 0.12 + h + 0.035 - k * 0.09, z], { rot: [0.24, 0, 0] }), prism([[-0.5, 0.02], [-0.5, -0.03], [0, -0.06], [0.5, -0.03], [0.5, 0.02]].map(([p, q]) => [p * (w + 0.04) / m, q]), 0.01, c, [x, 0.12 + h - k * 0.09, z + d / 2 + 0.035])); }
    if (L === 3) root.add(smallHeart(0.1, 0.03, P.heart, [0, 0.12 + h + 0.03, z + d / 2 + 0.05]));
    // garlands from the stage to the lamps
    for (const s of [-1, 1]) root.add(garland([s * w / 2, 0.1 + h, z + d / 2], [s * 0.4, lampH + 0.03, 0.4], L >= 4 ? 10 : 7, 0.08, L >= 4));
    root.add(garland([-0.4, lampH + 0.02, 0.4], [0.4, lampH + 0.02, 0.4], L >= 4 ? 12 : 8, 0.09, L >= 4));
    if (L >= 4) for (const s of [-1, 1]) {
      root.add(lantern([s * 0.2, 0.125, z + 0.08]), at([s * 0.4, 0.02, 0.29], 0, box(0.09, 0.05, 0.12, P.stoneLight), ...[0, 1, 2, 3].map(i => ball(0.03, i % 2 ? P.roofRose : '#ffd15c', [(i % 2 - 0.5) * 0.045, 0.06, (Math.floor(i / 2) - 0.5) * 0.06], { detail: 0 }))));
      flag(root, [s * (w / 2 - 0.02) - (s > 0 ? 0.08 : 0), 0.12 + h, z + d / 2 - 0.1], 0.27, s > 0 ? P.heart : '#ffd15c', ticks);
    }
  }
  return finish(root, ticks);
}

// ---------- great oak ----------
function GreatOak(level, seed) {
  const rng = rngFrom(seed + 40), L = level - 1, tree = live([0, 0, 0]), still = group(), add = (...p) => tree.add(...p);
  const H = [1.02, 1.22, 1.4, 1.58][L], R = [0.37, 0.42, 0.46, 0.475][L], r = [0.08, 0.1, 0.12, 0.14][L], fork = [0.42, 0.48, 0.54, 0.58][L], bark = '#7d573a', bend = seed % 2 ? 0.03 : -0.03;
  // trunk with a flared foot, roots over the grass, four boughs
  const knee = [bend, fork * 0.45, -0.02], neck = [-bend * 0.6, fork, -0.04];
  add(limb([0, -0.01, 0], [bend * 0.4, fork * 0.14, 0], r * 1.75, r * 1.2, bark, 9), limb([bend * 0.4, fork * 0.13, 0], knee, r * 1.22, r * 0.96, bark, 9), limb([knee[0], knee[1] - 0.02, knee[2]], neck, r * 0.98, r * 0.9, bark, 9), limb([neck[0], neck[1] - 0.03, neck[2]], [0, H - R * 0.5, -0.04], r * 0.8, r * 0.3, bark, 7));
  for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + 0.3 + rng() * 0.3, l = r * (2.2 + rng() * 0.7); add(limb([sin(a) * r * 0.6, r * 1.3, cos(a) * r * 0.6], [sin(a) * l * 0.65, r * 0.25, cos(a) * l * 0.65], r * 0.55, r * 0.34, bark, 5), limb([sin(a) * l * 0.6, r * 0.3, cos(a) * l * 0.6], [sin(a) * l, -0.015, cos(a) * l], r * 0.34, r * 0.1, bark, 4)); }
  // crown: a wide skirt that lifts at the front so the trunk shows, a waist and a sunlit top
  const clumps = [], greens = [P.leafDark, '#5b9a45', '#4c8c42'], sun = ['#8fc04e', '#a9cc58', P.leafLight];
  const lower = 7, cr = R * 0.45;
  for (let i = 0; i < lower - (L >= 3 ? 1 : 0); i++) { const a = PI + (i - (lower - 1) / 2) * TAU / (lower + 0.25) + (rng() - 0.5) * 0.12, d = R - cr, front = Math.max(0, cos(a)); clumps.push([[sin(a) * d, fork + cr * 0.55 + front * 0.14 + rng() * 0.03, cos(a) * d], cr * (0.95 + rng() * 0.1 - front * 0.1), greens[i % 3]]); }
  for (let i = 0; i < 4; i++) { const a = i * HALF + 0.6 + rng() * 0.3; clumps.push([[sin(a) * R * 0.38, fork + (H - fork) * 0.47 + rng() * 0.03, cos(a) * R * 0.38 - 0.02], R * 0.5, i % 2 ? P.leaf : '#7db84c']); }
  clumps.push([[0.01, H - R * 0.42, -0.03], R * 0.46, sun[1]], [[-R * 0.3, H - R * 0.68, R * 0.22], R * 0.3, sun[0]]);
  if (L >= 2) clumps.push([[R * 0.34, H - R * 0.6, R * 0.12], R * 0.3, sun[2]]);
  for (const [p, rad, color] of clumps) add(lump(rad, color, p, rng, { scale: [1, 0.84, 1], rot: [0, rng() * 6, 0], rough: 0.14 }));
  for (const i of [0, 2, 4, 5]) { const [p] = clumps[i]; add(limb([neck[0], fork * 0.82, neck[2]], [p[0] * 0.85, p[1] - cr * 0.3, p[2] * 0.85], r * 0.5, r * 0.22, bark, 5)); }
  /** Spots on the outside of the crown that the camera sees. */
  const outside = (n, low, put) => { for (let i = 0, tries = 0; i < n && tries < 400; tries++) {
    const [p, rad] = clumps[tries % clumps.length], a = rng() * TAU, up = low + rng() * (0.95 - low), s = Math.sqrt(1 - up * up), q = [p[0] + sin(a) * s * rad, p[1] + up * rad * 0.84, p[2] + cos(a) * s * rad];
    if (Math.abs(q[0]) > 0.47 || Math.abs(q[2]) > 0.47 || clumps.some(([o, or]) => o !== p && Math.hypot(q[0] - o[0], (q[1] - o[1]) / 0.84, q[2] - o[2]) < or * 1.03)) continue;
    put(q, i++);
  } };
  outside([6, 10, 14, 16][L], 0.05, (q, i) => add(bead(0.024 + (i % 2) * 0.006, i % 3 ? P.gold : '#ffe9a8', q, { scale: [0.85, 1.2, 0.85], rot: [rng(), rng() * 3, 0] }))); // golden acorns

  // lanterns hang from the boughs
  const hang = [[0.24, 0.24], [-0.27, 0.2], [0.36, -0.02], [-0.37, -0.04], [-0.1, 0.35], [0.14, 0.36], [0.3, -0.24], [-0.3, -0.26]].slice(0, 2 + L * 2);
  hang.forEach(([x, z], i) => { const k = R / 0.475, y = fork * (i % 2 ? 0.62 : 0.76) + (i > 3 ? 0.06 : 0); add(box(0.006, fork + 0.12 - y, 0.006, P.woodDark, [x * k, y + 0.05, z * k]), at([x * k, y, z * k], 0, box(0.045, 0.055, 0.045, glow), cone(0.044, 0.03, P.iron, [0, 0.055, 0], { sides: 4, rot: [0, PI / 4, 0] }))); });
  // swing
  let swing;
  if (L >= 1) {
    const y = fork * 0.98, x = 0.3; add(limb([0.03, y - 0.1, 0], [0.42, y + 0.02, 0.12], r * 0.34, 0.016, bark, 5));
    swing = live([x, y - 0.02, 0.09], ...[-0.06, 0.06].map(s => box(0.01, y - 0.17, 0.01, P.sand, [s, 0.17 - y, 0])), box(0.17, 0.02, 0.075, P.heart, [0, 0.155 - y, 0])); add(swing);
  }
  // under the tree
  if (L >= 1) for (let i = 0; i < 7; i++) if (i !== 1 || L < 2) still.add(at([0, 0, 0], (i - 1) / 7 * TAU, box(0.15, 0.015, 0.055, P.woodLight, [0, 0.062, r * 1.75 + 0.05]), box(0.018, 0.062, 0.045, P.woodDark, [0, 0, r * 1.75 + 0.05])));
  if (L === 0) still.add(bench([-0.29, 0, 0.27], 0.5));
  if (L >= 2) { // the door of whoever lives here
    const z = r * 1.28; still.add(at([bend * 0.4, 0, z], 0, group(archWindow(0.095, 0.17, [0, 0.03, 0.02], 0, P.roofRed, P.woodLight), ball(0.008, metal, [0.025, 0.1, 0.038], { detail: 0 }), box(0.14, 0.03, 0.07, P.stoneLight, [0, 0, 0.05])))); add(slit(0.05, 0.075, [knee[0], fork * 0.52, knee[2] + r * 0.88]));
    for (let i = 0; i < 4; i++) still.add(cyl(0.045, 0.05, 0.014, STONES[i], [sin(i * 1.7) * 0.025, 0, 0.27 + i * 0.058], { sides: 6, rot: [0, i, 0] }));
  }
  const rim = [0.4, 0.42, 0.435, 0.44][L], count = [8, 12, 16, 20][L];
  for (let i = 0; i < count; i++) { const a = i / count * TAU + 0.2; if (cos(a) > 0.93 && L >= 2) continue; still.add(i % 3 ? flower([sin(a) * rim, 0, cos(a) * rim], ['#fff3e0', P.heart, '#ffd15c', P.roofRose][i % 4], 0.05 + rng() * 0.025) : lump(0.032, STONES[i % 4], [sin(a) * rim, 0.014, cos(a) * rim], rng, { detail: 0 })); }
  if (L >= 3) {
    // a tree house looks out of the crown, fairy lights wind through the leaves
    const y = fork + 0.01, x = -0.19, z = 0.22;
    add(at([x, y, z], -0.35, box(0.25, 0.02, 0.24, P.woodLight, [0, 0, 0.01]), at([0, 0.02, -0.02], 0, cabin(0.19, 0.15, 0.11, 0.17, P.woodLight, P.roofRed, { over: 0.03, rows: 2 })), pane([0, 0.1, 0.067], 0.07, 0.065, { frame: P.cream }), box(0.24, 0.012, 0.012, P.woodDark, [0, 0.07, 0.125]), ...[-1, 1].map(s => box(0.014, 0.07, 0.014, P.woodDark, [s * 0.115, 0, 0.125]))));
    for (const s of [-1, 1]) add(beam([x + s * 0.03, y, z + 0.13], [x + s * 0.03 - 0.02, 0.01, z + 0.17], 0.009, P.sand)); for (let i = 1; i < 9; i++) add(box(0.065, 0.01, 0.012, P.woodLight, [x - 0.02 * (1 - i / 9), y * i / 9, z + 0.17 - 0.04 * i / 9]));
    outside(22, 0.1, q => add(bead(0.017, glow, q)));
    add(smallHeart(0.15, 0.05, P.gold, [0.01, H + 0.03, -0.03]));
  }
  return windy(group(still, tree), tree, seed, rng, 0.009, swing && (s => { swing.rotation.x = sin(s * 1.5) * 0.24; }));
}

// ---------- guildhall ----------
/** Signs of the trades on their shields: sawyers, millers, fishers, builders. */
const TRADES = [
  s => shield(s, P.roofTeal, [0, 0, 0], group(disc(s * 0.3, 0.036, STEEL, [0, 0, 0], 8), disc(s * 0.1, 0.044, P.iron, [0, 0, 0], 6))),
  s => shield(s, P.roofRed, [0, 0, 0], group(...[-1, 0, 1].map(i => part(new THREE.BoxGeometry(s * 0.13, s * 0.44, 0.036), P.wheat, [i * s * 0.17, s * 0.14 - Math.abs(i) * s * 0.05, 0], { rot: [0, 0, -i * 0.35] })), part(new THREE.BoxGeometry(s * 0.14, s * 0.4, 0.032), P.wheatDark, [0, -s * 0.24, 0]), part(new THREE.BoxGeometry(s * 0.32, s * 0.08, 0.042), P.cream, [0, -s * 0.12, 0]))),
  s => shield(s, '#e8dcc0', [0, 0, 0], group(ball(s * 0.24, '#4f93ad', [s * 0.06, 0, 0.012], { detail: 0, scale: [1.3, 0.75, 0.3] }), prism([[0, 0], [-0.24 * s, 0.2 * s], [-0.24 * s, -0.2 * s]], 0.036, '#4f93ad', [-0.14 * s, 0, 0]))),
  s => shield(s, P.roofPlum, [0, 0, 0], group(part(new THREE.BoxGeometry(s * 0.1, s * 0.62, 0.036), P.woodLight, [0, -s * 0.08, 0]), part(new THREE.BoxGeometry(s * 0.46, s * 0.2, 0.04), STEEL, [0, s * 0.18, 0]))),
];
const crest = (i, s, pos) => { const g = TRADES[i % 4](s); g.position.set(...pos); return g; };
/** Outline of a gable that climbs in steps, like a merchant's house by the water. */
function steps(w, wall, rise, n) {
  const right = [], sx = w / 2 / (n + 0.6), sy = rise / n;
  for (let i = 0; i < n; i++) right.push([w / 2 - i * sx, wall + i * sy], [w / 2 - i * sx, wall + (i + 1) * sy]);
  return [[-w / 2, 0], [w / 2, 0], ...right.filter((_, i) => i), ...right.filter((_, i) => i).reverse().map(([x, y]) => [-x, y])];
}
/** One house with a stepped gable to the front. */
function gabled(x, z, w, wall, rise, d, color, roof, n) {
  const f = z + d / 2;
  return group(at([x, 0, z - 0.012], 0, cabin(w - 0.03, wall, rise * 0.82, d - 0.12, color, roof, { over: 0.02, rows: 3 })), prism(steps(w + 0.03, wall, rise + 0.04, n), 0.05, P.stoneLight, [x, 0, f - 0.012]), prism(steps(w - 0.02, wall - 0.012, rise, n), 0.062, color, [x, 0, f - 0.012]),
    ball(0.024, metal, [x, wall + rise + 0.06, f - 0.012]), prism(steps(w + 0.02, wall, rise + 0.02, n), 0.04, color, [x, 0, z - d / 2 + 0.01]));
}
function Guildhall(level, seed) {
  const r = rngFrom(seed), root = group(), ticks = [], L = level, wall = mix('#d98d62', '#c9734f', r()), roof = mix(P.pine, P.roofTeal, r() * 0.35);
  const w = [0.46, 0.5, 0.46, 0.42][L - 1], h = [0.32, 0.46, 0.5, 0.56][L - 1], rise = [0.24, 0.28, 0.28, 0.32][L - 1], d = 0.56, z = -0.13, f = z + d / 2 + 0.02;
  root.add(box(0.94, 0.02, 0.94, L >= 3 ? '#e2cda4' : P.path), box(w + 0.06, 0.05, d + 0.05, P.stone, [0, 0, z]));
  root.add(gabled(0, z, w, h, rise, d, wall, roof, L >= 4 ? 5 : 4));
  // steps and a great door
  root.add(box(0.26, 0.035, 0.1, P.stoneLight, [0, 0.018, f + 0.05]), box(0.32, 0.02, 0.16, P.stone, [0, 0.018, f + 0.06]));
  root.add(archWindow(0.15, 0.225, [0, 0.05, f], 0, P.roofTeal, P.stoneLight), box(0.008, 0.19, 0.032, P.gold, [0, 0.05, f]), ...[-1, 1].map(s => ball(0.01, metal, [s * 0.022, 0.13, f + 0.016], { detail: 0 })));
  const side = w * 0.34;
  for (const s of [-1, 1]) { root.add(slit(0.07, 0.13, [s * side, 0.1, f])); for (const k of [-1, 1]) if (L < 3) root.add(slit(0.07, 0.13, [s * (w / 2 - 0.012), 0.1, z + k * 0.13], s * HALF)); }
  if (L >= 2) for (const x of [-1, 0, 1]) root.add(slit(0.075, 0.135, [x * w * 0.3, 0.315, f]));
  if (L >= 2) root.add(bit(w + 0.02, 0.022, 0.03, P.stoneLight, [0, 0.285, f - 0.005]));
  root.add(at([0, 0.14, z - d / 2 - 0.005], PI, pane([-0.1, 0, 0]), pane([0.1, 0, 0]), ...(L >= 2 ? [-0.12, 0, 0.12].map(x => slit(0.075, 0.135, [x, 0.17, 0])) : [])));
  root.add(crest(seed, L === 1 ? 0.13 : 0.12, [0, h + (L === 1 ? 0.04 : 0.07), f + 0.012]));

  if (L >= 3) {
    // two wings, each with its own trade
    const ww = 0.225, wh = L >= 4 ? 0.42 : 0.28, wr = 0.18, wd = 0.42, wz = -0.13, wf = wz + wd / 2 + 0.02;
    for (const s of [-1, 1]) {
      const x = s * (w / 2 + ww / 2 + 0.005), c = mix(wall, P.plaster, 0.45);
      root.add(box(ww + 0.02, 0.045, wd + 0.04, P.stone, [x, 0, wz]), gabled(x, wz, ww, wh, wr, wd, c, roof, 3), slit(0.085, 0.14, [x, 0.08, wf]));
      if (L >= 4) root.add(slit(0.075, 0.12, [x, 0.27, wf]));
      root.add(crest(seed + (s > 0 ? 1 : 2), 0.085, [x, wh + 0.045, wf + 0.012]), slit(0.07, 0.13, [x + s * (ww / 2 - 0.012), 0.1, wz], s * HALF));
    }
    // clock tower over the ridge
    const tw = L >= 4 ? 0.2 : 0.17, ty = h + 0.05, th = L >= 4 ? 0.5 : 0.34, tz = -0.16, top = ty + th;
    root.add(bit(tw, th, tw, wall, [0, ty, tz]), box(tw + 0.035, 0.028, tw + 0.035, P.stoneLight, [0, top, tz]));
    for (const a of [0, HALF, -HALF, PI]) root.add(at([0, top - 0.09, tz], a, disc(0.062, 0.02, P.gold, [0, 0, tw / 2], 14), disc(0.052, 0.028, glow, [0, 0, tw / 2], 12), box(0.008, 0.038, 0.034, P.iron, [0, 0, tw / 2]), box(0.028, 0.008, 0.034, P.iron, [0.012, -0.004, tw / 2])));
    if (L === 3) { root.add(taper(tw + 0.05, 0.24, tw + 0.05, 0.02, 0.02, roof, [0, top + 0.028, tz]), ball(0.024, metal, [0, top + 0.28, tz])); flag(root, [0, top + 0.26, tz], 0.24, P.gold, ticks); }
    else {
      // open belfry with a golden dome
      for (const a of [-1, 1]) for (const b of [-1, 1]) root.add(box(0.03, 0.13, 0.03, P.stoneLight, [a * 0.075, top + 0.028, tz + b * 0.075]));
      root.add(box(tw + 0.02, 0.024, tw + 0.02, P.stoneLight, [0, top + 0.155, tz]), dome(0.105, metal, [0, top + 0.178, tz], 1.1), cyl(0.012, 0.02, 0.07, metal, [0, top + 0.28, tz], { sides: 6 }), smallHeart(0.1, 0.035, P.gold, [0, top + 0.39, tz]));
      const bell = live([0, top + 0.15, tz], cyl(0.018, 0.045, 0.07, metal, [0, -0.085, 0], { sides: 8 })); root.add(bell); ticks.push(t => { bell.rotation.x = sin(t * 2.2) * 0.35 * (0.5 + 0.5 * sin(t * 0.3)); });
      for (const s of [-1, 1]) flag(root, [s > 0 ? 0.28 : -0.335, wh + wr + 0.04, wf - 0.03], 0.2, s > 0 ? P.heart : '#ffd15c', ticks);
      root.add(crest(seed + 3, 0.1, [0, ty + 0.17, tz + tw / 2 + 0.012]));
    }
  } else flag(root, [0, h + rise + 0.02, f - 0.03], 0.24, P.gold, ticks);
  // the square in front
  for (const s of [-1, 1]) {
    root.add(streetLamp(s * 0.24, 0.42, 0.2 + L * 0.015));
    root.add(at([s * 0.38, 0.018, 0.36], 0, cyl(0.045, 0.034, 0.05, P.wood, [0, 0, 0], { sides: 7 }), ball(0.055, P.leaf, [0, 0.085, 0]), ...(L >= 2 ? [ball(0.04, P.leafLight, [0, 0.15, 0], { detail: 0 })] : [])));
    if (L < 3) root.add(at([s * 0.36, 0.018, s > 0 ? -0.05 : -0.2], s * 0.3, box(0.12, 0.1, 0.12, P.woodLight), box(0.13, 0.018, 0.13, P.woodDark, [0, 0.086, 0])), sack([s * 0.36, 0.018, s > 0 ? 0.1 : -0.04], 0.9));
    if (L === 2) root.add(at([s * (w / 2 + 0.03), 0.44, f - 0.12], s * HALF, banner([0, 0, 0], 0.1, 0.24, s > 0 ? P.heart : P.roofTeal)));
  }
  return finish(root, ticks);
}

export { bit, battlements, slit };
export const models = { Barracks, Watchtower: buildWatchtower, Plaza, GreatOak, Guildhall, Wall: (level, seed) => buildWall(5, seed), Canal: (level, seed) => buildCanal(5, seed), Sprinkler: (level, seed) => buildSprinkler(1, seed) };
