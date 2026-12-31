// What stands on an island with an old forest: its ancient trees, treehouses on them and instrument makers below, and the great treehouse in the four stages of its building.
import * as THREE from 'three';
import { PALETTE as P, glow, metal, rngFrom, part, box, cyl, cone, ball, prism } from '../kit.js';
import { mix, dark, group, at, live, cabin, pane, door, vent, bush, flower, lantern, log, beam, flag, finish } from './buildings.js';
import { puffyHeart } from './landmarks.js';
import { limb, lump, windy } from './nature.js';
import { boxes, posts, scaffold, crane, blocks } from './mega.js';

const { PI, sin, cos } = Math, HALF = PI / 2, TAU = PI * 2, DONE = 4;
const BARK = '#6f4e36', BARK_LIGHT = '#8a6546', MOSS = '#6f9a4e', GREENS = ['#3c7440', P.leafDark, '#4b8a45'], SUNNY = ['#7fb04b', '#94bd52'], MUSHROOM = '#d9483f', VARNISH = '#b8662c', ROPE = '#dcc391';

/** The foot of an old tree: a trunk that widens to the ground, and roots over the moss. */
function trunk(add, r, h, rng, roots = 8) {
  add(limb([0, -0.01, 0], [0.012, h * 0.24, 0], r * 1.6, r * 1.12, BARK, 10), limb([0.012, h * 0.23, 0], [-0.015, h * 0.66, -0.01], r * 1.13, r * 0.9, BARK, 10), limb([-0.015, h * 0.65, -0.01], [0, h, 0], r * 0.91, r * 0.62, BARK, 9));
  for (let i = 0; i < roots; i++) { const a = i / roots * TAU + rng() * 0.4, l = r * (2.3 + rng() * 0.8), c = i % 3 ? BARK : BARK_LIGHT; add(limb([sin(a) * r * 0.7, r * 1.25, cos(a) * r * 0.7], [sin(a) * l * 0.62, r * 0.28, cos(a) * l * 0.62], r * 0.52, r * 0.32, c, 5), limb([sin(a) * l * 0.58, r * 0.32, cos(a) * l * 0.58], [sin(a) * l, -0.015, cos(a) * l], r * 0.32, r * 0.08, c, 4)); }
}
/** A crown in two storeys, wide and low as all trees here. y: where it begins. */
function crown(add, y, R, high, rng, { lower = 7, gap = false, flat = 0.78 } = {}) {
  const size = R * 0.46;
  for (let i = 0; i < lower; i++) { const a = PI + (i - (lower - 1) / 2) * TAU / (lower + (gap ? 1.1 : 0)) + (rng() - 0.5) * 0.14, d = R - size; add(lump(size * (0.94 + rng() * 0.12), GREENS[i % 3], [sin(a) * d, y + size * flat * 0.8 + rng() * R * 0.07, cos(a) * d], rng, { scale: [1, flat, 1], rot: [0, rng() * 6, 0], rough: 0.14 })); }
  for (let i = 0; i < 4; i++) { const a = i * HALF + 0.5 + rng() * 0.3; add(lump(R * 0.46, i % 2 ? P.leaf : '#5b9a45', [sin(a) * R * 0.4, y + high * 0.56, cos(a) * R * 0.4], rng, { scale: [1, flat, 1], rot: [0, rng() * 6, 0], rough: 0.14 })); }
  add(lump(R * 0.46, SUNNY[0], [0, y + high - R * 0.46 * flat, 0], rng, { scale: [1, flat, 1], rough: 0.12 }), lump(R * 0.27, SUNNY[1], [R * 0.26, y + high * 0.8, R * 0.22], rng, { scale: [1, flat, 1] }));
}
const mushroom = (pos, s = 1) => at(pos, 0, cyl(0.009 * s, 0.012 * s, 0.03 * s, '#fbf0da', [0, 0, 0], { sides: 6 }), cone(0.028 * s, 0.024 * s, MUSHROOM, [0, 0.026 * s, 0], { sides: 8 }), ball(0.005 * s, '#fffaf0', [0.01 * s, 0.043 * s, 0.01 * s], { detail: 0 }));
const fern = (pos, s = 1) => at(pos, 0, ...Array.from({ length: 6 }, (_, i) => part(new THREE.ConeGeometry(0.018 * s, 0.13 * s, 4), i % 2 ? '#4f8f52' : MOSS, [cos(i / 6 * TAU) * 0.045 * s, 0.04 * s, sin(i / 6 * TAU) * 0.045 * s], { rot: [sin(i / 6 * TAU) * 0.95, 0, -cos(i / 6 * TAU) * 0.95] })));
const undergrowth = (rng, seed) => [fern([0.36, 0, 0.3]), fern([-0.38, 0, 0.2], 0.85), fern([-0.24, 0, -0.38], 0.9), mushroom([0.2 + rng() * 0.05, 0, 0.36]), mushroom([0.27, 0, 0.41], 0.7), ...(seed % 2 ? [mushroom([-0.3, 0, 0.36], 0.9)] : [flower([-0.3, 0, 0.36], '#fff3e0'), flower([-0.35, 0, 0.32], '#b98be0')]),
  ...[[0.1, 0.42], [-0.12, 0.41], [0.41, -0.12], [-0.42, -0.1]].map(([x, z]) => ball(0.045, MOSS, [x, 0.004, z], { detail: 0, scale: [1.2, 0.45, 1], rot: [0, rng() * 3, 0] }))];
const steps = (n, [ax, ay, az], [bx, by, bz], w = 0.1) => Array.from({ length: n }, (_, i) => { const k = (i + 0.5) / n; return box(w, 0.012, 0.028, P.woodLight, [ax + (bx - ax) * k, ay + (by - ay) * k, az + (bz - az) * k]); });

// ---------- ancient tree ----------
function AncientTree(level, seed) {
  const rng = rngFrom(seed + 60), tree = live([0, 0, 0]), add = (...p) => tree.add(...p), still = group(...undergrowth(rng, seed));
  trunk(add, 0.125, 0.8, rng);
  for (let i = 0; i < 4; i++) { const a = i * HALF + 0.4 + rng() * 0.4; add(limb([0, 0.5, 0], [sin(a) * 0.27, 0.74, cos(a) * 0.27], 0.055, 0.022, BARK, 5)); }
  crown(add, 0.6, 0.5, 0.68, rng, { gap: true });
  // an owl's hole, and moss on the side away from the sun
  add(ball(0.034, '#3a2a20', [0.03, 0.4, 0.112], { scale: [1, 1.25, 0.4] }), ball(0.05, MOSS, [-0.12, 0.22, 0.05], { detail: 0, scale: [0.5, 1.2, 0.9] }), ball(0.04, MOSS, [-0.1, 0.4, 0.04], { detail: 0, scale: [0.5, 1.1, 0.9] }));
  if (seed % 2) add(ball(0.017, '#fff3e0', [0.02, 0.405, 0.125], { detail: 0 }), ball(0.017, '#fff3e0', [0.045, 0.405, 0.122], { detail: 0 }));
  return windy(group(still, tree), tree, seed, rng, 0.006);
}

// ---------- treehouse ----------
/** A hut on its own deck. pos: middle of the deck. */
function hut([x, y, z], turn, s, roof, { rail = true, blooms = false } = {}) {
  const w = 0.24 * s, d = 0.2 * s, g = at([x, y, z], turn, box(w + 0.09, 0.018, d + 0.13, P.woodLight, [0, 0, 0.025]), at([0, 0.018, -0.015], 0, cabin(w, 0.15 * s, 0.11 * s, d, P.woodLight, roof, { over: 0.035, rows: 2 })), door([-0.055 * s, 0.018, d / 2 - 0.013], 0.062 * s, 0.11 * s, P.woodDark), pane([0.055 * s, 0.018 + 0.09 * s, d / 2 - 0.014], 0.05 * s, 0.055 * s, { frame: P.cream, flowers: blooms ? [P.heart, '#ffd15c'] : null }));
  if (rail) g.add(...[-1, 0.15, 1].map(k => box(0.01, 0.06, 0.01, P.woodDark, [k * (w / 2 + 0.035), 0.018, d / 2 + 0.08])), box(w * 0.6 + 0.04, 0.01, 0.01, P.woodDark, [w * 0.29, 0.07, d / 2 + 0.08]));
  return g;
}
function Treehouse(level, seed) {
  const rng = rngFrom(seed + 60), tree = live([0, 0, 0]), add = (...p) => tree.add(...p), still = group(...undergrowth(rng, seed)), y = 0.42, roofs = [P.thatch, P.roofRed, P.roofTeal, P.roofPlum], roof = roofs[level - 1], tall = 0.86 + level * 0.06;
  trunk(add, 0.125, tall, rng);
  for (let i = 0; i < 4; i++) { const a = i * HALF + 0.4 + rng() * 0.4; add(limb([0, y + 0.18, 0], [sin(a) * 0.26, tall + 0.02, cos(a) * 0.26], 0.05, 0.02, BARK, 5)); }
  crown(add, tall - 0.14, 0.46, 0.56 + level * 0.02, rng, { flat: 0.7 });
  // the first hut leans on the trunk, held by two beams; it has a ladder, later a stair
  add(hut([0.07, y, 0.235], 0.12, 1 + level * 0.04, roof, { blooms: level >= 2 }), beam([0.0, y - 0.18, 0.1], [0.02, y, 0.33], 0.022, P.wood), beam([0.08, y - 0.18, 0.08], [0.19, y, 0.31], 0.022, P.wood));
  if (level < 3) add(beam([-0.095, 0, 0.45], [-0.085, y + 0.05, 0.345], 0.01, ROPE), beam([-0.025, 0, 0.45], [-0.015, y + 0.05, 0.345], 0.01, ROPE), ...steps(8, [-0.06, 0.02, 0.45], [-0.05, y, 0.35], 0.07));
  else for (let i = 0; i < 11; i++) { const a = -0.5 - i * 0.32, h = 0.03 + i * (y - 0.03) / 11; add(at([0, h, 0], a, box(0.075, 0.014, 0.13, P.woodLight, [0, 0, 0.2]), i % 2 ? box(0.009, 0.09, 0.009, P.woodDark, [0, 0.014, 0.255]) : group())); }
  if (level >= 2) { // a second, smaller one, and a swing below
    add(hut([-0.27, y + 0.14, 0.05], -1.25, 0.82, level >= 3 ? P.roofRose : roof), beam([-0.08, y - 0.02, 0.02], [-0.33, y + 0.14, 0.05], 0.02, P.wood));
    add(limb([0.1, y - 0.03, 0.02], [0.42, y + 0.02, 0.02], 0.028, 0.014, BARK, 5));
    const seat = live([0.36, y, 0.02], ...[-0.045, 0.045].map(s => box(0.007, y - 0.13, 0.007, ROPE, [0, 0.13 - y, s])), box(0.05, 0.013, 0.12, P.heart, [0, 0.12 - y, 0])); add(seat); seat.name = 'swing';
  }
  if (level >= 3) { // a lookout at the back, and a bridge of ropes to it
    add(hut([0.21, y + 0.22, -0.15], 2.2, 0.78, P.roofTeal), beam([0.06, y + 0.04, -0.04], [0.26, y + 0.21, -0.18], 0.02, P.wood), ...steps(5, [0.27, y + 0.01, 0.2], [0.33, y + 0.21, 0.0], 0.09));
    for (const [x, h, z] of [[-0.14, y - 0.05, 0.36], [0.24, y - 0.05, 0.36]]) add(box(0.005, 0.05, 0.005, P.woodDark, [x, h, z]), lantern([x, h - 0.045, z]));
  }
  if (level >= 4) { // a nest above the leaves with a flag, and lights all through the crown
    const top = tall + 0.4;
    add(cyl(0.1, 0.075, 0.05, P.woodLight, [0.02, top, 0], { sides: 9 }), cyl(0.105, 0.105, 0.012, P.woodDark, [0.02, top + 0.045, 0], { sides: 9 }), cyl(0.012, 0.012, 0.22, P.woodDark, [0.02, top, 0], { sides: 5 }), cone(0.12, 0.08, P.roofRed, [0.02, top + 0.19, 0], { sides: 8 }), puffyHeart(0.075, 0.035, metal, [0.02, top + 0.31, 0]));
    for (let i = 0; i < 18; i++) { const a = i * 2.4, u = 0.1 + (i % 6) * 0.09; add(ball(0.013, glow, [sin(a) * (0.43 - u * 0.14), tall - 0.06 + u * 0.62, cos(a) * (0.43 - u * 0.14)], { detail: 0 })); }
    add(at([0.07, y - 0.075, 0.42], 0, ...[-2, -1, 0, 1, 2].map(i => prism([[-0.018, 0], [0.018, 0], [0, -0.035]], 0.006, [P.heart, '#ffd15c', P.roofTeal][Math.abs(i)], [i * 0.05, 0.05 - (4 - i * i) * 0.006, 0]))));
  }
  const swing = tree.children.find(o => o.name === 'swing');
  return windy(group(still, tree), tree, seed, rng, 0.005, swing && (s => { swing.rotation.z = sin(s * 1.5) * 0.2; }));
}

// ---------- instrument maker ----------
/** A violin seen from the front, standing on its foot. */
function violin(pos, s, turn = 0, lean = 0, color = VARNISH) {
  const g = at(pos, turn, ball(0.055 * s, color, [0, 0.05 * s, 0], { scale: [1, 0.9, 0.36] }), ball(0.042 * s, color, [0, 0.12 * s, 0], { scale: [1, 0.9, 0.36] }), box(0.05 * s, 0.05 * s, 0.032 * s, color, [0, 0.06 * s, 0]), box(0.014 * s, 0.15 * s, 0.016 * s, '#3a2a24', [0, 0.1 * s, 0.017 * s]), cyl(0.012 * s, 0.009 * s, 0.03 * s, dark(color), [0, 0.245 * s, 0.012 * s], { sides: 6 }), box(0.03 * s, 0.006 * s, 0.012 * s, P.cream, [0, 0.055 * s, 0.022 * s]));
  g.rotation.x = lean; return g;
}
const drum = (pos, r, h, color) => at(pos, 0, cyl(r, r, h, color, [0, 0, 0], { sides: 10 }), cyl(r + 0.004, r + 0.004, 0.012, P.cream, [0, h, 0], { sides: 10 }), cyl(r + 0.005, r + 0.005, 0.01, P.gold, [0, h * 0.85, 0], { sides: 10 }), cyl(r + 0.005, r + 0.005, 0.01, P.gold, [0, 0.01, 0], { sides: 10 }));
function InstrumentMaker(level, seed) {
  const r = rngFrom(seed), root = group(), ticks = [], y = 0.014, w = 0.5 + level * 0.05, h = 0.22 + level * 0.03, d = 0.36, x = level >= 3 ? -0.1 : -0.04, z = -0.2, front = z + d / 2, roof = ['#5b8f78', P.roofRed, P.roofPlum, P.roofTeal][level - 1];
  root.add(box(0.94, y, 0.92, '#b99f74'), ...Array.from({ length: 9 }, () => ball(0.02 + r() * 0.012, r() < 0.5 ? P.woodLight : '#efd09a', [(r() - 0.5) * 0.8, y + 0.004, 0.12 + r() * 0.28], { detail: 0, scale: [1.3, 0.3, 0.8], rot: [0, r() * 3, 0] }))); // shavings
  root.add(box(w + 0.03, 0.04, d + 0.03, P.stone, [x, y, z]), at([x, y, z], HALF, cabin(d, h, 0.17, w, P.woodLight, roof, { rows: 4 })));
  for (const s of [-1, 1]) root.add(box(0.026, h, 0.026, P.wood, [x + s * (w / 2 - 0.006), y, front - 0.006]));
  root.add(door([x - w * 0.28, y + 0.02, front], 0.1, 0.17, P.roofTeal), pane([x + w * 0.16, y + 0.15, front], 0.2, 0.12, { frame: P.woodDark }), at([x - w * 0.2, y + 0.14, z - d / 2], PI, pane([0, 0, 0], 0.09, 0.09)), at([x + w / 2, y + 0.14, z], HALF, pane([0, 0, 0], 0.09, 0.09)));
  root.add(violin([x + w * 0.16 - 0.04, y + 0.1, front + 0.014], 0.42), violin([x + w * 0.16 + 0.04, y + 0.1, front + 0.014], 0.36, 0, 0, '#d9a35a')); // in the window
  root.add(at([x + w * 0.3, 0, z - 0.06], 0, box(0.075, 0.26, 0.075, P.stone, [0, y + h, 0]), box(0.1, 0.025, 0.1, P.stoneLight, [0, y + h + 0.26, 0]), vent([0, y + h + 0.33, 0])));
  // the sign over the door swings in the wind
  const sign = live([x - w * 0.28, y + h + 0.02, front + 0.13], box(0.004, 0.03, 0.004, P.iron, [0, -0.03, 0]), at([0, -0.215, 0], 0, violin([0, 0, 0], 0.72)));
  root.add(box(0.014, 0.014, 0.16, P.iron, [x - w * 0.28, y + h + 0.02, front + 0.065]), sign); ticks.push(t => { sign.rotation.z = sin(t * 1.3 + seed) * 0.09; });
  // the bench: a violin in the making, planes and glue
  root.add(box(0.27, 0.02, 0.12, P.woodLight, [0.17, y + 0.1, 0.17]), ...[-1, 1].flatMap(a => [-1, 1].map(b => box(0.018, 0.1, 0.018, P.woodDark, [0.17 + a * 0.12, y, 0.17 + b * 0.045]))), at([0.12, y + 0.128, 0.17], 0.6, part(new THREE.IcosahedronGeometry(0.04, 1), '#e8c58c', [0, 0, 0.012], { scale: [0.9, 0.3, 1.1] }), part(new THREE.IcosahedronGeometry(0.03, 1), '#e8c58c', [0, 0, -0.042], { scale: [0.9, 0.35, 1.1] })), box(0.05, 0.022, 0.022, P.wood, [0.235, y + 0.12, 0.15]), cyl(0.014, 0.012, 0.028, P.roofTeal, [0.27, y + 0.12, 0.195], { sides: 7 }));
  // fallen branches, never a felled tree
  for (let i = 0; i < 2 + level; i++) root.add(at([-0.36 + (i % 3) * 0.05, y + 0.024 + Math.floor(i / 3) * 0.04, 0.3], 0.08 * (i % 2), log(0.021 + r() * 0.005, 0.2, [0, 0, 0], i % 2 ? BARK : BARK_LIGHT)));
  if (level >= 2) root.add(violin([0.385, y, 0.0], 1.15, 0.25, -0.16), drum([-0.14, y, 0.35], 0.045, 0.06, P.roofRed)); // a cello against the wall
  if (level >= 3) { // the hall where they are tried out
    const hx = 0.31, hz = -0.24;
    root.add(at([hx, y, hz], 0, cabin(0.27, h - 0.05, 0.14, 0.34, P.cream, roof, { rows: 3 }), pane([0, 0.13, 0.17], 0.11, 0.11, { flowers: [P.heart, '#fff3e0'] })), drum([-0.03, y, 0.38], 0.034, 0.045, P.roofTeal));
    root.add(...[0, 1, 2].map(i => box(0.006, 0.05, 0.006, ROPE, [0.02 + i * 0.075, y + h - 0.045, front + 0.02])), ...[0, 1, 2].map(i => at([0.02 + i * 0.075, y + h - 0.11, front + 0.02], 0, ball(0.022, ['#d9a35a', VARNISH, '#8c4a2c'][i], [0, 0, 0], { scale: [1, 1.15, 0.5] }), box(0.008, 0.06, 0.008, P.woodDark, [0, 0.015, 0]))));
  }
  if (level >= 4) { // a golden harp for the festivals
    const g = at([0.36, y, 0.34], -0.35, box(0.13, 0.02, 0.07, P.stoneLight), beam([-0.045, 0.02, 0], [-0.045, 0.25, 0], 0.016, metal), beam([-0.045, 0.25, 0], [0.055, 0.19, 0], 0.018, metal), beam([-0.035, 0.03, 0], [0.055, 0.19, 0], 0.026, VARNISH), ball(0.018, metal, [-0.045, 0.265, 0]));
    for (let i = 0; i < 5; i++) { const k = (i + 1) / 6; g.add(box(0.003, 0.2 * (1 - k * 0.92), 0.003, '#fff3e0', [-0.045 + k * 0.1, 0.03 + k * 0.165, 0])); }
    root.add(g); flag(root, [x - w / 2 + 0.03, y + h + 0.13, z], 0.27, P.heart, ticks);
  }
  root.add(bush([-0.43, y, -0.02], 0.05, level >= 2 ? '#ffd15c' : undefined), mushroom([-0.42, y, 0.13], 1.05), lantern([0.44, 0.17, 0.2]), box(0.014, 0.17, 0.014, P.woodDark, [0.44, 0, 0.2]));
  return finish(root, ticks);
}

// ---------- great treehouse: 3 by 3, decks and huts around one giant tree ----------
function GreatTreehouse(level, seed, stage = DONE) {
  const g = new THREE.Group(), ticks = [], rng = rngFrom(seed + 9), add = (...p) => g.add(...p), decks = [[0.72, 0.8], [1.42, 0.66]], roofs = [P.roofRed, P.roofTeal, P.roofRose, P.roofPlum, P.thatch];
  add(cyl(1.46, 1.48, 0.02, '#7fa257', [0, 0, 0], { sides: 26 }), cyl(0.92, 0.94, 0.012, mix(P.path, MOSS, 0.35), [0, 0.018, 0], { sides: 20 }), box(0.3, 0.014, 0.6, P.path, [0, 0.018, 1.16]));
  trunk(add, 0.27, 2.0, rng, 11);
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.3; add(limb([0, 1.45, 0], [sin(a) * 0.72, 2.12, cos(a) * 0.72], 0.115, 0.045, BARK, 6)); }
  crown(add, 1.92, 1.28, 1.05, rng, { lower: 10, flat: 0.6 });
  /** A deck around the trunk on beams, open: how much of the circle it covers. */
  const deck = ([y, R], open = TAU, rail = true) => {
    const n = Math.round(open / TAU * 20), spots = Array.from({ length: n }, (_, i) => -open / 2 + (i + 0.5) / n * open), wide = 2 * R * Math.tan(PI / 20);
    add(boxes(wide, 0.03, R - 0.2, P.woodLight, spots.map(a => [sin(a) * (R + 0.2) / 2, y, cos(a) * (R + 0.2) / 2, a])), boxes(wide + 0.005, 0.034, 0.05, P.wood, spots.map(a => [sin(a) * (R - 0.02), y - 0.002, cos(a) * (R - 0.02), a])));
    add(...spots.filter((_, i) => i % 3 === 1).map(a => beam([sin(a) * 0.24, y - 0.34, cos(a) * 0.24], [sin(a) * (R - 0.12), y, cos(a) * (R - 0.12)], 0.035, P.wood)));
    if (rail) add(posts(0.009, 0.11, P.woodDark, spots.map(a => [sin(a + PI / 20) * (R - 0.02), y + 0.03, cos(a + PI / 20) * (R - 0.02)]), 4), boxes(wide, 0.012, 0.012, ROPE, spots.filter(a => Math.abs(a) > 0.2 || y > 1).map(a => [sin(a) * (R - 0.02), y + 0.125, cos(a) * (R - 0.02), a])));
  };
  /** A hut on a deck, looking outwards. walls: without its roof yet. */
  const home = (y, a, d, s, roof, walls) => {
    const w = 0.33 * s, h = 0.23 * s, deep = 0.27 * s, place = at([sin(a) * d, y + 0.03, cos(a) * d], a);
    if (walls) place.add(box(w, h, deep, P.woodLight), box(w - 0.04, 0.01, deep - 0.04, P.woodDark, [0, h - 0.004, 0]));
    else place.add(cabin(w, h, 0.16 * s, deep, P.woodLight, roof, { over: 0.045, rows: 3 }));
    place.add(door([-w * 0.22, 0, deep / 2], 0.085 * s, 0.15 * s, P.woodDark), walls ? box(0.07 * s, 0.08 * s, 0.01, P.woodDark, [w * 0.22, 0.09 * s, deep / 2]) : pane([w * 0.22, 0.13 * s, deep / 2], 0.075 * s, 0.08 * s, { frame: P.cream, flowers: stage > 3 ? [P.heart, '#ffd15c', '#fff3e0'] : null }));
    add(place);
  };
  const low = [0.62, 1.75, -0.62, -1.75, PI], up = [0, 2.1, -2.1];
  if (!stage) { // posts and the ring of beams the first deck will rest on
    add(posts(0.03, 0.62, P.wood, Array.from({ length: 6 }, (_, i) => { const a = i / 6 * TAU + 0.5; return [sin(a) * 0.7, 0.02, cos(a) * 0.7]; })), ...Array.from({ length: 6 }, (_, i) => { const a = i / 6 * TAU + 0.5, b = a + TAU / 6; return beam([sin(a) * 0.7, 0.62, cos(a) * 0.7], [sin(b) * 0.7, 0.62, cos(b) * 0.7], 0.04, P.woodLight); }),
      boxes(0.16, 0.1, 0.16, P.stoneLight, Array.from({ length: 6 }, (_, i) => { const a = i / 6 * TAU + 0.5; return [sin(a) * 0.7, 0.02, cos(a) * 0.7]; })));
    add(crane(1.3, [1.05, 0.02, 0.75], ticks), blocks(-0.95, 0.95, 0.02), scaffold(0.7, 0.55, [0.1, 0.02, 1.0]), ...[0, 1, 2, 3, 4].map(i => at([-1.0 + (i % 3) * 0.07, 0.045 + Math.floor(i / 3) * 0.055, 0.35], 0, log(0.03, 0.42, [0, 0, 0], BARK_LIGHT))));
    return finish(g, ticks);
  }
  deck(decks[0], TAU, stage > 1);
  low.forEach((a, i) => home(decks[0][0], a, 0.52, 1, roofs[i % 5], stage === 1));
  if (stage >= 2) { deck(decks[1], TAU, stage > 2); up.forEach((a, i) => home(decks[1][0], a, 0.43, 0.9, roofs[(i + 2) % 5], stage === 2)); }
  // the stair winds up from the ground
  const turns = (from, to, start, n, R) => { for (let i = 0; i < n; i++) { const a = start - i * 0.21, y = from + (to - from) * (i + 0.5) / n; add(at([0, y, 0], a, box(0.115, 0.02, 0.2, P.woodLight, [0, 0, R]), i % 2 ? box(0.012, 0.14, 0.012, P.woodDark, [0, 0.02, R + 0.09]) : group())); } };
  turns(0.02, decks[0][0], 2.25, 11, 0.9);
  if (stage >= 2) turns(decks[0][0] + 0.03, decks[1][0], 1.2, 9, 0.74);
  if (stage < DONE) {
    if (stage === 1) add(crane(1.7, [1.05, 0.02, 0.8], ticks), scaffold(0.8, 0.75, [-0.1, 0.02, 1.02]), blocks(-1.0, 0.9, 0.02));
    if (stage === 2) add(crane(2.3, [1.1, 0.02, 0.75], ticks), scaffold(0.7, 1.35, [-0.45, 0.02, 0.98]), blocks(-1.05, 0.8, 0.02));
    if (stage === 3) add(scaffold(0.6, 1.35, [-0.45, 0.02, 0.98]), blocks(1.0, 0.95, 0.02), box(0.26, 0.12, 0.2, P.wood, [1.02, 0.02, 0.6]));
    return finish(g, ticks);
  }
  // finished: a lookout above the leaves, bridges to smaller huts, lanterns, flags, and gardens below
  const top = 2.93;
  add(cyl(0.3, 0.24, 0.05, P.woodLight, [0, top, 0], { sides: 12 }), posts(0.012, 0.24, P.woodDark, Array.from({ length: 6 }, (_, i) => [sin(i / 6 * TAU) * 0.26, top + 0.04, cos(i / 6 * TAU) * 0.26]), 5), cone(0.38, 0.24, P.roofRed, [0, top + 0.27, 0], { sides: 12 }), cyl(0.27, 0.27, 0.012, ROPE, [0, top + 0.13, 0], { sides: 12 }), puffyHeart(0.2, 0.09, metal, [0, top + 0.64, 0], { rot: [0, PI / 4, 0] }));
  [[1.14, 0.55, 1.06, 1.18], [-1.14, 0.55, 1.06, -1.18]].forEach(([x, , z, a], i) => { // two huts on posts of their own, reached over swaying bridges
    const y = 0.5; add(posts(0.022, y, P.wood, [[-0.16, -0.15], [0.16, -0.15], [-0.16, 0.15], [0.16, 0.15]].map(([p, q]) => [x + p, 0.02, z + q])), box(0.44, 0.03, 0.4, P.woodLight, [x, y, z]));
    add(at([x, y + 0.03, z], i ? -0.35 : 0.35, cabin(0.28, 0.2, 0.15, 0.24, P.woodLight, i ? P.roofTeal : P.roofPlum, { over: 0.04, rows: 3 }), pane([0, 0.11, 0.12], 0.075, 0.075, { flowers: [P.heart, '#fff3e0'] })));
    const from = [Math.sign(x) * 0.62, decks[0][0] + 0.03, 0.56], to = [x - Math.sign(x) * 0.17, y + 0.04, z - 0.16], n = 7;
    for (let k = 0; k <= n; k++) { const u = k / n, sag = sin(u * PI) * 0.07; add(box(0.12, 0.012, 0.045, P.wood, [from[0] + (to[0] - from[0]) * u, from[1] + (to[1] - from[1]) * u - sag, from[2] + (to[2] - from[2]) * u], { rot: [0, a, 0] })); }
  });
  add(...Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU + 0.16; return group(box(0.006, 0.1, 0.006, P.woodDark, [sin(a) * 0.74, decks[0][0] - 0.1, cos(a) * 0.74]), lantern([sin(a) * 0.74, decks[0][0] - 0.145, cos(a) * 0.74])); }));
  for (let i = 0; i < 34; i++) { const a = i * 2.4, u = (i % 9) / 9, R = 1.2 - u * 0.5; add(ball(0.022, glow, [sin(a) * R, 2.02 + u * 0.68, cos(a) * R], { detail: 0 })); }
  const door0 = at([0, 0.02, 0.4], 0, prism([[-0.1, 0], [0.1, 0], [0.1, 0.2], [0.06, 0.27], [0, 0.3], [-0.06, 0.27], [-0.1, 0.2]], 0.05, P.roofRed), prism([[-0.125, 0], [0.125, 0], [0.125, 0.21], [0.07, 0.3], [0, 0.33], [-0.07, 0.3], [-0.125, 0.21]], 0.03, P.woodLight), ball(0.014, metal, [0.055, 0.12, 0.03]), puffyHeart(0.07, 0.03, P.cream, [0, 0.21, 0.03])); add(door0);
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + 0.2; if (cos(a) > 0.93) continue; const x = sin(a) * 1.33, z = cos(a) * 1.33; add(i % 4 === 0 ? fern([x, 0.02, z], 1.4) : i % 4 === 2 ? mushroom([x, 0.02, z], 1.8) : group(...[0, 1, 2].map(k => flower([x + cos(k * 2.1) * 0.05, 0.02, z + sin(k * 2.1) * 0.05], [P.heart, '#ffd15c', '#b98be0', '#fff3e0'][(i + k) % 4], 0.07)))); }
  flag(g, [0.5, decks[1][0], 0.38], 0.42, P.heart, ticks); flag(g, [-0.5, decks[1][0], 0.38], 0.42, P.gold, ticks);
  return finish(g, ticks);
}

export const models = { AncientTree, Treehouse, InstrumentMaker, GreatTreehouse };
