// Everything that came with the islands: shore, trade and growing buildings, plus the ships. Four levels each.
import * as THREE from 'three';
import { PALETTE as P, glow, metal, water, rngFrom, part, box, cyl, cone, ball, prism, bake } from '../kit.js';
import { mix, dark, group, at, live, cabin, pane, door, chimney, bush, flower, sack, lantern, heart, beam, flag, finish } from './buildings.js';

const SAIL = '#fbf0da', STRAW = '#e5b95c', GRAPE = '#6b3a78', FISH = '#9fc3cf', CANVAS = [P.roofRed, P.roofTeal, P.roofPlum, P.gold];

// ---------- shared pieces ----------
// The trim stays a little below the lid and above the floor: two surfaces at one height flicker.
const crate = (pos, s = 0.1, ry = 0, color = P.woodLight) => at(pos, ry, box(s, s, s, color), box(s + 0.01, s * 0.16, s + 0.01, P.woodDark, [0, s * 0.03, 0]), box(s + 0.01, s * 0.16, s + 0.01, P.woodDark, [0, s * 0.81, 0]));
const barrel = (pos, s = 1) => at(pos, 0, cyl(0.04 * s, 0.04 * s, 0.11 * s, P.wood, [0, 0, 0], { sides: 8 }), cyl(0.046 * s, 0.046 * s, 0.05 * s, P.woodLight, [0, 0.03 * s, 0], { sides: 8 }), cyl(0.049 * s, 0.049 * s, 0.01 * s, P.iron, [0, 0.026 * s, 0], { sides: 8 }), cyl(0.049 * s, 0.049 * s, 0.01 * s, P.iron, [0, 0.076 * s, 0], { sides: 8 }));
const deck = (w, d, y = 0.04) => { const g = group(), n = Math.round(w / 0.1); for (let i = 0; i < n; i++) g.add(box(w / n - 0.008, 0.03, d - (i % 3) * 0.012, i % 2 ? P.wood : P.woodLight, [(i + 0.5) * w / n - w / 2, y, 0])); for (const s of [-1, 1]) g.add(box(w, y, 0.04, P.woodDark, [0, 0, s * d * 0.36])); return g; };
const post = (pos, h) => group(cyl(0.022, 0.026, h, P.woodDark, pos, { sides: 6 }), cyl(0.028, 0.028, 0.02, P.stoneLight, [pos[0], pos[1] + h, pos[2]], { sides: 6 }));
const fishShape = (pos, ry = 0, s = 1) => at(pos, ry, ball(0.04 * s, FISH, [0, 0, 0], { scale: [1.5, 0.75, 0.45] }), prism([[0, 0], [-0.05 * s, 0.035 * s], [-0.05 * s, -0.035 * s]], 0.01, dark(FISH), [-0.045 * s, 0, 0]));
/** A striped awning on four poles, front towards +z. */
function stall(pos, ry, color, goods) {
  const g = at(pos, ry), w = 0.3, d = 0.2;
  for (const s of [-1, 1]) for (const e of [-1, 1]) g.add(box(0.018, e > 0 ? 0.25 : 0.31, 0.018, P.woodDark, [s * w * 0.47, 0, e * d * 0.47]));
  for (let i = 0; i < 6; i++) g.add(part(new THREE.BoxGeometry(w / 6 + 0.004, 0.016, d + 0.09), i % 2 ? P.cream : color, [(i + 0.5) * w / 6 - w / 2, 0.29, 0.015], { rot: [0.29, 0, 0] }), box(w / 6, 0.035, 0.012, i % 2 ? P.cream : color, [(i + 0.5) * w / 6 - w / 2, 0.222, d / 2 + 0.054]));
  g.add(box(w, 0.1, 0.11, P.wood, [0, 0, 0.04]), box(w + 0.02, 0.018, 0.14, P.woodLight, [0, 0.1, 0.04]));
  for (let i = 0; i < 7; i++) g.add(ball(0.021, goods[i % goods.length], [(i / 6 - 0.5) * w * 0.82, 0.13 + (i % 2) * 0.006, 0.03 + (i % 2) * 0.035], { detail: 0 }));
  return g;
}
/** Fence posts and rails along the edge of the tile, with a gap in front. */
function fence(r = 0.45) {
  const g = group();
  for (let i = 0; i < 6; i++) { const k = (i / 5 - 0.5) * 2 * r; g.add(box(0.022, 0.11, 0.022, P.wood, [k, 0, -r]), box(0.022, 0.11, 0.022, P.wood, [-r, 0, k]), box(0.022, 0.11, 0.022, P.wood, [r, 0, k])); }
  g.add(box(r * 2, 0.014, 0.012, P.woodLight, [0, 0.07, -r]), box(0.012, 0.014, r * 2, P.woodLight, [-r, 0.07, 0]), box(0.012, 0.014, r * 2, P.woodLight, [r, 0.07, 0]));
  return g;
}
const sapling = (pos, s, pine) => at(pos, 0, cyl(0.008 * s, 0.011 * s, 0.06 * s, P.trunk, [0, 0, 0], { sides: 5 }), pine
  ? group(cone(0.05 * s, 0.09 * s, P.pine, [0, 0.04 * s, 0], { sides: 6 }), cone(0.036 * s, 0.07 * s, P.pineLight, [0, 0.09 * s, 0], { sides: 6 }))
  : ball(0.05 * s, s > 1 ? P.leaf : P.leafLight, [0, 0.085 * s, 0], { detail: 0 }));

// ---------- growing ----------
function Nursery(level, seed) {
  const r = rngFrom(seed), root = group(), ticks = [];
  root.add(fence(), box(0.9, 0.012, 0.9, '#c79a66'));
  // glasshouse: timber ribs with panes that glow at night
  const w = [0.3, 0.4, 0.5, 0.54][level - 1], d = 0.3, x = -0.44 + w / 2, z = -0.2, h = 0.13 + level * 0.035, rise = 0.12 + level * 0.01;
  root.add(box(w + 0.03, 0.06, d + 0.03, P.stone, [x, 0, z]), box(w - 0.03, 0.13, d - 0.03, P.leaf, [x, 0.06, z]), prism([[-d / 2, 0], [d / 2, 0], [0, rise]], w - 0.02, water, [x, h + 0.01, z], { rot: [0, Math.PI / 2, 0] }), box(w, h - 0.05, d, water, [x, 0.06, z]));
  for (let i = 0; i <= 4; i++) { const k = x + (i / 4 - 0.5) * w; for (const s of [-1, 1]) root.add(box(0.016, h, 0.016, P.cream, [k, 0, z + s * d / 2]), beam([k, h, z + s * d / 2], [k, h + rise, z], 0.016, P.cream)); }
  root.add(box(w + 0.03, 0.02, 0.022, P.cream, [x, h + rise, z]), box(w, 0.016, 0.018, P.cream, [x, h, z + d / 2]), lantern([x + w / 2 + 0.05, 0.16, z + d / 2]), box(0.012, 0.16, 0.012, P.woodDark, [x + w / 2 + 0.05, 0, z + d / 2 - 0.03]));
  // beds of saplings, taller with every level
  for (let row = level === 1 ? 1 : 0; row < 3; row++) {
    root.add(box(0.76, 0.035, 0.1, P.soil, [0, 0, 0.06 + row * 0.15]));
    for (let i = 0; i < 6; i++) root.add(sapling([(i / 5 - 0.5) * 0.66, 0.03, 0.06 + row * 0.15], 0.6 + level * 0.24 + r() * 0.2, level > 2 ? (i + row) % 2 === 0 : false));
  }
  root.add(at([0.3, 0, -0.16], 0.4, box(0.12, 0.07, 0.17, P.roofTeal, [0, 0.05, 0]), beam([-0.05, 0.08, 0.08], [-0.05, 0.13, 0.22], 0.014, P.woodDark), beam([0.05, 0.08, 0.08], [0.05, 0.13, 0.22], 0.014, P.woodDark), sapling([0, 0.11, -0.02], 0.9, level > 2), part(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 8), P.iron, [0, 0.045, -0.09], { rot: [0, 0, Math.PI / 2] })));
  if (level >= 2) root.add(barrel([0.4, 0, -0.36], 1.2), barrel([0.29, 0, -0.38]));
  if (level >= 4) { // a glass dome for the palms
    const y = h + rise - 0.06;
    root.add(cyl(0.12, 0.12, 0.15, water, [x, y, z], { sides: 8 }), part(new THREE.SphereGeometry(0.125, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), water, [x, y + 0.15, z]), cyl(0.13, 0.13, 0.018, P.cream, [x, y + 0.14, z], { sides: 8 }), cone(0.05, 0.13, P.leaf, [x, y + 0.03, z], { sides: 6 }), ball(0.026, metal, [x, y + 0.285, z]));
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; root.add(box(0.012, 0.15, 0.012, P.cream, [x + Math.cos(a) * 0.12, y, z + Math.sin(a) * 0.12])); }
    flag(root, [x - w / 2 + 0.03, h, z], 0.3, P.leaf, ticks);
  }
  return finish(root, ticks);
}

// Animals look towards +z.
const legs = (color, w, d, h) => [-1, 1].flatMap(s => [-1, 1].map(e => box(0.014, h, 0.014, color, [s * w, 0, e * d])));
export const fleece = () => group(...legs('#4a3b34', 0.026, 0.036, 0.05), ball(0.055, P.cream, [0, 0.085, 0], { scale: [0.95, 0.85, 1.25] }), ball(0.03, P.cream, [0, 0.12, 0.035]), ball(0.028, P.cream, [0, 0.115, -0.035]));
export const sheepHead = () => group(ball(0.027, '#4a3b34', [0, 0.01, 0.078], { scale: [0.8, 0.95, 1.2] }), ball(0.02, P.cream, [0, 0.033, 0.066]), box(0.066, 0.01, 0.014, '#4a3b34', [0, 0.012, 0.066]));
export const sheep = (pos, ry) => { const head = sheepHead(); head.position.y = 0.1; return at(pos, ry, fleece(), head); };
const PINK = '#efa3a0';
export const pig = (pos, ry) => at(pos, ry, ...legs(dark(PINK, 0.12), 0.026, 0.038, 0.035), ball(0.052, PINK, [0, 0.07, 0], { scale: [0.95, 0.85, 1.35] }), ball(0.035, PINK, [0, 0.082, 0.07]),
  cyl(0.015, 0.017, 0.018, dark(PINK, 0.12), [0, 0.076, 0.1], { sides: 8, rot: [Math.PI / 2, 0, 0] }), ...[-1, 1].map(s => cone(0.013, 0.026, dark(PINK, 0.12), [s * 0.02, 0.108, 0.066], { sides: 4 })), ball(0.009, dark(PINK, 0.12), [0, 0.09, -0.072], { detail: 0 }));

function Farm(level, seed) {
  const r = rngFrom(seed), root = group(), ticks = [], roof = mix(P.roofRed, '#a8323f', r() * 0.6), wall = mix(P.roofRed, P.wood, 0.25 + r() * 0.2);
  root.add(fence());
  // gambrel barn, big doors to the front
  const w = 0.4 + level * 0.02, h = 0.2 + level * 0.045, d = 0.5, x = -0.17, z = -0.14, f = z + d / 2;
  const side = [[-w / 2, 0], [w / 2, 0], [w / 2, h], [w * 0.33, h + 0.15], [0, h + 0.23], [-w * 0.33, h + 0.15], [-w / 2, h]];
  root.add(box(w + 0.03, 0.04, d + 0.03, P.stone, [x, 0, z]), prism(side, d, wall, [x, 0.02, z]));
  for (const s of [-1, 1]) root.add(beam([x + s * (w / 2 + 0.035), h - 0.01, z], [x + s * w * 0.33, h + 0.19, z], 0.03, roof), beam([x + s * w * 0.34, h + 0.185, z], [x, h + 0.27, z], 0.03, roof));
  for (const s of [-1, 1]) {
    const slope = (a, b) => { const len = Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.02; return part(new THREE.BoxGeometry(len, 0.026, d + 0.08), roof, [x + s * (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z], { rot: [0, 0, s * Math.atan2(b[1] - a[1], b[0] - a[0])] }); };
    root.add(slope([w / 2 + 0.03, h - 0.01], [w * 0.33, h + 0.18]), slope([w * 0.33, h + 0.18], [0, h + 0.265]));
    root.add(box(0.105, 0.2, 0.02, P.cream, [x + s * 0.058, 0.03, f]), box(0.085, 0.18, 0.024, dark(wall, 0.1), [x + s * 0.058, 0.04, f]), beam([x + s * 0.02, 0.045, f + 0.013], [x + s * 0.095, 0.21, f + 0.013], 0.014, P.cream));
  }
  root.add(pane([x, h + 0.09, f], 0.09, 0.09, { frame: P.cream }));
  // hay, a silo from level 2 and a scarecrow from level 3
  for (const [a, b, y] of [[0.24, 0.3, 0], [0.37, 0.33, 0], [0.3, 0.32, 0.1]].slice(0, level + 1)) root.add(part(new THREE.CylinderGeometry(0.058, 0.058, 0.11, 10), STRAW, [a, y + 0.058, b], { rot: [0, 0, Math.PI / 2] }), part(new THREE.CylinderGeometry(0.03, 0.03, 0.115, 8), P.wheatDark, [a, y + 0.058, b], { rot: [0, 0, Math.PI / 2] }));
  if (level >= 2) for (let i = 0; i < (level >= 4 ? 2 : 1); i++) root.add(cyl(0.085, 0.09, 0.26 + level * 0.09, P.stoneLight, [0.24 + i * 0.13, 0, -0.26 + i * 0.12]), cyl(0.093, 0.093, 0.02, P.stoneDark, [0.24 + i * 0.13, 0.2, -0.26 + i * 0.12]), part(new THREE.SphereGeometry(0.09, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), roof, [0.24 + i * 0.13, 0.26 + level * 0.09, -0.26 + i * 0.12]));
  // the animals: more with every level, and one of them looks up from the grass now and then
  for (const [animal, x, z, ry] of [[sheep, -0.35, 0.22, 0.5], [pig, 0.09, 0.35, -0.5], [sheep, -0.19, 0.38, 1.9], [pig, 0.13, 0.19, 2.2], [sheep, -0.36, 0.37, 0.2]].slice(0, level + 1)) root.add(animal([x, 0, z], ry));
  const head = live([-0.09, 0.1, 0.23], sheepHead()); head.rotation.y = 0.9; root.add(head, at([-0.09, 0, 0.23], 0.9, fleece())); ticks.push(t => { head.rotation.x = Math.max(0, Math.sin(t * 0.7)) * 0.5; });
  root.add(box(0.5, 0.014, 0.012, P.woodLight, [-0.2, 0.07, 0.45]), ...[-0.45, -0.2, 0.05].map(k => box(0.022, 0.11, 0.022, P.wood, [k, 0, 0.45])));
  if (level >= 3) { // wind pump
    const px = 0.37, pz = 0.08, py = 0.62 + (level - 3) * 0.12;
    for (const a of [-1, 1]) for (const b of [-1, 1]) root.add(beam([px + a * 0.055, 0, pz + b * 0.055], [px, py, pz], 0.013, P.woodDark));
    const wheel = live([px, py, pz + 0.05], ...Array.from({ length: 8 }, (_, i) => { const b = at([0, 0, 0], 0, box(0.036, 0.075, 0.006, i % 2 ? P.cream : P.roofTeal, [0, 0.03, 0])); b.rotation.z = i * Math.PI / 4; return b; }), ball(0.02, P.gold, [0, 0, 0], { detail: 0 }));
    root.add(wheel, prism([[0, 0.012], [-0.07, 0.045], [-0.07, -0.045], [0, -0.012]], 0.008, roof, [px, py, pz - 0.06], { rot: [0, -Math.PI / 2, 0] })); ticks.push(t => { wheel.rotation.z = -t * 1.6; });
  }
  if (level >= 4) { flag(root, [x, h + 0.27, f - 0.06], 0.24, P.heart, ticks); root.add(box(0.05, 0.026, d + 0.1, P.gold, [x, h + 0.275, z])); }
  return finish(root, ticks);
}

function Apiary(level, seed) {
  const r = rngFrom(seed), root = group(), ticks = [], house = level >= 3, spots = (house ? [[0.1, -0.27], [0.34, -0.14], [-0.02, 0.1], [0.25, 0.13], [-0.29, 0.16]] : [[-0.27, -0.2], [0.05, -0.27], [0.32, -0.12]]).slice(0, level + 1);
  root.add(fence());
  spots.forEach(([x, z], i) => {
    // straw skep on a stand
    const s = 0.95 + r() * 0.2;
    root.add(box(0.2, 0.025, 0.2, P.wood, [x, 0.1, z]));
    for (const a of [-1, 1]) for (const b of [-1, 1]) root.add(box(0.022, 0.1, 0.022, P.woodDark, [x + a * 0.08, 0, z + b * 0.08]));
    for (let k = 0; k < 5; k++) root.add(cyl([0.09, 0.085, 0.07, 0.05, 0.02][k] * s, [0.092, 0.092, 0.086, 0.071, 0.05][k] * s, 0.036 * s, k % 2 ? STRAW : P.wheat, [x, 0.125 + k * 0.036 * s, z], { sides: 10 }));
    root.add(box(0.035, 0.03, 0.02, P.woodDark, [x, 0.13, z + 0.088 * s]));
    if (i < 3) { const bee = live([x, 0.3, z], ball(0.013, P.gold, [0, 0, 0], { detail: 0 }), ball(0.008, SAIL, [0, 0.012, 0], { detail: 0 })); root.add(bee); ticks.push(t => bee.position.set(x + Math.sin(t * 1.9 + i * 2) * 0.14, 0.24 + Math.sin(t * 3.1 + i) * 0.06, z + Math.cos(t * 1.4 + i * 3) * 0.14)); }
  });
  if (house) { // honey house
    const x = -0.24, z = -0.24, h = level >= 4 ? 0.4 : 0.22, f = z + 0.15;
    root.add(at([x, 0, z], 0, cabin(0.32, h, 0.17, 0.3, P.cream, level >= 4 ? P.gold : STRAW)), door([x - 0.05, 0.01, f], 0.1, 0.16, P.woodDark), pane([x + 0.08, 0.13, f], 0.07, 0.07), cyl(0.05, 0.05, 0.02, P.gold, [x, h + 0.05, f - 0.008], { sides: 6, rot: [Math.PI / 2, 0, 0] }));
    if (level >= 4) { root.add(pane([x - 0.07, 0.3, f], 0.07, 0.08), pane([x + 0.07, 0.3, f], 0.07, 0.08), ball(0.028, metal, [x, h + 0.22, f + 0.03])); flag(root, [x, h + 0.18, z], 0.26, P.heart, ticks); }
  }
  for (let i = 0; i < 9 + level * 3; i++) { const a = r() * 6.28, d = 0.34 + r() * 0.1; root.add(flower([Math.cos(a) * d, 0, Math.abs(Math.sin(a)) * d * 0.5 + 0.2], [P.heart, '#ffd15c', '#fff3e0', '#b98be0'][i % 4], 0.05 + r() * 0.03)); }
  root.add(bush([0.38, 0, 0.22], 0.06, '#ffd15c'));
  if (level >= 3) root.add(crate([-0.36, 0, 0.32], 0.11, 0.3), cyl(0.03, 0.03, 0.05, P.gold, [-0.36, 0.11, 0.32], { sides: 8 }), cyl(0.032, 0.032, 0.012, P.cream, [-0.36, 0.16, 0.32], { sides: 8 }));
  return finish(root, ticks);
}

// ---------- shore ----------
function Fishery(level, seed) {
  const r = rngFrom(seed), root = group(), ticks = [], wall = mix(P.roofTeal, P.cream, 0.25 + r() * 0.35), roof = level >= 4 ? P.roofRed : level === 3 ? P.roofSlate : level === 2 ? '#a5583f' : mix(P.thatch, P.woodLight, r() * 0.4);
  root.add(deck(0.94, 0.92));
  const x = -0.19, z = -0.18, h = level >= 3 ? 0.47 : 0.27, f = z + 0.19;
  root.add(at([x, 0.06, z], 0, cabin(0.42, h, 0.2, 0.38, wall, roof)), door([x - 0.08, 0.07, f], 0.1, 0.18, P.woodDark), pane([x + 0.1, 0.24, f], 0.09, 0.09, { frame: P.cream }), pane([x, h + 0.15, f], 0.06, 0.06, { frame: P.cream }));
  if (level >= 3) root.add(box(0.43, 0.024, 0.02, P.cream, [x, 0.325, f]), ...[-1, 1].map(s => pane([x + s * 0.1, 0.43, f], 0.09, 0.09, { frame: P.cream })));
  // the day's catch on a rack
  root.add(box(0.02, 0.3, 0.02, P.woodDark, [0.12, 0.07, 0.12]), box(0.02, 0.3, 0.02, P.woodDark, [0.42, 0.07, 0.12]), box(0.34, 0.016, 0.016, P.wood, [0.27, 0.35, 0.12]));
  for (let i = 0; i < 3 + level; i++) root.add(part(new THREE.IcosahedronGeometry(0.03, 1), FISH, [0.15 + i * 0.24 / (2 + level), 0.28, 0.12], { scale: [0.45, 1.6, 0.3] }));
  root.add(barrel([-0.36, 0.07, 0.24], 1.2), crate([-0.18, 0.07, 0.32], 0.12, 0.2), fishShape([-0.18, 0.21, 0.32], 0.5), fishShape([-0.17, 0.225, 0.3], -0.6, 0.9), post([0.42, 0.07, 0.4], 0.12), post([-0.42, 0.07, 0.42], 0.1));
  if (level >= 2 && level < 4) root.add(at([0.26, 0.07, -0.24], 0.5, prism([[-0.2, 0.1], [-0.13, 0], [0.13, 0], [0.22, 0.11]], 0.12, P.roofRed), box(0.3, 0.012, 0.09, P.woodLight, [0, 0.085, 0]), beam([-0.12, 0.11, 0.07], [0.16, 0.12, 0.05], 0.014, P.woodLight)));
  if (level >= 3) root.add(chimney([x - 0.12, h + 0.15, z - 0.08], 0.2), crate([0, 0.07, 0.36], 0.1, -0.3, P.wood), lantern([0.42, 0.22, 0.4]));
  if (level >= 4) { // a second house and the sign of the golden fish
    root.add(at([0.28, 0.06, -0.26], 0, cabin(0.28, 0.24, 0.15, 0.3, P.cream, P.roofRed)), pane([0.28, 0.2, -0.108], 0.09, 0.08, { frame: P.cream }), ball(0.05, P.gold, [x, h + 0.03, f + 0.03], { scale: [1.6, 0.8, 0.5] }), prism([[0, 0], [-0.07, 0.045], [-0.07, -0.045]], 0.016, P.gold, [x - 0.055, h + 0.03, f + 0.03]));
    flag(root, [x, h + 0.26, z], 0.28, P.roofTeal, ticks);
  }
  return finish(root, ticks);
}

function Harbour(level, seed) {
  const r = rngFrom(seed), root = group(), ticks = [], roof = mix(P.roofRed, P.roofPlum, r() * 0.35), wall = P.cream;
  root.add(box(0.96, 0.05, 0.94, P.stone), box(0.92, 0.02, 0.9, P.stoneLight, [0, 0.05, 0]));
  const x = -0.16, z = -0.2, h = level >= 3 ? 0.54 : level === 2 ? 0.34 : 0.27, f = z + 0.18, tower = level >= 4 ? 0.56 : 0.32;
  root.add(at([x, 0.06, z], Math.PI / 2, cabin(0.36, h, 0.2, 0.52, wall, roof)), door([x, 0.07, f], 0.15, 0.2, P.roofTeal));
  for (const s of [-1, 1]) { root.add(pane([x + s * 0.17, 0.22, f], 0.09, 0.1, { shutters: P.roofTeal })); if (level >= 3) root.add(pane([x + s * 0.17, 0.44, f], 0.09, 0.1, { shutters: P.roofTeal })); }
  root.add(box(0.53, 0.03, 0.025, P.wood, [x, 0.33, f]));
  // clock tower with a heart for the harbour master
  if (level === 1) root.add(heart(0.1, 0.03, P.heart, [x, 0.3, f + 0.02]));
  else root.add(box(0.17, h + tower, 0.17, mix(wall, P.stoneLight, 0.4), [x, 0.06, z - 0.02]), box(0.2, 0.03, 0.2, level >= 4 ? P.gold : P.wood, [x, h + tower + 0.06, z - 0.02]), cyl(0.001, 0.15, 0.16, roof, [x, h + tower + 0.09, z - 0.02], { sides: 4, rot: [0, Math.PI / 4, 0] }), heart(level >= 4 ? 0.13 : 0.1, 0.03, glow, [x, h + tower - 0.03, z + 0.07]));
  if (level >= 4) root.add(ball(0.03, metal, [x, h + tower + 0.26, z - 0.02]), box(0.2, 0.024, 0.2, P.wood, [x, h + tower - 0.16, z - 0.02]));
  // cargo crane
  const arm = live([0.3, 0.07, -0.12], box(0.05, 0.42, 0.05, P.woodDark), beam([0, 0.4, 0], [0, 0.52, 0.3], 0.034, P.wood), beam([0, 0.2, 0], [0, 0.45, 0.14], 0.022, P.wood), box(0.008, 0.26, 0.008, P.stoneLight, [0, 0.26, 0.29]), crate([0, 0.18, 0.29], 0.09));
  root.add(cyl(0.09, 0.1, 0.03, P.stoneDark, [0.3, 0.06, -0.12]), arm); ticks.push(t => { arm.rotation.y = 0.5 + Math.sin(t * 0.35) * 0.7; });
  root.add(crate([-0.36, 0.07, 0.2], 0.13), crate([-0.25, 0.07, 0.31], 0.11, 0.4), barrel([-0.06, 0.07, 0.35]), barrel([0.04, 0.07, 0.3]));
  if (level >= 2) root.add(crate([-0.36, 0.2, 0.2], 0.1, 0.3, P.wood), sack([0.18, 0.07, 0.35]), sack([0.27, 0.07, 0.38], 0.9), lantern([-0.43, 0.24, 0.42]), box(0.016, 0.18, 0.016, P.woodDark, [-0.43, 0.07, 0.4]));
  for (const [a, b] of [[0.42, 0.42], [0.42, 0.1], [-0.42, 0.42]]) root.add(post([a, 0.07, b], 0.09));
  if (level >= 4) { flag(root, [x - 0.22, 0.75, z], 0.25, P.roofRed, ticks); flag(root, [x + 0.22, 0.75, z], 0.25, P.roofTeal, ticks); }
  return finish(root, ticks);
}

function Lighthouse(level, seed) {
  const root = group(), ticks = [], h = 0.56 + level * 0.24, n = [3, 5, 5, 7][level - 1], stripe = seed % 2 ? P.roofRed : P.roofTeal;
  root.add(cyl(0.34, 0.42, 0.1, P.stoneDark, [0, 0, 0], { sides: 9 }), cyl(0.27, 0.32, 0.06, P.stone, [0, 0.1, 0], { sides: 9 }));
  for (let i = 0; i < n; i++) { const w = k => 0.21 - 0.09 * k / n; root.add(cyl(w(i + 1), w(i), h / n, i % 2 ? stripe : P.cream, [0, 0.16 + i * h / n, 0], { sides: 14, smooth: true })); }
  const top = 0.16 + h;
  root.add(door([0, 0.16, 0.2], 0.1, 0.17, P.woodDark), pane([0, 0.16 + h * 0.5, 0.165], 0.06, 0.08), cyl(0.19, 0.15, 0.04, P.stoneLight, [0, top, 0], { sides: 14 }), cyl(0.085, 0.085, 0.15, glow, [0, top + 0.04, 0], { sides: 10 }), cone(0.15, 0.13, level >= 4 ? metal : stripe, [0, top + 0.19, 0], { sides: 12 }), ball(0.025, metal, [0, top + 0.34, 0]));
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; root.add(box(0.01, 0.07, 0.01, P.iron, [Math.cos(a) * 0.178, top + 0.04, Math.sin(a) * 0.178])); if (i % 2) root.add(box(0.014, 0.15, 0.014, P.iron, [Math.cos(a) * 0.09, top + 0.04, Math.sin(a) * 0.09])); }
  root.add(part(new THREE.TorusGeometry(0.178, 0.007, 4, 18), P.iron, [0, top + 0.11, 0], { rot: [Math.PI / 2, 0, 0] }));
  const lamp = live([0, top + 0.115, 0], box(0.05, 0.05, 0.24, glow, [0, -0.025, 0])); root.add(lamp); ticks.push(t => { lamp.rotation.y = t * 1.1; });
  if (level >= 2) root.add(at([0.28, 0, 0.16], 0, cabin(0.22, 0.17, 0.11, 0.24, P.cream, stripe, { rows: 2 }), pane([0, 0.1, 0.12], 0.07, 0.07)));
  if (level >= 3) { // a lower gallery with lamps
    const y = 0.16 + h * (level >= 4 ? 5 / 7 : 0.6), R = 0.21 - 0.09 * (y - 0.16) / h + 0.05;
    root.add(crate([-0.33, 0, 0.26], 0.1, 0.3), barrel([-0.24, 0, 0.36]), cyl(R, R - 0.03, 0.03, P.stoneLight, [0, y, 0], { sides: 14 }), part(new THREE.TorusGeometry(R - 0.01, 0.007, 4, 14), level >= 4 ? P.gold : P.iron, [0, y + 0.08, 0], { rot: [Math.PI / 2, 0, 0] }));
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + 0.5; root.add(box(0.01, 0.06, 0.01, P.iron, [Math.cos(a) * (R - 0.01), y + 0.025, Math.sin(a) * (R - 0.01)])); }
  }
  if (level >= 4) { root.add(at([-0.28, 0, -0.14], 0, cabin(0.22, 0.24, 0.12, 0.24, P.cream, stripe, { rows: 2 }), pane([0, 0.14, 0.12], 0.07, 0.07))); flag(root, [0, top + 0.34, 0], 0.22, P.heart, ticks); }
  root.add(bush([-0.4, 0, -0.1], 0.06), bush([0.32, 0, -0.32], 0.07, P.roofRose));
  return finish(root, ticks);
}

function Landing(level, seed) {
  const r = rngFrom(seed), root = group(), ticks = [];
  root.add(deck(0.94, 0.92));
  // tents of the first settlers, then a longhouse
  const tent = (x, z, ry, color) => at([x, 0.07, z], ry, prism([[-0.16, 0], [0.16, 0], [0, 0.24]], 0.3, color), prism([[-0.05, 0], [0.05, 0], [0, 0.16]], 0.305, P.woodDark), beam([0, 0.21, 0.16], [0, 0.29, 0.17], 0.014, P.woodDark));
  if (level === 1) root.add(tent(-0.24, -0.2, 0.25, P.cream), tent(0.16, -0.24, -0.2, mix(P.roofRose, P.cream, 0.3)));
  else {
    const w = 0.4 + level * 0.1, h = level >= 4 ? 0.42 : level === 3 ? 0.3 : 0.24, plain = level === 2;
    root.add(at([-0.03, 0.07, -0.2], Math.PI / 2, cabin(0.38, h, 0.24, w, plain ? P.woodLight : P.plaster, plain ? P.thatch : mix(P.roofTeal, P.roofSlate, r() * 0.5), { rows: 4 })), door([-0.03, 0.07, -0.01], 0.12, 0.2, P.roofRed), chimney([w / 2 - 0.14, h + 0.1, -0.28], 0.25));
    for (const s of [-1, 1]) { root.add(pane([-0.03 + s * 0.18, 0.21, -0.01], 0.09, 0.1, { flowers: [P.heart, '#ffd15c'] })); if (level >= 4) root.add(pane([-0.03 + s * 0.18, 0.38, -0.01], 0.08, 0.09)); }
    if (level === 3) root.add(tent(0.33, 0.16, -0.5, P.cream), at([-0.03, 0.34, -0.1], 0, cabin(0.18, 0.11, 0.1, 0.2, P.plaster, P.roofRed, { over: 0.025, rows: 2 })), pane([-0.03, 0.41, 0.003], 0.08, 0.07));
    if (level >= 4) { // gate house over the door with a gilded heart
      root.add(at([-0.03, 0.07, -0.1], 0, cabin(0.24, 0.56, 0.17, 0.26, P.cream, P.roofRed)), door([-0.03, 0.07, 0.032], 0.13, 0.2, P.roofTeal), pane([-0.03, 0.42, 0.032], 0.1, 0.11, { flowers: [P.heart, '#ffd15c'] }), heart(0.1, 0.03, P.gold, [-0.03, 0.64, 0.035]), ball(0.028, metal, [-0.03, 0.83, 0.06]));
      for (const s of [-1, 1]) root.add(lantern([-0.03 + s * 0.12, 0.27, 0.06]));
    }
  }
  // camp fire
  root.add(cyl(0.07, 0.08, 0.025, P.stoneDark, [-0.08, 0.07, 0.2], { sides: 7 }), cone(0.04, 0.09, glow, [-0.08, 0.09, 0.2], { sides: 5 }), crate([-0.34, 0.07, 0.24], 0.12, 0.3), barrel([-0.36, 0.07, 0.4]), sack([0.1, 0.07, 0.36]));
  for (const s of [-1, 1]) root.add(post([s * 0.43, 0.07, 0.42], 0.12));
  flag(root, [0.4, 0.07, -0.36], 0.62, P.heart, ticks);
  return finish(root, ticks);
}

// ---------- trade ----------
function Market(level, seed) {
  const root = group(), ticks = [], wares = [['#e0523d', '#f0a23c', '#8dbb45'], [P.wheat, '#d98b4a', P.cream], ['#8a4d9a', '#e0523d', '#f3d25a'], [FISH, '#bcd8df', '#e88f7a']];
  root.add(box(0.96, 0.02, 0.94, P.path));
  for (let i = 0; i < 9; i++) root.add(box(0.27, 0.008, 0.27, i % 2 ? P.stoneLight : P.stone, [(i % 3 - 1) * 0.3, 0.02, (Math.floor(i / 3) - 1) * 0.3]));
  const spots = [[-0.27, -0.27, 0.15], [0.26, -0.27, -0.15], [-0.31, 0.16, 0.9], [0.31, 0.16, -0.9]];
  spots.slice(0, level + 1).forEach(([x, z, ry], i) => root.add(stall([x, 0.025, z], ry, CANVAS[(i + seed) % 4], wares[i])));
  // market cross in the middle, the heart grows with the market
  if (level < 4) root.add(cyl(0.09, 0.11, 0.04, P.stone, [0, 0.025, 0.02], { sides: 8 }), cyl(0.02, 0.028, 0.34 + level * 0.05, P.woodDark, [0, 0.06, 0.02], { sides: 6 }), heart(0.1 + level * 0.018, 0.04, P.heart, [0, 0.47 + level * 0.055, 0.02]));
  else { // the market hall: an open round house with a clock
    root.add(cyl(0.16, 0.18, 0.045, P.stone, [0, 0.025, 0], { sides: 8 }), cyl(0.21, 0.21, 0.03, P.woodDark, [0, 0.46, 0], { sides: 8 }), cone(0.24, 0.17, P.roofRed, [0, 0.49, 0]), box(0.13, 0.15, 0.13, P.cream, [0, 0.58, 0]), cone(0.12, 0.15, P.roofRed, [0, 0.73, 0], { sides: 4, rot: [0, Math.PI / 4, 0] }), heart(0.13, 0.05, P.gold, [0, 0.94, 0]));
    for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * 6.283; root.add(cyl(0.013, 0.016, 0.4, P.wood, [Math.cos(a) * 0.15, 0.07, Math.sin(a) * 0.15], { sides: 5 })); }
    for (const a of [0, 1, 2, 3]) root.add(at([0, 0.66, 0], a * Math.PI / 2, cyl(0.042, 0.042, 0.02, glow, [0, -0.01, 0.062], { sides: 10, rot: [Math.PI / 2, 0, 0] }), box(0.007, 0.03, 0.01, P.iron, [0, 0, 0.074])));
    root.add(lantern([0, 0.4, 0]));
  }
  root.add(crate([0.05, 0.025, 0.36], 0.1, 0.2), sack([0.16, 0.025, 0.34], 0.9), sack([-0.08, 0.025, 0.38], 0.8), barrel([0, 0.025, -0.3]));
  if (level === 3) for (const s of [-1, 1]) root.add(beam([0, 0.42, 0.02], [s * 0.4, 0.34, -0.4], 0.006, P.stoneDark), ...[1, 2, 3].map(i => prism([[-0.03, 0], [0.03, 0], [0, -0.05]], 0.006, CANVAS[i % 4], [s * i * 0.1, 0.42 - i * 0.02, 0.02 - i * 0.105])));
  return finish(root, ticks);
}

function Inn(level, seed) {
  const r = rngFrom(seed), root = group(), ticks = [], roof = level === 1 ? P.thatch : mix(P.roofPlum, P.roofRed, r() * 0.35), wall = mix(P.cream, P.plaster, r() * 0.5), h = level >= 3 ? 0.72 : level === 2 ? 0.5 : 0.31, w = level >= 2 ? 0.7 : 0.6, d = 0.42, z = -0.16, f = z + d / 2;
  root.add(box(w + 0.04, 0.05, d + 0.04, P.stone, [0, 0, z]), at([0, 0.02, z], Math.PI / 2, cabin(d, h, 0.27, w, wall, roof, { rows: 4 })));
  for (let y = 0.26; y < h; y += 0.23) root.add(box(w + 0.015, 0.028, 0.026, P.wood, [0, y, f]));
  for (const s of [-1, 0, 1]) { root.add(box(0.026, h, 0.024, P.wood, [s * (w / 2 - 0.01), 0.02, f])); for (let y = 0.38; y < h; y += 0.23) root.add(pane([s * w * 0.3, y, f], 0.09, 0.1, { flowers: s ? [P.heart, '#ffd15c'] : null, shutters: s ? null : P.roofTeal })); }
  root.add(door([0, 0.04, f], 0.13, 0.19, P.roofTeal), pane([-w * 0.3, 0.15, f], 0.11, 0.1), pane([w * 0.3, 0.15, f], 0.11, 0.1), chimney([-w * 0.3, h + 0.08, z - 0.08], 0.28));
  // sign with a heart, swinging
  const sign = live([w * 0.5 + 0.03, 0.33, f + 0.06], box(0.012, 0.13, 0.13, P.woodDark, [0, -0.15, 0]), heart(0.09, 0.03, glow, [0, -0.085, 0])); sign.children[1].rotation.y = Math.PI / 2;
  root.add(beam([w * 0.5, 0.34, f - 0.03], [w * 0.5 + 0.03, 0.34, f + 0.13], 0.018, P.woodDark), sign); ticks.push(t => { sign.rotation.x = Math.sin(t * 1.7) * 0.18; });
  // tables outside
  for (const s of level >= 2 ? [-1, 1] : [-1]) root.add(cyl(0.075, 0.075, 0.016, P.woodLight, [s * 0.27, 0.1, 0.3]), cyl(0.012, 0.03, 0.1, P.woodDark, [s * 0.27, 0, 0.3]), ...[0, 2.1, 4.2].map(a => cyl(0.026, 0.026, 0.055, P.wood, [s * 0.27 + Math.cos(a) * 0.12, 0, 0.3 + Math.sin(a) * 0.1], { sides: 7 })), ...(level >= 4 ? [cyl(0.008, 0.008, 0.26, P.cream, [s * 0.27, 0.11, 0.3], { sides: 5 }), cone(0.15, 0.07, s > 0 ? P.roofRed : P.roofTeal, [s * 0.27, 0.32, 0.3], { sides: 8 })] : [cyl(0.014, 0.012, 0.03, P.cream, [s * 0.27, 0.116, 0.3], { sides: 6 })]));
  root.add(lantern([-0.1, level > 1 ? 0.27 : 0.19, f + 0.04]), lantern([0.1, level > 1 ? 0.27 : 0.19, f + 0.04]), ...(level < 4 ? [bush([-w / 2 - 0.05, 0, f + 0.04], 0.055, P.heart)] : []));
  if (level >= 4) { // a round corner tower full of guest rooms
    const x = -0.33, tz = 0.02, th = 0.9;
    root.add(cyl(0.115, 0.115, th, wall, [x, 0, tz]), cyl(0.125, 0.125, 0.05, P.stone, [x, 0, tz]), ...[0.27, 0.5, 0.73].map(y => cyl(0.121, 0.121, 0.024, P.wood, [x, y, tz])), cone(0.165, 0.3, P.roofTeal, [x, th, tz], { sides: 10 }), ball(0.028, metal, [x, th + 0.31, tz]));
    for (const y of [0.16, 0.39, 0.62, 0.83]) root.add(at([x, y, tz], -0.05, pane([0, 0, 0.112], 0.06, 0.08)));
    root.add(box(w + 0.1, 0.03, 0.055, P.gold, [0, h + 0.32, z]));
  }
  if (level >= 3) flag(root, [w * 0.3, h + 0.24, z], 0.24, P.gold, ticks);
  return finish(root, ticks);
}

// ---------- island trades ----------
function Vineyard(level, seed) {
  const r = rngFrom(seed), root = group(), ticks = [], rows = 2 + Math.min(level, 3);
  root.add(box(0.96, 0.012, 0.94, '#b98a55'));
  for (let i = 0; i < rows; i++) {
    const z = 0.38 - i * (level >= 2 ? 0.17 : 0.2), len = z < 0.02 ? 0.5 : 0.86, x = z < 0.02 ? 0.18 : 0;
    root.add(box(len, 0.03, 0.08, P.soil, [x, 0, z]), box(len, 0.01, 0.01, P.woodLight, [x, 0.19, z]));
    for (let k = 0; k <= 4; k++) {
      const px = x + (k / 4 - 0.5) * (len - 0.05);
      root.add(box(0.016, 0.22, 0.016, P.woodDark, [px, 0, z]), ball(0.066, k % 2 ? P.leaf : P.leafDark, [px, 0.15 + r() * 0.03, z], { detail: 0, scale: [1.25, 0.85, 0.75] }));
      for (let g = 0; g < 1 + (level > 1); g++) root.add(cone(0.02, -0.055, seed % 2 ? GRAPE : '#a8b84a', [px + (g ? 0.045 : -0.03), 0.145, z + 0.045], { sides: 6 }));
    }
  }
  const x = -0.26, z = -0.24, tall = [0.18, 0.22, 0.36, 0.38][level - 1];
  root.add(at([x, 0, z], 0, cabin(0.32, tall, 0.17, 0.32, level === 1 ? P.woodLight : P.plaster, level === 1 ? P.thatch : P.roofRed)), door([x, 0.02, z + 0.16], 0.12, 0.17, GRAPE), pane([x, tall + 0.06, z + 0.16], 0.06, 0.06));
  if (level >= 3) root.add(pane([x - 0.08, 0.29, z + 0.16], 0.07, 0.08), pane([x + 0.08, 0.29, z + 0.16], 0.07, 0.08));
  if (level < 4) root.add(part(new THREE.CylinderGeometry(0.06, 0.06, 0.13, 10), P.wood, [-0.02, 0.065, -0.3], { rot: [Math.PI / 2, 0, 0] }), part(new THREE.CylinderGeometry(0.062, 0.062, 0.03, 10), P.iron, [-0.02, 0.065, -0.3], { rot: [Math.PI / 2, 0, 0] }));
  if (level >= 4) { // the winegrower's tower
    const tx = -0.02, tz = -0.33, th = 0.72;
    root.add(cyl(0.105, 0.115, th, P.cream, [tx, 0, tz]), cyl(0.125, 0.11, 0.03, P.stoneLight, [tx, th - 0.02, tz]), cone(0.16, 0.28, GRAPE, [tx, th, tz], { sides: 10 }), ball(0.028, metal, [tx, th + 0.29, tz]), pane([tx, 0.56, tz + 0.105], 0.06, 0.1), pane([tx, 0.32, tz + 0.108], 0.06, 0.1));
    flag(root, [tx, th + 0.29, tz], 0.22, P.heart, ticks);
  }
  return finish(root, ticks);
}

function Quarry(level, seed) {
  const r = rngFrom(seed), root = group(), ticks = [], rocks = [P.stone, P.stoneLight, P.stoneDark, '#a79f98'];
  root.add(box(0.96, 0.014, 0.94, '#b7a58c'));
  // stepped rock face at the back
  for (let i = 0; i < 9; i++) { const x = (i % 5 - 2) * 0.19, back = i < 5, h = (back ? 0.12 + level * 0.13 : 0.05 + level * 0.06) + r() * (0.05 + level * 0.025); root.add(box(0.2 + r() * 0.03, h, back ? 0.22 : 0.2, rocks[Math.floor(r() * 4)], [x, 0, back ? -0.34 : -0.17], { rot: [0, (r() - 0.5) * 0.15, 0] })); }
  // blocks ready to ship, in a stack
  for (let i = 0; i < 1 + level * 3; i++) root.add(box(0.13, 0.085, 0.1, i % 2 ? P.stoneLight : P.stone, [0.24 + (i % 2) * 0.14, Math.floor(i / 4) * 0.087 + 0.012, 0.2 + (Math.floor(i / 2) % 2) * 0.12]));
  // crane with a hanging block
  if (level >= 2) {
  const arm = live([-0.28, 0.01, 0.06], cyl(0.022, 0.03, 0.55, P.woodDark, [0, 0, 0], { sides: 6 }), beam([0, 0.28, 0], [0.33, 0.6, 0], 0.03, P.wood), beam([0, 0.54, 0], [0.32, 0.6, 0], 0.01, P.stoneLight), box(0.008, 0.3, 0.008, P.stoneLight, [0.32, 0.3, 0]), box(0.12, 0.08, 0.09, P.stoneLight, [0.32, 0.22, 0]));
  root.add(arm); ticks.push(t => { arm.rotation.y = Math.sin(t * 0.4) * 0.55 - 0.3; });
  } else root.add(ball(0.09, P.stone, [-0.26, 0.05, 0.02], { detail: 0 }), ball(0.06, P.stoneLight, [-0.12, 0.03, 0.08], { detail: 0 }), beam([-0.3, 0.1, 0.02], [-0.22, 0.27, 0.1], 0.016, P.woodDark), beam([-0.27, 0.285, 0.05], [-0.17, 0.255, 0.15], 0.022, P.iron));
  root.add(at([-0.3, 0.014, 0.34], 0.3, box(0.2, 0.08, 0.13, P.wood, [0, 0.05, 0]), ball(0.05, P.stone, [-0.03, 0.14, 0], { detail: 0 }), ball(0.04, P.stoneLight, [0.045, 0.14, 0.01], { detail: 0 }), ...[-1, 1].flatMap(s => [-1, 1].map(e => part(new THREE.CylinderGeometry(0.032, 0.032, 0.02, 8), P.iron, [s * 0.06, 0.032, e * 0.07], { rot: [Math.PI / 2, 0, 0] })))));
  if (level === 3) root.add(at([0.02, 0.012, 0.33], 0, cabin(0.2, 0.15, 0.1, 0.17, P.woodLight, P.roofSlate, { rows: 2 }), pane([0, 0.09, 0.088], 0.06, 0.06)));
  if (level >= 4) { // the masons' masterpiece: a marble heart on its plinth, and a stair up the rock
    root.add(box(0.2, 0.05, 0.2, P.stoneDark, [0.02, 0.012, 0.33]), box(0.15, 0.1, 0.15, P.stoneLight, [0.02, 0.06, 0.33]), heart(0.24, 0.1, '#fffaf0', [0.02, 0.29, 0.33]), box(0.16, 0.018, 0.16, P.gold, [0.02, 0.145, 0.33]));
    flag(root, [0.27, 0.6, -0.34], 0.36, P.heart, ticks);
  }
  root.add(lantern([-0.44, 0.17, 0.42]), box(0.014, 0.17, 0.014, P.woodDark, [-0.44, 0, 0.42]));
  return finish(root, ticks);
}

function Pearlery(level, seed) {
  const r = rngFrom(seed), root = group(), ticks = [], pearl = new THREE.Color('#fff4ef').getStyle();
  root.add(deck(0.94, 0.92));
  // palm-leaf hut on stilts
  const x = -0.2, z = -0.2, up = level >= 3 ? 0.2 : 0;
  if (up) root.add(cyl(0.25, 0.25, 0.022, P.wood, [x, 0.3, z], { sides: 8 }), pane([x - 0.02, 0.41, z + 0.195], 0.08, 0.09));
  root.add(cyl(0.2, 0.21, 0.24 + up, level >= 4 ? P.cream : P.woodLight, [x, 0.07, z], { sides: 8 }), cone(0.31, 0.24, level >= 4 ? P.roofRose : P.thatch, [x, 0.3 + up, z], { sides: 10 }), cone(0.2, 0.18, level >= 4 ? P.roofRed : STRAW, [x, 0.4 + up, z], { sides: 10 }), door([x, 0.07, z + 0.2], 0.11, 0.17, P.roofTeal), pane([x + 0.17, 0.2, z + 0.12], 0.06, 0.07));
  // the big shell with its pearl
  const s = 0.68 + level * 0.2, shell = (up) => { const g = group(); for (let i = -3; i <= 3; i++) g.add(part(new THREE.ConeGeometry(0.032 * s, 0.17 * s, 5), i % 2 ? P.roofRose : '#ffd9cf', [Math.sin(i * 0.36) * 0.09 * s, Math.cos(i * 0.36) * 0.09 * s, 0], { rot: [0, 0, Math.PI - i * 0.36] })); g.rotation.x = up; return g; };
  root.add(at([0.22, 0.09, 0.1], -0.2, shell(Math.PI / 2 - 0.12), shell(-0.35), ball(0.045 * s, pearl, [0, 0.05 * s, 0.07 * s], { detail: 2, smooth: true })));
  for (let i = 0; i < level + 1; i++) root.add(at([-0.36 + i * 0.13, 0.07, 0.3 + (i % 2) * 0.06], r(), cyl(0.05, 0.04, 0.04, P.wood, [0, 0, 0], { sides: 8 }), ...[0, 2, 4].map(a => ball(0.017, pearl, [Math.cos(a) * 0.02, 0.05, Math.sin(a) * 0.02]))));
  if (level >= 2) { const palm = live([0.34, 0.05, -0.3], ...[0, 1, 2, 3].map(i => cyl(0.024 - i * 0.003, 0.028 - i * 0.003, 0.14, i % 2 ? P.trunk : P.woodLight, [i * i * 0.008, i * 0.135, 0], { sides: 6 })), ...Array.from({ length: 7 }, (_, i) => { const a = i / 7 * 6.283; return part(new THREE.ConeGeometry(0.045, 0.27, 4), i % 2 ? P.leaf : P.leafDark, [0.07 + Math.cos(a) * 0.12, 0.53, Math.sin(a) * 0.12], { rot: [Math.sin(a) * 1.85, 0, -Math.cos(a) * 1.85], scale: [1, 1, 0.4] }); })); root.add(palm); ticks.push(t => { palm.rotation.z = Math.sin(t * 1.3 + seed) * 0.04; }); }
  if (level >= 4) { root.add(cyl(0.06, 0.03, 0.03, P.gold, [x, 0.75, z], { sides: 8 }), ball(0.07, pearl, [x, 0.835, z], { detail: 2, smooth: true }), cyl(0.315, 0.315, 0.02, P.gold, [x, 0.495, z], { sides: 10 })); flag(root, [0.4, 0.07, 0.36], 0.5, P.roofRose, ticks); }
  root.add(post([0.42, 0.07, 0.42], 0.12), post([-0.42, 0.07, 0.42], 0.12));
  return finish(root, ticks);
}

export const models = { Nursery, Farm, Apiary, Fishery, Harbour, Lighthouse, Landing, Market, Inn, Vineyard, Quarry, Pearlery };

/** Trading ship, bow towards +z, waterline at y = 0. */
export function ship() {
  const hull = [[-0.62, 0.36], [-0.5, -0.1], [0.42, -0.1], [0.74, 0.4], [0.5, 0.26], [-0.34, 0.24], [-0.36, 0.36]];
  const root = group(at([0, 0, 0], -Math.PI / 2, prism(hull, 0.34, P.wood), prism([[-0.63, 0.37], [-0.61, 0.29], [0.67, 0.29], [0.75, 0.4], [0.5, 0.265], [-0.34, 0.245], [-0.36, 0.37]], 0.37, P.roofRed), box(0.8, 0.02, 0.3, P.woodLight, [0.08, 0.22, 0]),
    box(0.2, 0.13, 0.26, P.cream, [-0.47, 0.3, 0]), box(0.24, 0.025, 0.3, P.roofRed, [-0.47, 0.43, 0]), box(0.02, 0.05, 0.05, glow, [-0.36, 0.34, 0.06]), box(0.02, 0.05, 0.05, glow, [-0.36, 0.34, -0.06]),
    cyl(0.02, 0.026, 1.0, P.woodDark, [0.04, 0.2, 0], { sides: 6 }), box(0.03, 0.03, 0.62, P.woodDark, [0.06, 1.0, 0]), box(0.03, 0.03, 0.5, P.woodDark, [0.06, 0.52, 0]),
    crate([0.28, 0.24, 0.06], 0.11), crate([0.27, 0.24, -0.07], 0.1, 0.3), barrel([-0.14, 0.24, 0.08]), beam([0.66, 0.36, 0], [0.92, 0.5, 0], 0.022, P.woodDark), prism([[0, 0], [0.16, -0.035], [0, -0.07]], 0.012, P.heart, [0.04, 1.27, 0])));
  // the belly of the sail
  for (let i = 0; i < 5; i++) { const a = (i + 0.5) / 5 * Math.PI; root.add(box(0.56 - i * 0.012, 0.108, 0.014, SAIL, [0, 0.915 - i * 0.098, 0.075 + Math.sin(a) * 0.08], { rot: [Math.cos(a) * -0.45, 0, 0] })); }
  root.add(heart(0.24, 0.03, P.heart, [0, 0.74, 0.16]));
  return bake(root);
}
/** Little rowing boat tied up beside a jetty. */
export const rowboat = () => group(prism([[-0.24, 0.1], [-0.17, -0.04], [0.17, -0.04], [0.27, 0.12]], 0.17, P.roofTeal), box(0.36, 0.012, 0.13, P.woodLight, [0, 0.085, 0]), box(0.04, 0.02, 0.17, P.wood, [-0.05, 0.1, 0]), box(0.04, 0.02, 0.17, P.wood, [0.1, 0.1, 0]));
