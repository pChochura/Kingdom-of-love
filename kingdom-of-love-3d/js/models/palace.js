// The Storm Palace on Stormwatch in the stages of its building, and the Storm Queen herself. Her old castle beside it is grey and rough; this is what she builds as a friend: pale stone, blue domes and gold.
import * as THREE from 'three';
import { PALETTE as P, glow, metal, water, rngFrom, part, box, cyl, cone, ball, prism } from '../kit.js';
import { group, at, live, dark, flag, finish } from './buildings.js';
import { taper, dome, arch, archWindow, ring, puffyHeart, streetLamp } from './landmarks.js';
import { many, boxes, posts, scaffold, crane, blocks } from './mega.js';

const { PI, sin, cos } = Math, HALF = PI / 2, TAU = PI * 2, DONE = 4;
const PEARL = '#ece6ea', SHADE = '#cdc5d3', PLINTH = '#a9a4b5', BLUE = '#3f6c9e', SKY = '#6796bf', PAVING = '#d8cbbb', INSIDE = '#8d8594', GROUND = '#c9b79a', VIOLET = '#8262b4', SEA = '#58bccb';
/** The glass in her great lamp: a storm that has gone to sleep. */
const storm = new THREE.MeshStandardMaterial({ color: '#8fd0ee', roughness: 0.15, metalness: 0.05, emissive: '#3f8fd8', emissiveIntensity: 0.75 });
const round = (n, f, from = 0, to = TAU) => Array.from({ length: n }, (_, i) => f(from + (to - from) * (to - from === TAU ? i / n : i / (n - 1)), i));
/** A flash of lightning, flat, facing +z. */
const flash = (s, d, color, pos) => prism([[-0.1, 0.5], [0.24, 0.5], [0.08, 0.12], [0.27, 0.12], [-0.16, -0.5], [-0.01, -0.06], [-0.22, -0.06]].map(p => p.map(k => k * s)), d, color, pos);
/** Several arched windows of one size as three parts. spots: [x, y, z, turn], y is the sill. */
function windows(w, h, spots, fill, frame = SHADE) {
  const outline = (a, b) => new THREE.Shape(arch(a, b, 4).map(p => new THREE.Vector2(...p))), rim = new THREE.ExtrudeGeometry(outline(w + 0.04, h + 0.022), { depth: 0.016, bevelEnabled: false }).translate(0, 0, -0.004);
  return group(many(rim, frame, spots), many(new THREE.ShapeGeometry(outline(w, h)).translate(0, 0, 0.018), fill, spots), many(new THREE.BoxGeometry(w + 0.06, 0.016, 0.05), frame, spots.map(([x, y, z, turn]) => [x, y - 0.012, z, turn])));
}
/** A dome that swells out over its wall and ends in a point. */
const onion = (r, h, color, pos, sides = 12) => part(new THREE.LatheGeometry([[r * 0.9, 0], [r * 1.12, h * 0.16], [r * 1.06, h * 0.32], [r * 0.7, h * 0.52], [r * 0.3, h * 0.7], [r * 0.1, h * 0.86], [0.001, h]].map(p => new THREE.Vector2(...p)), sides), color, pos);

/** Five tiles by five, its gate to +z: a round hall under a great dome, two wings, two high towers, and arcades that hold a court with a pool and gardens. */
function StormPalace(level, seed, stage = DONE) {
  const root = group(), ticks = [], rng = rngFrom(seed), done = stage === DONE, Y = 0.2, Z = -0.72;
  const wingX = 1.13, pavX = 1.86, towers = [[-1.02, -1.72], [1.02, -1.72]], pane = stage > 2 ? glow : dark(BLUE, 0.4), gold = done ? metal : SHADE;
  const R = 0.74, court = 0.86; // the round hall, and the middle of the court along z
  // the ground, and the terrace that everything stands on
  root.add(box(4.9, 0.025, 4.9, stage > 2 ? PAVING : GROUND), box(4.62, 0.07, 2.62, PLINTH, [0, 0.02, -1.06]), box(4.5, Y - 0.04, 2.5, stage ? SHADE : PLINTH, [0, 0.02, -1.06]));
  if (!stage) {
    const Y0 = Y - 0.02;
    root.add(cyl(R + 0.1, R + 0.1, 0.02, P.soil, [0, Y0, Z], { sides: 24 }), boxes(0.15, 0.13, 0.12, PEARL, round(18, a => [sin(a) * R, Y0, Z + cos(a) * R, a])));
    for (const s of [-1, 1]) root.add(box(1.0, 0.012, 0.72, P.soil, [s * (wingX + 0.1), Y0, Z]), boxes(0.14, 0.11, 0.12, PEARL, [0.8, 1.1, 1.4].flatMap(x => [-0.36, 0.36].map(z => [s * x, Y0, Z + z]))), box(0.66, 0.1, 0.66, PEARL, [s * pavX, Y0, Z]), box(0.5, 0.115, 0.5, P.soil, [s * pavX, Y0, Z]));
    root.add(...towers.map(([x, z]) => group(cyl(0.3, 0.32, 0.12, PEARL, [x, Y0, z], { sides: 12 }), cyl(0.2, 0.2, 0.13, P.soil, [x, Y0, z], { sides: 12 }))));
    // where the pool will be, and strings that mark the court
    root.add(cyl(0.62, 0.62, 0.012, P.soil, [0, 0.02, court + 0.22], { sides: 20 }), posts(0.014, 0.2, P.woodDark, [[-1.9, 0.02, 0.6], [1.9, 0.02, 0.6], [-1.9, 0.02, 2.15], [1.9, 0.02, 2.15]], 4), boxes(3.8, 0.01, 0.01, P.cream, [[0, 0.19, 0.6], [0, 0.19, 2.15]]), boxes(0.01, 0.01, 1.55, P.cream, [[-1.9, 0.18, 1.375], [1.9, 0.18, 1.375]]));
    root.add(crane(1.5, [0, Y0, Z], ticks), crane(1.05, [-1.6, 0.02, 1.5], ticks), blocks(1.1, 1.0, 0.02), blocks(1.45, 1.45, 0.02), blocks(-0.9, 1.3, 0.02), blocks(-2.05, -1.8, Y0), boxes(0.5, 0.03, 0.07, P.woodLight, [[1.3, 0.02, 0.72], [1.3, 0.02, 0.81], [1.32, 0.05, 0.765, 0.06]]), scaffold(0.9, 0.32, [0.95, 0.02, 0.36]));
    return finish(root, ticks);
  }

  // ---- the round hall
  const part1 = stage === 1, hall = part1 ? 0.72 : 1.28, sideH = part1 ? 0.5 : 0.84, pavH = part1 ? 0.6 : 1.1, towerH = part1 ? 0.9 : 2.2, top = Y + hall;
  root.add(cyl(R + 0.05, R + 0.09, 0.08, PLINTH, [0, Y, Z], { sides: 24 }), cyl(R, R, hall, PEARL, [0, Y, Z], { sides: 24 }));
  const front = round(5, a => a, -0.86, 0.86).filter(a => Math.abs(a) > 0.1), back = round(5, a => a, PI - 0.8, PI + 0.8), wall = (a, y, r = R) => [sin(a) * r * 0.985, y, Z + cos(a) * r * 0.985, a];
  root.add(windows(0.15, 0.38, [...front, ...back].map(a => wall(a, Y + 0.18)), pane));
  // ---- wings with two rows of windows, and a pavilion at each end
  for (const s of [-1, 1]) {
    const x = s * wingX, xs = [0.86, 1.09, 1.32].map(k => s * k);
    root.add(box(1.1, 0.07, 0.8, PLINTH, [x, Y, Z]), box(1.06, sideH, 0.72, PEARL, [x, Y, Z]));
    root.add(windows(0.12, 0.27, xs.flatMap(k => [[k, Y + 0.12, Z + 0.36, 0], [k, Y + 0.12, Z - 0.36, PI]]), pane));
    root.add(box(0.7, 0.07, 0.7, PLINTH, [s * pavX, Y, Z]), box(0.62, pavH, 0.62, PEARL, [s * pavX, Y, Z]), boxes(0.08, pavH * 0.98, 0.08, SHADE, [-1, 1].flatMap(a => [-1, 1].map(b => [s * pavX + a * 0.29, Y, Z + b * 0.29]))));
    root.add(windows(0.18, 0.36, [[s * pavX, Y + 0.12, Z + 0.31, 0], [s * (pavX + 0.31), Y + 0.12, Z, s * HALF], [s * pavX, Y + 0.12, Z - 0.31, PI]], pane));
    if (part1) root.add(box(0.98, 0.012, 0.6, INSIDE, [x, Y + sideH, Z]), box(0.48, 0.012, 0.48, INSIDE, [s * pavX, Y + pavH, Z]));
    else root.add(boxes(1.1, 0.03, 0.77, SHADE, [[x, Y + 0.44, Z]]), windows(0.1, 0.2, xs.flatMap(k => [[k, Y + 0.53, Z + 0.36, 0], [k, Y + 0.53, Z - 0.36, PI]]), pane), box(1.12, 0.05, 0.82, SHADE, [x, Y + sideH, Z]),
      windows(0.13, 0.26, [[s * pavX, Y + 0.66, Z + 0.31, 0], [s * (pavX + 0.31), Y + 0.66, Z, s * HALF], [s * pavX, Y + 0.66, Z - 0.31, PI]], pane), box(0.68, 0.03, 0.68, SHADE, [s * pavX, Y + 0.54, Z]), box(0.74, 0.06, 0.74, SHADE, [s * pavX, Y + pavH, Z]));
  }
  // ---- the high towers behind
  for (const [i, [x, z]] of towers.entries()) {
    const h = towerH + (part1 ? i * 0.12 : 0);
    root.add(cyl(0.27, 0.32, 0.14, PLINTH, [x, Y, z], { sides: 12 }), cyl(0.2, 0.25, h, PEARL, [x, Y, z], { sides: 12 }));
    if (part1) { root.add(cyl(0.15, 0.15, 0.012, INSIDE, [x, Y + h, z], { sides: 12 })); continue; }
    root.add(...[0.95, 1.5].map(y => cyl(0.245, 0.245, 0.035, SHADE, [x, Y + y, z], { sides: 12 })), windows(0.08, 0.2, [0.62, 1.12, 1.62].flatMap(y => [0, PI, x < 0 ? -HALF : HALF].map(a => [x + sin(a) * (0.243 - y * 0.02), Y + y, z + cos(a) * (0.243 - y * 0.02), a])), pane));
    // a balcony under the lantern room
    root.add(cyl(0.3, 0.2, 0.09, SHADE, [x, Y + h - 0.06, z], { sides: 12 }), cyl(0.17, 0.17, 0.3, stage > 2 ? glow : INSIDE, [x, Y + h, z], { sides: 10 }), posts(0.017, 0.31, PEARL, round(8, a => [x + sin(a) * 0.19, Y + h + 0.02, z + cos(a) * 0.19]), 5), cyl(0.24, 0.24, 0.04, SHADE, [x, Y + h + 0.32, z], { sides: 12 }));
    root.add(boxes(0.1, 0.05, 0.02, PEARL, round(10, a => [x + sin(a) * 0.29, Y + h + 0.03, z + cos(a) * 0.29, a])));
  }
  if (part1) {
    root.add(cyl(R - 0.12, R - 0.12, 0.012, INSIDE, [0, top, Z], { sides: 24 }), scaffold(1.2, 0.7, [0, Y, Z + R + 0.1]), scaffold(0.9, 0.5, [-wingX - 0.1, Y, Z + 0.47]), scaffold(0.9, 0.5, [wingX + 0.1, Y, Z + 0.47]), scaffold(0.6, 0.9, [towers[1][0], Y, towers[1][1] - 0.36], PI), crane(2.1, [0.42, Y, -1.78], ticks), crane(1.3, [-1.85, 0.02, 0.75], ticks));
    // the court: the ring of the pool, and the first pillars of the arcades
    root.add(cyl(0.66, 0.66, 0.05, PLINTH, [0, 0.02, court + 0.22], { sides: 24 }), cyl(0.56, 0.56, 0.056, P.soil, [0, 0.02, court + 0.22], { sides: 24 }), boxes(0.11, 0.14, 0.11, PEARL, [-1, 1].flatMap(s => [0.4, 0.75, 1.1, 1.45].map(z => [s * 2.02, 0.02, z]))), blocks(1.2, 1.3, 0.02), blocks(-1.1, 1.75, 0.02), blocks(0.95, 1.85, 0.02));
    return finish(root, ticks);
  }

  // ---- upper windows of the hall, its cornice, and the drum that carries the dome
  const drum = top + 0.08, dr = 0.55, ds = drum + 0.36;
  root.add(windows(0.13, 0.28, [-0.86, -0.43, 0, 0.43, 0.86, ...back].map(a => wall(a, Y + 0.84)), pane), cyl(R + 0.015, R + 0.015, 0.035, SHADE, [0, Y + 0.72, Z], { sides: 24 }), cyl(R + 0.09, R + 0.02, 0.08, SHADE, [0, top, Z], { sides: 24 }));
  root.add(cyl(dr, dr + 0.03, 0.36, PEARL, [0, drum, Z], { sides: 20 }), windows(0.1, 0.22, round(12, a => [sin(a) * (dr + 0.022), drum + 0.06, Z + cos(a) * (dr + 0.022), a]), pane), posts(0.022, 0.34, SHADE, round(12, a => [sin(a + PI / 12) * (dr + 0.035), drum, Z + cos(a + PI / 12) * (dr + 0.035)]), 6), cyl(dr + 0.09, dr + 0.06, 0.05, SHADE, [0, ds, Z], { sides: 24 }));
  // the porch: four pillars, a gable with a flash of lightning, and stairs into the court
  const pz = Z + R + 0.13;
  root.add(box(0.94, 0.62, 0.3, PEARL, [0, Y, pz - 0.2]), prism(arch(0.3, 0.48), 0.05, SHADE, [0, Y, pz - 0.045]), prism(arch(0.23, 0.44), 0.06, stage > 2 ? VIOLET : P.woodDark, [0, Y, pz - 0.035]), posts(0.034, 0.6, PEARL, [-0.42, -0.24, 0.24, 0.42].map(x => [x, Y, pz + 0.1]), 9), box(1.02, 0.07, 0.42, SHADE, [0, Y + 0.6, pz - 0.05]));
  root.add(...[0, 1, 2, 3].map(i => box(1.1 - i * 0.05, 0.045 * (i + 1), 0.34 - i * 0.07, i % 2 ? PEARL : SHADE, [0, 0.02, 0.36 - i * 0.035])));

  // ---- roofs: first bare ribs of wood, then blue
  const DR = dr + 0.04, dh = 0.66, dy = ds + 0.05, cap = dy + dh;
  if (stage === 2) {
    const rib = new THREE.TorusGeometry(DR, 0.016, 4, 14, PI).scale(1, dh / DR, 1);
    root.add(many(rib, P.wood, round(6, (a, i) => [0, dy, Z, i * PI / 6])), ring(DR * 0.8, 0.014, P.woodLight, [0, dy + dh * 0.58, Z], { rot: [HALF, 0, 0] }), cyl(0.12, 0.12, 0.03, P.woodDark, [0, cap - 0.02, Z], { sides: 8 }));
    for (const s of [-1, 1]) root.add(many(new THREE.BoxGeometry(0.025, 0.025, 0.5).rotateX(0.72), P.wood, [0.75, 0.95, 1.15, 1.35, 1.55].map(x => [s * x, Y + sideH + 0.05, Z + 0.19])), many(new THREE.BoxGeometry(0.025, 0.025, 0.5).rotateX(-0.72), P.wood, [0.75, 0.95, 1.15, 1.35, 1.55].map(x => [s * x, Y + sideH + 0.05, Z - 0.19])), box(0.95, 0.025, 0.03, P.woodDark, [s * wingX, Y + sideH + 0.36, Z]),
      many(new THREE.TorusGeometry(0.29, 0.013, 4, 10, PI), P.wood, [0, 1, 2].map(i => [s * pavX, Y + pavH + 0.06, Z, i * PI / 3])), many(new THREE.CylinderGeometry(0.01, 0.014, 0.55, 4), P.wood, [[-0.1, 0], [0.1, 0], [0, 0.1], [0, -0.1]].map(([a, b]) => [towers[s < 0 ? 0 : 1][0] + a, Y + towerH + 0.34, towers[0][1] + b])));
  } else {
    root.add(part(new THREE.SphereGeometry(DR, 24, 7, 0, TAU, 0, HALF), BLUE, [0, dy, Z], { scale: [1, dh / DR, 1] }), many(new THREE.TorusGeometry(DR + 0.004, 0.013, 3, 14, PI).scale(1, dh / DR, 1), gold, round(6, (a, i) => [0, dy, Z, i * PI / 6 + PI / 12])), ring(DR + 0.02, 0.02, gold, [0, dy + 0.01, Z], { rot: [HALF, 0, 0] }));
    for (const s of [-1, 1]) {
      root.add(at([s * wingX, Y + sideH + 0.05, Z], 0, taper(1.12, 0.32, 0.8, 1.12, 0.1, BLUE, [0, 0, 0]), box(1.1, 0.03, 0.05, gold, [0, 0.315, 0])));
      root.add(boxes(0.13, 0.13, 0.16, PEARL, [0.95, 1.27].map(x => [s * x, Y + sideH + 0.05, Z + 0.3])), many(new THREE.ConeGeometry(0.11, 0.1, 4), SKY, [0.95, 1.27].map(x => [s * x, Y + sideH + 0.18, Z + 0.3, PI / 4])), boxes(0.055, 0.075, 0.012, pane, [0.95, 1.27].map(x => [s * x, Y + sideH + 0.08, Z + 0.382])));
      root.add(onion(0.29, 0.62, BLUE, [s * pavX, Y + pavH + 0.06, Z]), cyl(0.31, 0.31, 0.03, gold, [s * pavX, Y + pavH + 0.05, Z], { sides: 12 }));
    }
    for (const [x, z] of towers) root.add(cone(0.27, 0.36, SKY, [x, Y + towerH + 0.35, z], { sides: 12 }), cone(0.19, 0.72, BLUE, [x, Y + towerH + 0.47, z], { sides: 12 }));
    root.add(prism([[-0.53, 0], [0.53, 0], [0, 0.26]], 0.4, SHADE, [0, Y + 0.67, pz - 0.05]), prism([[-0.57, 0.01], [0, 0.29], [0.57, 0.01], [0.57, 0.05], [0, 0.335], [-0.57, 0.05]], 0.44, BLUE, [0, Y + 0.67, pz - 0.05]));
  }

  // ---- arcades around the court, down to the gate
  const pillars = [0.36, 0.66, 0.96, 1.26, 1.56, 1.86], arcade = stage > 2 ? pillars : pillars.slice(0, 3), long = arcade.at(-1) - 0.24 + 0.12, mid = (0.24 + arcade.at(-1) + 0.12) / 2;
  for (const s of [-1, 1]) {
    root.add(box(0.42, 0.05, long + 0.06, PLINTH, [s * 2.06, 0.02, mid]), posts(0.032, 0.42, PEARL, arcade.flatMap(z => [[s * 1.92, 0.07, z], [s * 2.2, 0.07, z]]), 6), box(0.42, 0.055, long, SHADE, [s * 2.06, 0.49, mid]));
    if (stage > 2) root.add(at([s * 2.06, 0.545, mid], HALF, taper(long + 0.05, 0.13, 0.46, long, 0.05, BLUE, [0, 0, 0])), box(0.44, 0.62, 0.44, PEARL, [s * 2.06, 0.02, 2.14]), box(0.5, 0.045, 0.5, SHADE, [s * 2.06, 0.64, 2.14]), onion(0.2, 0.42, BLUE, [s * 2.06, 0.685, 2.14], 10), windows(0.14, 0.32, [[s * 2.06, 0.14, 2.36, 0], [s * 2.28, 0.14, 2.14, s * HALF], [s * 1.84, 0.14, 2.14, -s * HALF]], pane));
  }
  // ---- the pool
  const px = [0, 0.02, court + 0.22];
  root.add(cyl(0.68, 0.7, 0.05, PLINTH, px, { sides: 28 }), cyl(0.62, 0.62, 0.075, PEARL, px, { sides: 28 }), cyl(0.54, 0.54, 0.08, stage > 2 ? '#2c7f8c' : P.soil, px, { sides: 28 }));
  if (stage < DONE) {
    if (stage === 2) root.add(scaffold(1.1, 1.24, [-0.62, Y, Z + 0.86]), scaffold(1.1, 0.85, [1.2, Y, Z + 0.47]), crane(2.7, [0.45, Y, -1.8], ticks), crane(1.4, [1.45, 0.02, 1.9], ticks), blocks(-1.2, 1.5, 0.02), blocks(-1.4, 1.9, 0.02), boxes(0.5, 0.03, 0.07, P.woodLight, [[1.2, 0.02, 0.95], [1.2, 0.02, 1.04], [1.22, 0.05, 0.99, 0.06]]));
    else root.add(scaffold(0.7, 2.2, [towers[1][0], Y, towers[1][1] - 0.34], PI), scaffold(0.8, 0.7, [-1.1, 0.02, 0.4]), scaffold(0.5, 0.5, [0, 0.1, court + 0.02]), boxes(0.6, 0.02, 0.36, P.soil, [[-1.3, 0.02, 1.25], [1.3, 0.02, 1.25]]), blocks(1.1, 1.75, 0.02), boxes(0.26, 0.16, 0.18, P.wood, [[-1.2, 0.02, 1.8], [-0.9, 0.02, 1.95, 0.4]]), many(new THREE.IcosahedronGeometry(0.06, 0), P.leaf, [[-1.26, 0.18, 1.8], [-1.14, 0.18, 1.8], [-0.9, 0.18, 1.95]]));
    return finish(root, ticks);
  }

  // ---- finished: the great lamp on the dome, where a small storm sleeps
  root.add(cyl(0.17, 0.2, 0.09, PEARL, [0, cap - 0.03, Z], { sides: 12 }), cyl(0.19, 0.19, 0.025, metal, [0, cap + 0.06, Z], { sides: 12 }), ball(0.15, storm, [0, cap + 0.24, Z], { detail: 1, smooth: true }), many(new THREE.TorusGeometry(0.18, 0.011, 3, 12, PI), metal, [0, 1, 2].map(i => [0, cap + 0.24, Z, i * PI / 3])), posts(0.013, 0.18, metal, round(6, a => [sin(a) * 0.18, cap + 0.07, Z + cos(a) * 0.18]), 5));
  const crown = live([0, cap + 0.52, Z], flash(0.34, 0.05, metal, [0, 0.06, 0])), clouds = live([0, cap + 0.24, Z], many(new THREE.IcosahedronGeometry(0.055, 0), '#f7f5fb', round(9, (a, i) => { const k = i % 3 - 1; return [sin(a) * 0.29 + k * 0.012, k * 0.018 - 0.05, cos(a) * 0.29]; })));
  root.add(crown, clouds); ticks.push(t => { crown.rotation.y = t * 0.45; clouds.rotation.y = -t * 0.22; });
  // pearls on every point
  root.add(many(new THREE.IcosahedronGeometry(0.045, 1), '#fffaf3', [...[-1, 1].flatMap(s => [[s * pavX, Y + pavH + 0.66, Z], [s * 2.06, 1.09, 2.14]]), ...towers.map(([x, z]) => [x, Y + towerH + 1.17, z])]), ...towers.map(([x, z]) => ring(0.235, 0.012, metal, [x, Y + towerH + 0.36, z], { rot: [HALF, 0, 0] })));
  root.add(many(new THREE.OctahedronGeometry(0.032), metal, round(24, a => [sin(a) * (R + 0.08), top + 0.08, Z + cos(a) * (R + 0.08)])));
  root.add(flash(0.2, 0.03, metal, [0, Y + 0.78, pz + 0.155]), puffyHeart(0.11, 0.05, metal, [0, Y + 0.56, pz + 0.005]));
  // long cloths on the pavilions, flags on the towers
  for (const s of [-1, 1]) root.add(at([s * (pavX - 0.21), Y + 1.02, Z + 0.325], 0, box(0.12, 0.016, 0.02, metal), prism([[-0.045, 0], [-0.045, -0.4], [0, -0.35], [0.045, -0.4], [0.045, 0]], 0.012, s < 0 ? P.heart : VIOLET)), at([s * (pavX + 0.21), Y + 1.02, Z + 0.325], 0, box(0.12, 0.016, 0.02, metal), prism([[-0.045, 0], [-0.045, -0.4], [0, -0.35], [0.045, -0.4], [0.045, 0]], 0.012, s < 0 ? P.heart : VIOLET)));
  flag(root, [-0.62, top + 0.06, Z + 0.42], 0.42, P.heart, ticks); flag(root, [0.62, top + 0.06, Z + 0.42], 0.42, VIOLET, ticks);

  // ---- the court: water that turns like a storm, and gardens on both sides
  root.add(cyl(0.53, 0.53, 0.012, water, [0, 0.092, px[2]], { sides: 28 }), cyl(0.07, 0.1, 0.2, PEARL, [0, 0.08, px[2]], { sides: 9 }), cyl(0.17, 0.06, 0.06, PEARL, [0, 0.27, px[2]], { sides: 12 }), cyl(0.15, 0.15, 0.008, SEA, [0, 0.326, px[2]], { sides: 12 }), ball(0.055, storm, [0, 0.37, px[2]], { detail: 1, smooth: true }));
  const swirl = live([0, 0.108, px[2]], many(new THREE.OctahedronGeometry(0.02).scale(1.5, 0.5, 0.7), '#e4f6fb', Array.from({ length: 30 }, (_, i) => { const a = (i % 3) * TAU / 3 + Math.floor(i / 3) * 0.27, d = 0.15 + Math.floor(i / 3) * 0.037; return [sin(a) * d, 0, cos(a) * d, a]; }))); ticks.push(t => { swirl.rotation.y = t * 0.35; }); root.add(swirl);
  const spray = live([0, 0.3, px[2]], many(new THREE.OctahedronGeometry(0.014), '#cdeef6', Array.from({ length: 24 }, (_, i) => { const a = Math.floor(i / 3) * TAU / 8, u = (i % 3 + 0.6) / 3; return [sin(a) * (0.13 + u * 0.2), 0.06 - u * u * 0.22, cos(a) * (0.13 + u * 0.2)]; }))); ticks.push(t => { spray.rotation.y = -t * 0.3; spray.scale.y = 1 + 0.1 * sin(t * 2.7); }); root.add(spray);
  for (const s of [-1, 1]) {
    const x = s * 1.32, bed = [[x, 0.62], [x, 1.5]];
    for (const [bx, bz] of bed) {
      root.add(box(0.86, 0.045, 0.62, P.leafDark, [bx, 0.02, bz]), box(0.74, 0.05, 0.5, P.soil, [bx, 0.02, bz]), ball(0.1, P.leaf, [bx, 0.13, bz], { scale: [1, 1.1, 1] }), cone(0.065, 0.2, P.leafDark, [bx, 0.2, bz], { sides: 8 }));
      const spots = Array.from({ length: 15 }, (_, i) => [bx + (i % 5 - 2) * 0.145 + (rng() - 0.5) * 0.03, bz + (Math.floor(i / 5) - 1) * 0.165 + (rng() - 0.5) * 0.03]).filter(([a, b]) => Math.hypot(a - bx, b - bz) > 0.1);
      root.add(many(new THREE.OctahedronGeometry(0.042), P.leaf, spots.map(([a, b]) => [a, 0.055, b])), ...[P.heart, '#fff3e0', '#c79bff', '#ffd166'].map((c, k) => many(new THREE.OctahedronGeometry(0.026), c, spots.filter((_, i) => i % 4 === k).map(([a, b]) => [a, 0.105, b]))));
    }
    root.add(streetLamp(s * 0.72, 0.62, 0.3), streetLamp(s * 0.72, 1.62, 0.3), streetLamp(s * 0.5, 2.2, 0.36), at([s * 0.86, 0.02, 1.07], -s * HALF, box(0.26, 0.05, 0.09, PEARL), box(0.3, 0.02, 0.12, SHADE, [0, 0.05, 0])));
    // sea horses would need too many triangles: two waves of stone guard the gate
    root.add(at([s * 0.82, 0.02, 2.2], 0, box(0.22, 0.12, 0.2, SHADE), part(new THREE.TorusGeometry(0.075, 0.03, 6, 12, PI * 1.45), PEARL, [0, 0.2, 0], { rot: [0, s > 0 ? PI : 0, 0.3] })));
  }
  root.add(box(1.0, 0.012, 0.4, VIOLET, [0, 0.022, 2.24]), box(0.86, 0.016, 0.4, P.cream, [0, 0.022, 2.24]));
  return finish(root, ticks);
}

// ---------- the Storm Queen ----------

/** She stands on y 0 and looks to +z: a dark blue gown like the sea at night, white hair, a crown, and a cloak that the wind never leaves alone. cloak: gets the part that moves. */
function queen(ticks) {
  const skirt = part(new THREE.LatheGeometry([[0.001, 0], [0.078, 0], [0.072, 0.02], [0.044, 0.085], [0.022, 0.125], [0.03, 0.155], [0.026, 0.172], [0.01, 0.182], [0.01, 0.195]].map(p => new THREE.Vector2(...p)), 12), '#33508c', [0, 0, 0]);
  const cloak = live([0, 0.172, -0.018], many(new THREE.ConeGeometry(0.062, 0.165, 7, 1, true, HALF, PI), VIOLET, [[0, -0.165, 0]]));
  ticks.push(t => { cloak.rotation.x = 0.2 + sin(t * 1.7) * 0.09; cloak.rotation.z = sin(t * 1.1) * 0.07; });
  return group(skirt, ring(0.076, 0.006, P.gold, [0, 0.008, 0], { rot: [HALF, 0, 0] }), ring(0.025, 0.006, P.gold, [0, 0.127, 0], { rot: [HALF, 0, 0] }), cloak,
    ...[-1, 1].map(s => part(new THREE.CylinderGeometry(0.007, 0.009, 0.085, 5), '#33508c', [s * 0.042, 0.135, 0.012], { rot: [-0.35, 0, s * 0.55] })), ...[-1, 1].map(s => ball(0.009, '#f0c9a4', [s * 0.063, 0.1, 0.026], { detail: 0 })),
    ball(0.029, '#f0c9a4', [0, 0.214, 0.002], { detail: 1, smooth: true }), ball(0.032, '#eef0f8', [0, 0.221, -0.009], { detail: 1 }), part(new THREE.ConeGeometry(0.026, 0.1, 6), '#eef0f8', [0, 0.178, -0.026], { rot: [PI, 0, 0] }),
    cyl(0.026, 0.022, 0.012, metal, [0, 0.236, -0.002], { sides: 8 }), many(new THREE.ConeGeometry(0.007, 0.024, 4), metal, round(6, a => [sin(a) * 0.022, 0.246, cos(a) * 0.022 - 0.002])));
}
// How she moves where she is, seen from the middle of the building: along x, up, along z, and which way she looks. s: how large she is there, a little larger than her people.
const WAYS = {
  StormPalace: { s: 1.15, go: t => { const u = t * 0.16 % 2, back = u > 1, k = back ? 2 - u : u, turn = Math.min(1, (u % 1) * 8); return [-1.45 + 0.75 * k, 0.18, 0.05, (back ? -HALF : HALF) * turn]; } }, // on the terrace, above her gardens
  Colosseum: { s: 1.1, go: t => [sin(t * 0.22) * 0.5, 0.092, cos(t * 0.22) * 0.5, t * 0.22 + HALF] }, // once around the arena, and again
  IcePalace: { s: 1.05, go: t => [sin(t * 0.3) * 0.13, 0.066, 0.92 + cos(t * 0.3) * 0.07, t * 0.7] }, // on the ice, between the couples
  stage: { s: 1, go: t => [sin(t * 0.8) * 0.09, 0.12, -0.27, sin(t * 0.8) * 0.5] }, // where a large plaza has its stage
  Plaza: { s: 1, go: t => [sin(t * 0.8) * 0.09, 0.03, 0.39, sin(t * 0.8) * 0.5] },
};
/** Her figure for the place where she is, in the same measures as the building there. f: see queenAt() in mega.js. */
export function queenModel(f) {
  const { s, go } = WAYS[wayOf(f)], root = group(), ticks = [], her = live([0, 0, 0], queen(ticks));
  her.scale.setScalar(s); root.add(her);
  ticks.push(t => { const [x, y, z, turn] = go(t); her.position.set(x, y + Math.abs(sin(t * 3)) * 0.006, z); her.rotation.y = turn; });
  return finish(root, ticks);
}
/** Which of her ways fits a figure: also the name of the look. */
export const wayOf = f => f.type === 'Plaza' && f.level > 2 ? 'stage' : f.type;

export const models = { StormPalace };
