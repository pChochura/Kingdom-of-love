// Mega structures: the Gallery, the Cathedral and the Colosseum. Each is drawn in the four stages of its building and finished:
// a stage shows what is done, with scaffolding, a crane and stone where the work goes on.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PALETTE as P, glow, metal, rngFrom, part, box, cyl, cone, ball, prism, gable, group, bake } from '../kit.js';
import { taper, dome, arch, archWindow, ring, puffyHeart, streetLamp } from './landmarks.js';
import { live, dark, flag, finish } from './buildings.js';

const { PI, sin, cos } = Math, HALF = PI / 2, DONE = 4;
const WALL = '#f3e6cf', TRIM = '#cfc3b0', TRAVERTINE = '#ecd9b4', GLASS = '#b9dfe6', CLOTH = P.roofRed, GROUND = '#c9a67c', INSIDE = '#8a7763';

// ---------- shared pieces ----------

/** The same piece in many places as one part, so that bake() has little to compare. spots: [x, y, z, turn = 0, lean = 0]; y is the foot. */
function many(geometry, color, spots, o) {
  geometry.computeBoundingBox(); geometry.translate(0, -geometry.boundingBox.min.y, 0);
  const m = new THREE.Matrix4(), e = new THREE.Euler(0, 0, 0, 'YXZ');
  return part(mergeGeometries(spots.map(([x, y, z, turn = 0, lean = 0]) => geometry.clone().applyMatrix4(m.makeRotationFromEuler(e.set(lean, turn, 0)).setPosition(x, y, z)))), color, [0, 0, 0], o);
}
const boxes = (w, h, d, color, spots) => many(new THREE.BoxGeometry(w, h, d), color, spots);
const posts = (r, h, color, spots, sides = 6) => many(new THREE.CylinderGeometry(r, r, h, sides), color, spots);
const span = (n, from, to) => Array.from({ length: n }, (_, i) => from + (to - from) * i / (n - 1));

/** Scaffolding along x, its front to +z: posts, planks and a ladder, middle of the foot at pos. */
function scaffold(w, h, [x, y, z], turn = 0) {
  const n = Math.max(2, Math.round(w / 0.3) + 1), floors = Math.max(1, Math.round(h / 0.32)), xs = span(n, -w / 2, w / 2), g = new THREE.Group();
  g.add(posts(0.012, h + 0.08, P.woodDark, xs.flatMap(a => [[a, 0, 0.07], [a, 0, -0.05]]), 4));
  g.add(boxes(w + 0.06, 0.016, 0.15, P.woodLight, Array.from({ length: floors }, (_, i) => [0, h * (i + 1) / floors - 0.02, 0.01])));
  g.add(boxes(0.014, h, 0.014, P.wood, [-0.03, 0.03].map(a => [a, 0, 0.1])), boxes(0.06, 0.01, 0.012, P.wood, span(Math.round(h / 0.07), 0.04, h - 0.03).map(b => [0, b, 0.1])));
  g.position.set(x, y, z); g.rotation.y = turn; return g;
}
/** A wooden crane with a turning arm. */
function crane(h, [x, y, z], ticks) {
  const reach = h * 0.55, arm = live([x, y + h, z], box(reach * 1.4, 0.035, 0.035, P.wood, [reach * 0.35, 0, 0]), box(0.1, 0.09, 0.09, P.stoneDark, [-reach * 0.32, -0.05, 0]),
    cyl(0.005, 0.005, h * 0.4, P.woodDark, [reach, -h * 0.4, 0], { sides: 4 }), box(0.11, 0.08, 0.09, P.stoneLight, [reach, -h * 0.4 - 0.08, 0]));
  ticks.push(t => { arm.rotation.y = sin(t * 0.25) * 0.9; });
  return group(cyl(0.022, 0.03, h, P.woodDark, [x, y, z], { sides: 6 }), box(0.22, 0.03, 0.22, P.woodDark, [x, y, z]), arm);
}
const blocks = (x, z, y = 0) => boxes(0.12, 0.07, 0.08, P.stoneLight, [[x, y, z], [x + 0.13, y, z + 0.01, 0.1], [x + 0.06, y + 0.071, z, -0.1], [x + 0.02, y, z + 0.11, 0.3]]);
const planks = (x, z, y = 0) => boxes(0.34, 0.02, 0.05, P.woodLight, [[x, y, z], [x, y, z + 0.06], [x + 0.01, y + 0.021, z + 0.03, 0.08]]);
const blooms = (spots, rng) => group(many(new THREE.IcosahedronGeometry(0.05, 0), P.leaf, spots.map(([x, z]) => [x, -0.01, z])),
  ...[P.heart, '#ffd166', '#fff3e0'].map((c, k) => many(new THREE.OctahedronGeometry(0.018), c, spots.map(([x, z]) => { const a = k * 2.1 + rng(); return [x + cos(a) * 0.03, 0.05, z + sin(a) * 0.03]; }))));
/** A wall panel w wide and h high with an arch cut through it, t thick, its outer face at z = 0. */
function bay(w, h, open, high, t, foot = 0) {
  const shape = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]].map(p => new THREE.Vector2(...p)));
  shape.holes.push(new THREE.Path(arch(open, high, 5).reverse().map(([x, y]) => new THREE.Vector2(x, y + foot + 0.002))));
  return new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: false }).translate(0, 0, -t);
}

// ---------- gallery: 1 by 4, its arcade to +x ----------

function Gallery(level, seed, stage = DONE) {
  const g = new THREE.Group(), ticks = [], rng = rngFrom(seed), W = 0.62, L = 3.5, X = -0.08, B = 0.07, H = 0.56, front = X + W / 2, zs = span(9, -1.24, 1.24), step = zs[1] - zs[0], ends = [-1.5, 1.5];
  g.add(box(0.94, 0.02, 3.92, GROUND), box(W + 0.16, B, L + 0.2, P.stone, [X, 0, 0]));
  if (stage >= 1) {
    const h = stage === 1 ? H * 0.62 : H;
    g.add(box(0.05, h, 2.6, WALL, [X - W / 2 + 0.025, B, 0]), box(W - 0.04, 0.012, 2.6, P.roofRose, [X, B, 0]));
    if (stage === 1) g.add(boxes(0.07, h, 0.07, WALL, [...zs, zs[0] - step, zs[8] + step].map(z => [front - 0.03, B, z - step / 2]).slice(1)));
    else g.add(many(bay(step + 0.001, H, step * 0.68, H * 0.82, 0.05), WALL, zs.map(z => [front, B, z, HALF])), posts(0.017, H * 0.6, P.stoneLight, [...zs, zs[8] + step].map(z => [front + 0.015, B, z - step / 2])));
    for (const z of ends) { // the two end houses
      g.add(box(W + 0.1, h + (stage > 1 ? 0.14 : 0), 0.54, P.plaster, [X, B, z]));
      if (stage === 1) g.add(box(W, 0.012, 0.44, INSIDE, [X, B + h, z]));
      if (stage > 1) g.add(archWindow(0.16, 0.36, [front + 0.05, B + 0.03, z], HALF, stage > 2 ? glow : P.woodDark), archWindow(0.16, 0.36, [X, B + 0.1, z + Math.sign(z) * 0.27], z > 0 ? 0 : PI), box(W + 0.16, 0.035, 0.6, TRIM, [X, B + H + 0.14, z]));
    }
  } else g.add(box(W, 0.012, L, P.soil, [X, B, 0]), boxes(0.09, 0.1, 0.09, P.stoneLight, zs.map(z => [front - 0.04, B, z])), boxes(0.09, 0.06, 0.09, P.stoneLight, zs.map(z => [X - W / 2 + 0.05, B, z])));
  const top = B + H, vault = (r, len, color, y = top) => part(new THREE.CylinderGeometry(r, r, len, 12, 1, false, HALF, PI), color, [X, y, 0], { rot: [HALF, 0, 0], scale: [1, 1, 0.72] });
  if (stage >= 2) {
    const ribs = many(new THREE.TorusGeometry(W / 2 - 0.015, 0.012, 4, 10, PI).scale(1, 0.72, 1), stage > 3 ? P.gold : P.wood, zs.map(z => [X, top, z]));
    g.add(box(W + 0.05, 0.03, 2.5, TRIM, [X, top - 0.03, 0]), ribs);
    if (stage >= 3) g.add(vault(W / 2 - 0.02, 2.48, GLASS), box(0.03, 0.03, 2.5, stage > 3 ? metal : P.wood, [X, top + W * 0.36 - 0.02, 0]));
    for (const z of ends) {
      const y = top + 0.17;
      if (stage === 2) g.add(boxes(0.02, 0.24, 0.02, P.wood, [[X - 0.12, y, z], [X + 0.12, y, z], [X, y, z - 0.12], [X, y, z + 0.12]]));
      else g.add(cyl(0.235, 0.25, 0.08, WALL, [X, y, z], { sides: 12 }), part(new THREE.SphereGeometry(0.235, 14, 6, 0, PI * 2, 0, HALF), P.roofTeal, [X, y + 0.08, z], { smooth: true }));
    }
  }
  if (stage < DONE) {
    if (stage === 1 || stage === 2) g.add(scaffold(2.3, stage === 1 ? 0.5 : 0.72, [0.36, 0.02, 0], HALF));
    if (stage === 3) g.add(scaffold(0.6, 0.85, [0.4, 0.02, 1.5], HALF), planks(0.32, -0.4, 0.02));
    if (stage < 3) g.add(crane(stage ? 1.25 : 0.9, [0.36, 0.02, -1.7], ticks), blocks(0.28, 1.55, 0.02));
    if (!stage) g.add(planks(0.3, 0.4, 0.02));
    return finish(g, ticks);
  }
  // pictures on the back wall, seen through the arches, and statues in front
  const inks = [P.heart, '#5b8fd6', '#ffd166', '#c79bff'];
  g.add(boxes(0.016, 0.2, 0.2, P.gold, zs.map(z => [X - W / 2 + 0.055, B + 0.16, z])), ...inks.map((c, i) => boxes(0.016, 0.16, 0.16, c, zs.filter((_, j) => j % 4 === i).map(z => [X - W / 2 + 0.062, B + 0.18, z]))));
  for (const z of ends) g.add(cyl(0.05, 0.06, 0.07, P.stoneLight, [X, top + 0.47, z], { sides: 8 }), puffyHeart(0.17, 0.08, metal, [X, top + 0.64, z], { rot: [0, HALF, 0] }));
  g.add(boxes(0.09, 0.12, 0.09, P.stone, [-0.93, 0.93].map(z => [0.4, 0.02, z])), many(new THREE.CylinderGeometry(0.018, 0.045, 0.17, 7), '#fbf6ea', [-0.93, 0.93].map(z => [0.4, 0.14, z])), many(new THREE.IcosahedronGeometry(0.032, 1), '#fbf6ea', [-0.93, 0.93].map(z => [0.4, 0.3, z])));
  g.add(boxes(0.18, 0.025, 0.5, P.stoneLight, [[0.33, 0.02, 0]]), streetLamp(0.42, 0.32, 0.24), streetLamp(0.42, -0.32, 0.24), blooms([-1.8, -1.2, -0.62, 0.62, 1.2, 1.8].map(z => [0.42, z]), rng));
  flag(g, [X, top + 0.18, 1.18], 0.42, CLOTH, ticks); flag(g, [X, top + 0.18, -1.18], 0.42, P.roofTeal, ticks);
  return finish(g, ticks);
}

// ---------- cathedral: 3 by 4, its doors to +z ----------

function Cathedral(level, seed, stage = DONE) {
  const g = new THREE.Group(), ticks = [], rng = rngFrom(seed), B = 0.09, w = 0.74, aisle = 0.3, H = 1.12, low = 0.56, back = -1.25, front = 1.2, len = front - back, zc = (front + back) / 2, wide = w / 2 + aisle, crossing = -0.45, tw = 0.52, tx = 0.66, tz = 1.3;
  const ROOF = P.roofTeal, EDGE = dark(ROOF, 0.35), bays = span(4, 0.05, 0.92), backBays = [-0.98], every = [...bays, ...backBays];
  g.add(box(2.9, 0.02, 3.9, GROUND), box(2.1, B, 3.02, P.stone, [0, 0, 0.09]), box(2.5, B, 0.7, P.stone, [0, 0, crossing]), cyl(w / 2 + 0.12, w / 2 + 0.16, B, P.stone, [0, 0, back - 0.05], { sides: 12 }));
  if (!stage) {
    g.add(box(1.9, 0.012, 2.8, P.soil, [0, B, 0.09]), boxes(0.14, 0.14, 0.14, P.stoneLight, every.flatMap(z => [-wide, -w / 2, w / 2, wide].map(x => [x, B, z]))),
      ...[-tx, tx].map(x => group(box(tw, 0.12, tw, P.stoneLight, [x, B, tz]), box(tw - 0.14, 0.13, tw - 0.14, P.soil, [x, B, tz]))), crane(1.2, [1.2, 0.02, 1.0], ticks), blocks(-1.3, 1.6, 0.02), blocks(1.05, -1.5, 0.02), planks(-1.2, 0.6, 0.02), scaffold(0.9, 0.3, [0, 0.02, 1.8]));
    return finish(g, ticks);
  }
  const k = stage === 1 ? 0.6 : 1, h = H * k, lo = low * (stage === 1 ? 0.8 : 1), top = B + h, panes = stage > 2 ? glow : P.woodDark, windows = stage > 1;
  // nave, side aisles, transept and choir
  g.add(box(w, h, len, WALL, [0, B, zc]), box(wide * 2, lo, len - 0.06, WALL, [0, B, zc]), box(2.24, h, 0.56, WALL, [0, B, crossing]), cyl(w / 2, w / 2, h * 0.92, WALL, [0, B, back], { sides: 12 }));
  g.add(...[-1, 1].map(s => boxes(0.07, lo * 0.96, 0.08, P.stone, [...bays, 0.92 + 0.29, -0.82, -1.15].map(z => [s * (wide + 0.03), B, z - 0.145]))));
  if (windows) for (const s of [-1, 1]) {
    for (const z of every) g.add(archWindow(0.12, 0.32, [s * wide, B + 0.12, z], s * HALF, panes), archWindow(0.1, 0.3, [s * w / 2, B + low + 0.2, z], s * HALF, panes));
    g.add(archWindow(0.24, 0.72, [s * 1.12, B + 0.2, crossing], s * HALF, panes));
    // flying buttresses
    g.add(boxes(0.055, 0.5, 0.06, P.stone, every.map(z => [s * (wide + 0.02), B + low - 0.12, z - 0.145])), many(new THREE.BoxGeometry(0.4, 0.035, 0.045).rotateZ(-s * 0.55), P.stone, every.map(z => [s * (w / 2 + 0.16), B + low + 0.2, z - 0.145])), many(new THREE.ConeGeometry(0.045, 0.13, 4), stage > 3 ? P.gold : P.stone, every.map(z => [s * (wide + 0.02), B + low + 0.38, z - 0.145, PI / 4])));
  }
  for (const a of span(5, -1.1, 1.1)) if (windows) g.add(archWindow(0.12, 0.55, [sin(a) * w / 2 * 0.97, B + 0.25, back - cos(a) * w / 2 * 0.97], PI - a, panes));
  // towers
  const th = stage === 1 ? 0.75 : 1.72, tt = B + th;
  for (const x of [-tx, tx]) {
    g.add(box(tw, th, tw, WALL, [x, B, tz]), boxes(0.075, th * 0.94, 0.075, P.stone, [-1, 1].flatMap(a => [-1, 1].map(b => [x + a * tw / 2, B, tz + b * tw / 2]))));
    if (!windows) continue;
    g.add(...[0.62, 1.16].map(y => box(tw + 0.05, 0.035, tw + 0.05, TRIM, [x, B + y, tz])), archWindow(0.17, 0.38, [x, B, tz + tw / 2], 0, P.woodDark, P.stone), archWindow(0.12, 0.34, [x, B + 0.74, tz + tw / 2], 0, panes));
    for (const [dx, dz, turn] of [[0, 1, 0], [Math.sign(x), 0, Math.sign(x) * HALF], [0, -1, PI]]) for (const o of [-0.09, 0.09]) g.add(archWindow(0.095, 0.36, [x + dx * tw / 2 + (dz ? o : 0), B + 1.26, tz + dz * tw / 2 + (dx ? o : 0)], turn, panes));
    if (stage === 2) g.add(...[-1, 1].map(s => box(0.025, 0.5, 0.025, P.wood, [x + s * 0.12, tt, tz])), box(0.3, 0.025, 0.025, P.wood, [x, tt + 0.3, tz]));
    if (stage > 2) g.add(box(tw + 0.08, 0.05, tw + 0.08, TRIM, [x, tt, tz]), cone(tw * 0.62, 0.95, ROOF, [x, tt + 0.05, tz], { sides: 8 }), many(new THREE.ConeGeometry(0.05, 0.2, 4), stage > 3 ? P.gold : P.stone, [-1, 1].flatMap(a => [-1, 1].map(b => [x + a * tw / 2, tt + 0.05, tz + b * tw / 2, PI / 4]))));
  }
  // west front between the towers
  if (windows) {
    g.add(box(0.82, h + 0.02, 0.16, WALL, [0, B, front + 0.1]), ...[0.3, 0.235].map((x, i) => prism(arch(x, 0.5 - i * 0.05), 0.05, i ? P.woodDark : P.stone, [0, B, front + 0.2 + i * 0.012])), box(0.01, 0.4, 0.05, P.woodLight, [0, B, front + 0.216]), gable(0.44, 0.2, 0.06, P.stoneLight, [0, B + 0.52, front + 0.19]));
    g.add(cyl(0.17, 0.17, 0.05, panes, [0, B + 0.87, front + 0.17], { sides: 18, rot: [HALF, 0, 0] }), ring(0.175, 0.022, P.stone, [0, B + 0.895, front + 0.19]));
    g.add(...span(4, 0, PI * 0.75).map(a => part(new THREE.BoxGeometry(0.34, 0.014, 0.02), P.stone, [0, B + 0.895, front + 0.2], { rot: [0, 0, a] })), box(0.86, 0.04, 0.2, TRIM, [0, top + 0.02, front + 0.1]));
  }
  // roofs
  const rise = 0.42;
  if (stage === 2) {
    g.add(many(new THREE.BoxGeometry(0.56, 0.03, 0.03).rotateZ(0.85), P.wood, span(9, back, front).map(z => [-w / 4, top - 0.03, z])), many(new THREE.BoxGeometry(0.56, 0.03, 0.03).rotateZ(-0.85), P.wood, span(9, back, front).map(z => [w / 4, top - 0.03, z])), box(0.03, 0.03, len, P.wood, [0, top + rise - 0.03, zc]));
  }
  if (stage > 2) {
    g.add(gable(w + 0.1, rise, len + 0.02, ROOF, [0, top, zc]), gable(0.66, rise * 0.92, 2.32, ROOF, [0, top, crossing], { rot: [0, HALF, 0] }), box(0.03, 0.03, len, stage > 3 ? metal : EDGE, [0, top + rise - 0.01, zc]), cone(w / 2 + 0.05, rise, ROOF, [0, B + h * 0.92, back], { sides: 12 }));
    for (const s of [-1, 1]) g.add(prism([[0, 0], [s * (aisle + 0.05), 0], [s * (aisle + 0.05), 0.02], [0, 0.17]], len - 0.04, ROOF, [s * w / 2, B + low, zc]), gable(0.5, 0.34, 0.03, WALL, [s * 1.155, top, crossing], { rot: [0, HALF, 0] }));
    // the tower over the crossing
    g.add(cyl(0.27, 0.29, 0.44, WALL, [0, top + 0.12, crossing], { sides: 8 }), cyl(0.31, 0.31, 0.04, TRIM, [0, top + 0.56, crossing], { sides: 8 }), cone(0.29, 0.98, ROOF, [0, top + 0.6, crossing], { sides: 8 }));
    for (let i = 0; i < 8; i++) { const a = (i + 0.5) * PI / 4; g.add(archWindow(0.08, 0.22, [sin(a) * 0.26, top + 0.28, crossing + cos(a) * 0.26], a)); }
  }
  if (stage < DONE) {
    if (stage === 1) g.add(box(w - 0.1, 0.012, len - 0.1, INSIDE, [0, top, zc]), box(2.12, 0.013, 0.44, INSIDE, [0, top, crossing]), ...[-tx, tx].map(x => box(tw - 0.12, 0.012, tw - 0.12, INSIDE, [x, tt, tz])),
      scaffold(1.9, 0.55, [1.17, 0.02, 0.55], HALF), scaffold(1.9, 0.55, [-1.17, 0.02, 0.55], -HALF), scaffold(0.7, 0.5, [0, 0.02, 1.8]), blocks(1.05, -1.4, 0.02));
    if (stage === 2) g.add(scaffold(1.5, 1.6, [0, 0.02, 1.78]), scaffold(1.3, 0.95, [1.2, 0.02, 0.55], HALF), planks(-1.15, 0.7, 0.02));
    if (stage === 3) g.add(scaffold(0.6, 1.95, [0.66, 0.02, 1.76]), planks(-1.2, 0.5, 0.02), blocks(1.1, -1.4, 0.02));
    if (stage < 3) g.add(crane(stage === 1 ? 1.6 : 2.4, [1.25, 0.02, -1.0], ticks));
    return finish(g, ticks);
  }
  const cross = (x, y, z, s) => group(box(0.022 * s, 0.17 * s, 0.022 * s, metal, [x, y, z]), box(0.1 * s, 0.022 * s, 0.022 * s, metal, [x, y + 0.095 * s, z]));
  g.add(...[-tx, tx].map(x => cross(x, tt + 0.97, tz, 1)), cross(0, top + 1.55, crossing, 1.3), puffyHeart(0.15, 0.06, metal, [0, B + 1.24, front + 0.2]));
  g.add(...[0, 1, 2].map(i => box(0.95 - i * 0.12, 0.024 * (i + 1), 0.4 - i * 0.09, P.stoneLight, [0, 0.02, front + 0.32]))); // the steps
  for (const x of [-tx, tx]) { // bells that swing
    const bell = live([x, B + 1.62, tz + tw / 2 + 0.035], cone(0.05, 0.08, metal, [0, -0.09, 0], { sides: 8 }), ball(0.014, metal, [0, -0.095, 0], { detail: 0 })); ticks.push(t => { bell.rotation.z = sin(t * 2.2 + x) * 0.35; }); g.add(bell);
  }
  g.add(streetLamp(-0.62, 1.85, 0.26), streetLamp(0.62, 1.85, 0.26), blooms([-1.3, -1.05, -0.8, 0.8, 1.05, 1.3].map(x => [x, 1.78]).concat([-1.3, 1.3].flatMap(x => [0.3, 0.9, -1.2].map(z => [x, z]))), rng));
  return finish(g, ticks);
}

// ---------- colosseum: 4 by 4, lower towards +x +z so that one can look in ----------

function Colosseum(level, seed, stage = DONE) {
  const g = new THREE.Group(), ticks = [], rng = rngFrom(seed), N = 24, B = 0.07, R = 1.84, STOREYS = [0.46, 0.42, 0.38], every = Array.from({ length: N }, (_, i) => i * PI * 2 / N);
  const facing = a => cos(a - PI / 4), high = every.filter(a => facing(a) < 0.3), floors = stage === 0 ? 0 : stage === 1 ? 1 : 3;
  const round = (r, y, list = every) => list.map(a => [cos(a) * r, y, sin(a) * r, HALF - a]); // on the middle of a side
  const corners = (r, y, list) => list.flatMap(a => [a - PI / N, a + PI / N]).filter((a, i, all) => all.findIndex(b => Math.abs(cos(a) - cos(b)) + Math.abs(sin(a) - sin(b)) < 1e-6) === i).map(a => [cos(a) * r, y, sin(a) * r, HALF - a]);
  g.add(cyl(1.97, 1.99, 0.02, GROUND, [0, 0, 0], { sides: 32 }), cyl(R + 0.06, R + 0.09, B, P.stone, [0, 0, 0], { sides: N, rot: [0, PI / N, 0] }));
  const sand = r => cyl(r, r, 0.02, P.sand, [0, B, 0], { sides: 24 });
  if (!stage) {
    g.add(cyl(1.5, 1.5, 0.012, P.soil, [0, B, 0], { sides: N }), sand(0.7), boxes(0.16, 0.16, 0.16, TRAVERTINE, corners(R - 0.08, B, every)), boxes(0.13, 0.1, 0.13, P.stoneLight, corners(1.2, B, every.filter((_, i) => i % 2))),
      crane(1.35, [0, B, 0], ticks), blocks(0.5, 0.9, B), blocks(-1.05, -0.5, B), planks(-0.7, 0.8, B), scaffold(0.8, 0.32, [1.3, B, 0.55], HALF - 0.4));
    return finish(g, ticks);
  }
  // the ring of arches, storey over storey
  let y = B, r = R;
  STOREYS.slice(0, floors).forEach((h, i) => {
    const list = i < 2 ? every : high, a = cos(PI / N), side = 2 * r * sin(PI / N), open = side * 0.58;
    g.add(many(bay(side, h, open, h * 0.76, 0.1, i ? 0.05 : 0), TRAVERTINE, round(r * a, y, list)), boxes(side * 0.9, h * 0.9, 0.012, stage > 2 ? glow : dark(TRAVERTINE, 0.55), round(r * a - 0.12, y, list)));
    g.add(many(new THREE.CylinderGeometry(0.026, 0.03, h - 0.02, 6, 1, true), P.stoneLight, corners(r + 0.004, y, list)), boxes(side + 0.03, 0.04, 0.16, P.stoneLight, round(r * a - 0.04, y + h - 0.02, list)));
    y += h; r -= 0.03;
  });
  const rim = y, second = B + STOREYS[0] + STOREYS[1];
  // rows of seats: a stepped bowl, higher at the back
  if (stage >= 2) {
    const steps = 8, seats = (from, to, base, up, color, start = 0, length = PI * 2) => { const pts = []; for (let i = steps; i > 0; i--) { const a = from + (to - from) * i / steps, b = from + (to - from) * (i - 1) / steps, t = base + up * i / steps; pts.push(new THREE.Vector2(a, t), new THREE.Vector2(b, t)); } pts.push(new THREE.Vector2(from, B)); return part(new THREE.LatheGeometry(pts, length > 6 ? N : 15, start, length), color); };
    g.add(sand(0.86), seats(0.86, 1.71, B + 0.14, second - B - 0.2, stage > 2 ? P.stoneLight : P.woodLight));
    // the wall behind the upper seats
    g.add(boxes(2 * 1.66 * sin(PI / N) + 0.01, rim - second, 0.05, TRAVERTINE, round(1.63, second - 0.02, high)));
    g.add(boxes(0.05, 0.03, 0.13, P.stone, [0, 1, 2, 3].flatMap(q => span(7, 0.95, 1.62).map((d, i) => { const a = q * HALF; return [cos(a) * d, B + 0.14 + (second - B - 0.2) * (i + 1) / 8 + 0.05, sin(a) * d, HALF - a]; }))));
    g.add(boxes(0.16, 0.2, 0.05, P.woodDark, [0, 1, 2, 3].map(q => [cos(q * HALF) * 0.855, B + 0.01, sin(q * HALF) * 0.855, HALF - q * HALF])));
    const masts = high.filter((_, i) => i % 2 === 0);
    g.add(posts(0.012, 0.32, P.woodDark, round(1.7, rim - 0.02, high), 5));
    // canvas over the upper seats: first only a part of it
    const sail = (color, list) => list.length && g.add(many(new THREE.BoxGeometry(0.4, 0.012, 0.62), color, round(1.42, rim + 0.07, list).map(p => [...p, -0.3])));
    if (stage > 2) { const list = stage > 3 ? high : high.slice(0, 5); sail(CLOTH, list.filter((_, i) => i % 2 === 0)); sail('#fbf0da', list.filter((_, i) => i % 2)); }
    if (stage > 3) masts.forEach((a, i) => { if (i % 2 === 0) flag(g, [cos(a) * 1.72, rim, sin(a) * 1.72], 0.62, i % 4 ? P.gold : P.heart, ticks); });
  } else g.add(sand(0.86), boxes(0.14, 0.24, 0.14, P.stoneLight, corners(1.2, B, every.filter((_, i) => i % 2))));
  if (stage < DONE) {
    const at = (a, d) => [cos(a) * d, 0.02, sin(a) * d];
    if (stage === 1) g.add(...[0.3, 1.9, 3.6, 5.2].map(a => scaffold(0.7, 0.62, at(a, 1.86), HALF - a)), blocks(0.3, 0.3, B), planks(-0.4, 0.4, B), crane(1.5, [0, B, 0], ticks));
    if (stage === 2) g.add(...[2.6, 3.9, 5.1].map(a => scaffold(0.7, 1.25, at(a, 1.86), HALF - a)), crane(2.1, [0, B, 0], ticks), planks(0.4, -0.3, B));
    if (stage === 3) g.add(scaffold(0.7, 0.8, at(0.8, 1.86), HALF - 0.8), planks(0.2, 0.2, B), blocks(-0.3, 0.1, B));
    return finish(g, ticks);
  }
  // gates on the four sides, with a golden heart over each
  for (let q = 0; q < 4; q++) {
    const gate = group(box(0.5, 0.66, 0.16, WALL, [0, 0, 0]), prism(arch(0.26, 0.46), 0.17, P.woodDark, [0, 0, 0.012]), box(0.56, 0.04, 0.2, P.stoneLight, [0, 0.66, 0]), gable(0.56, 0.17, 0.16, P.stoneLight, [0, 0.7, 0]), puffyHeart(0.13, 0.06, metal, [0, 0.56, 0.09]), box(0.42, 0.03, 0.1, P.stoneLight, [0, -B + 0.02, 0.1]));
    gate.position.set(cos(q * HALF) * 1.8, B, sin(q * HALF) * 1.8); gate.rotation.y = HALF - q * HALF; g.add(gate);
  }
  // spectators, and a statue in the middle of the arena
  const seat = () => { const a = rng() * PI * 2, i = 1 + Math.floor(rng() * 7); return [cos(a) * (0.86 + 0.85 * (i - 0.45) / 8), B + 0.14 + (second - B - 0.2) * i / 8, sin(a) * (0.86 + 0.85 * (i - 0.45) / 8)]; };
  for (const c of [P.heart, '#5b8fd6', '#ffd166', '#fff3e0', '#c79bff']) g.add(many(new THREE.OctahedronGeometry(0.03).scale(0.8, 1.3, 0.8), c, Array.from({ length: 26 }, seat)));
  g.add(cyl(0.17, 0.2, 0.06, P.stone, [0, B + 0.02, 0], { sides: 8 }), taper(0.11, 0.5, 0.11, 0.07, 0.07, P.stoneLight, [0, B + 0.08, 0]), puffyHeart(0.2, 0.09, metal, [0, B + 0.7, 0], { rot: [0, PI / 4, 0] }), ring(0.6, 0.012, CLOTH, [0, B + 0.022, 0], { rot: [HALF, 0, 0] }));
  g.add(blooms([0.5, 1.07, 2.07, 2.64, 3.64, 4.21, 5.21, 5.78].flatMap(a => [a - 0.05, a + 0.05].map(b => [cos(b) * 1.935, sin(b) * 1.935])), rng));
  return finish(g, ticks);
}

export const models = { Gallery, Cathedral, Colosseum };
export { many, boxes, posts, scaffold, crane, blocks }; // for the mega structures of other files
