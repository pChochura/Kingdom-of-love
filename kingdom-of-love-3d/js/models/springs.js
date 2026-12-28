// What stands on an island with hot springs: the spring itself, bathhouses and tea gardens, and the botanical garden in the four stages of its building.
import * as THREE from 'three';
import { PALETTE as P, glow, metal, water, rngFrom, part, box, cyl, cone, ball, prism, gable } from '../kit.js';
import { mix, dark, group, at, live, cabin, pane, door, chimney, bush, flower, lantern, beam, flag, finish } from './buildings.js';
import { dome, archWindow, ring, puffyHeart, streetLamp } from './landmarks.js';
import { limb, lump } from './nature.js';
import { many, boxes, posts, scaffold, crane, blocks } from './mega.js';

const { PI, sin, cos } = Math, HALF = PI / 2, TAU = PI * 2, DONE = 4;
const BASIN = '#efe3cc', BASIN_DARK = '#d8c4a0', DEEP = '#2fa9b4', TEA = '#4f9468', TEA_LIGHT = '#6bab7c', TILES = '#efe6d8', BRASS = '#d9a441', FRAME = '#fbf4e6', PALM = '#4a9468';
/** Panes one can look through. It is dressed like every other special material and drawn on a page of its own. */
const glass = new THREE.MeshStandardMaterial({ color: '#d4f1ee', roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false });
glass.userData.clear = true; // it throws no shadow

/** A spot warm water steams from, all year. */
const steam = pos => { const o = new THREE.Object3D(); o.position.set(...pos); o.userData.vent = 'steam'; return o; };
/** A round pool: rim, warm water, and the light ground under it. */
const pool = (pos, r, { high = 0.05, rim = BASIN, sides = 14, wide = 0.035 } = {}) => at(pos, 0, cyl(r + wide, r + wide * 1.5, high, rim, [0, 0, 0], { sides }), cyl(r, r, 0.012, DEEP, [0, high - 0.004, 0], { sides }), cyl(r - 0.004, r - 0.004, 0.01, water, [0, high + 0.008, 0], { sides }));
/** Bubbles that rise and burst. */
function bubbles(root, spots, ticks, seed) {
  spots.forEach(([x, y, z, r], i) => { const b = live([x, y, z], ball(r, '#e9fbf8', [0, 0, 0], { detail: 0 })); root.add(b); ticks.push(t => { const u = (t * 0.55 + i * 0.37 + seed * 0.21) % 1; b.scale.setScalar(Math.max(0.01, sin(u * PI))); b.position.y = y + u * 0.012; }); });
}
const pebbles = (r, n, from, to, colors = [P.stoneLight, BASIN, P.stone]) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU + r() * 0.4, d = from + r() * (to - from), s = 0.028 + r() * 0.03; return ball(s, colors[i % colors.length], [cos(a) * d, s * 0.25, sin(a) * d], { detail: 0, scale: [1, 0.7, 1], rot: [0, r() * 3, 0] }); });
/** Broad leaves around a stalk. */
const fern = (pos, s, color = PALM, n = 6) => at(pos, 0, ...Array.from({ length: n }, (_, i) => part(new THREE.ConeGeometry(0.02 * s, 0.13 * s, 4), color, [cos(i / n * TAU) * 0.045 * s, 0.045 * s, sin(i / n * TAU) * 0.045 * s], { rot: [sin(i / n * TAU) * 0.95, 0, -cos(i / n * TAU) * 0.95] })));

// ---------- hot spring ----------
/** Three basins, one above the other, the water running down from each to the next. */
function HotSpring(level, seed) {
  const r = rngFrom(seed), root = group(), ticks = [], turn = seed * HALF;
  const all = at([0, 0, 0], turn, ...pebbles(r, 13, 0.4, 0.46),
    cyl(0.4, 0.44, 0.03, BASIN_DARK, [0, 0, 0], { sides: 13 }), pool([0.09, 0.02, 0.1], 0.25), pool([-0.17, 0.02, -0.06], 0.165, { high: 0.11, sides: 11 }), pool([-0.02, 0.02, -0.25], 0.13, { high: 0.18, sides: 10 }),
    // where it runs over
    box(0.07, 0.07, 0.016, water, [-0.06, 0.06, 0.08], { rot: [0, 0.9, 0] }), box(0.06, 0.08, 0.016, water, [-0.13, 0.12, -0.16], { rot: [0, -0.6, 0] }),
    ...[[0.36, 0.3, 1], [-0.37, 0.24, 0.85], [0.26, -0.33, 1.05]].map(([x, z, s]) => fern([x, 0, z], s)),
    flower([0.42, 0, 0.02], '#ff8fa8'), flower([0.38, 0, -0.1], '#fff3e0'), flower([-0.4, 0, -0.24], '#ffd15c'), flower([-0.18, 0, 0.4], '#ff8fa8'),
    // lilies on the lowest one
    ...[[0.2, 0.2], [0.0, 0.24]].map(([x, z]) => group(cyl(0.028, 0.028, 0.006, PALM, [x, 0.09, z], { sides: 7 }), cone(0.016, 0.02, '#ffd9e4', [x, 0.095, z], { sides: 6 }))),
    ...[[0.1, 0.1, 0.12], [-0.17, 0.17, -0.06], [-0.02, 0.24, -0.25], [0.2, 0.1, 0.0]].map(steam));
  const drops = group(); drops.rotation.y = turn; bubbles(drops, [[0.12, 0.085, 0.05, 0.016], [0.05, 0.085, 0.16, 0.013], [0.18, 0.085, 0.1, 0.011], [-0.19, 0.145, -0.03, 0.013], [-0.02, 0.215, -0.24, 0.014]], ticks, seed);
  root.add(all, drops);
  return finish(root, ticks);
}

// ---------- bathhouse ----------
const parasol = (pos, s, color, trim = P.cream) => at(pos, 0, cyl(0.008, 0.008, 0.24 * s, P.woodDark, [0, 0, 0], { sides: 5 }), cone(0.13 * s, 0.06 * s, color, [0, 0.22 * s, 0], { sides: 8 }), cyl(0.132 * s, 0.132 * s, 0.01, trim, [0, 0.215 * s, 0], { sides: 8 }));
const lounger = (pos, ry, color) => at(pos, ry, box(0.075, 0.012, 0.15, P.woodLight, [0, 0.03, 0]), box(0.062, 0.014, 0.13, color, [0, 0.038, 0.004]), box(0.075, 0.012, 0.06, P.woodLight, [0, 0.055, -0.09], { rot: [0.7, 0, 0] }), ...[-1, 1].map(s => box(0.012, 0.03, 0.12, P.woodDark, [s * 0.028, 0, 0])));
function Bathhouse(level, seed) {
  const r = rngFrom(seed), root = group(), ticks = [], y = 0.02, roof = level >= 4 ? P.roofTeal : level >= 2 ? P.roofRose : P.thatch;
  root.add(box(0.94, y, 0.92, TILES), ...[0, 1, 2, 3].map(i => box(0.94, 0.003, 0.008, BASIN_DARK, [0, y, -0.08 + i * 0.14])));
  // the house along the back, wider with every level
  const w = 0.5 + level * 0.075, h = 0.22 + level * 0.022, d = 0.3, z = -0.27, front = z + d / 2;
  root.add(box(w + 0.03, 0.03, d + 0.03, P.stone, [0, y, z]), at([0, y, z], HALF, cabin(d, h, 0.15, w, P.cream, roof, { rows: 3 })), door([level === 1 ? 0 : -w * 0.3, y + 0.02, front], 0.1, 0.17, P.roofTeal));
  for (const x of level === 1 ? [-0.18, 0.18] : [0.02, w * 0.3]) root.add(pane([x, y + 0.15, front], 0.085, 0.09, { flowers: level >= 2 ? [P.heart, '#fff3e0'] : null, frame: P.woodLight }));
  root.add(at([0, y + 0.14, z - d / 2], PI, pane([-0.14, 0, 0], 0.085, 0.09), pane([0.14, 0, 0], 0.085, 0.09)), chimney([-w * 0.34, y + h, z - 0.07], 0.24, 0.08));
  // the bath: a tub, later a pool with steps
  if (level === 1) root.add(cyl(0.175, 0.16, 0.1, P.wood, [0.12, y, 0.2], { sides: 14 }), cyl(0.18, 0.18, 0.018, P.iron, [0.12, y + 0.07, 0.2], { sides: 14 }), cyl(0.155, 0.155, 0.012, water, [0.12, y + 0.095, 0.2], { sides: 14 }), box(0.11, 0.045, 0.06, P.woodLight, [-0.1, y, 0.24]), steam([0.12, y + 0.12, 0.2]));
  else {
    const pw = level >= 3 ? 0.62 : 0.46, pd = 0.27, pz = 0.17, x = level >= 3 ? 0.04 : 0.1;
    root.add(box(pw + 0.08, 0.045, pd + 0.08, BASIN, [x, y, pz]), box(pw, 0.012, pd, DEEP, [x, y + 0.038, pz]), box(pw - 0.006, 0.01, pd - 0.006, water, [x, y + 0.05, pz]), ...[0, 1].map(i => box(0.12, 0.018, 0.04, BASIN_DARK, [x - pw / 2 + 0.09, y + 0.02 - i * 0.018 + 0.026, pz + pd / 2 + 0.045 + i * 0.03])));
    root.add(steam([x - pw * 0.25, y + 0.07, pz]), steam([x + pw * 0.25, y + 0.07, pz]));
    bubbles(root, [[x + 0.05, y + 0.062, pz + 0.05, 0.012], [x + 0.14, y + 0.062, pz - 0.05, 0.014], [x - 0.1, y + 0.062, pz - 0.02, 0.011]], ticks, seed);
    if (level >= 3) for (let i = 0; i < 4; i++) root.add(ball(0.014, i % 2 ? '#ffd1dd' : '#fff3e0', [x - pw * 0.4 + r() * pw * 0.8, y + 0.064, pz + (r() - 0.5) * pd * 0.8], { detail: 0, scale: [1, 0.4, 1] }));
  }
  if (level >= 3) { // an arcade before the house, and a round bath in its own little temple
    root.add(...[0, 1, 2, 3, 4].map(i => cyl(0.014, 0.017, h - 0.05, BASIN, [(i / 4 - 0.5) * (w - 0.03), y, front + 0.075], { sides: 7 })), box(w + 0.02, 0.022, 0.12, BASIN_DARK, [0, y + h - 0.05, front + 0.045]));
    root.add(parasol([-0.38, y, 0.12], 1, P.heart), lounger([-0.38, y, 0.3], 0.3, P.roofRose));
  } else if (level === 2) root.add(parasol([-0.33, y, 0.2], 0.95, P.roofRose), lounger([-0.3, y, 0.33], 0.4, P.cream));
  if (level >= 4) { // the domed hall
    root.add(cyl(0.17, 0.17, 0.09, P.cream, [0.08, y + h + 0.05, z], { sides: 12 }), dome(0.17, P.roofTeal, [0.08, y + h + 0.14, z], 0.85), cyl(0.18, 0.18, 0.018, BRASS, [0.08, y + h + 0.13, z], { sides: 12 }), puffyHeart(0.1, 0.05, metal, [0.08, y + h + 0.36, z]));
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; root.add(box(0.03, 0.045, 0.012, glow, [0.08 + sin(a) * 0.168, y + h + 0.068, z + cos(a) * 0.168], { rot: [0, a, 0] })); }
    root.add(cyl(0.03, 0.04, 0.09, BASIN, [0.04, y + 0.05, 0.17], { sides: 8 }), cyl(0.06, 0.03, 0.02, BASIN, [0.04, y + 0.13, 0.17], { sides: 10 }), cone(0.02, 0.06, water, [0.04, y + 0.15, 0.17], { sides: 6 }));
    flag(root, [w / 2 - 0.03, y + h + 0.1, z], 0.22, P.heart, ticks);
  }
  root.add(bush([0.42, y, -0.02], 0.045 + level * 0.004, level >= 2 ? P.roofRose : undefined), fern([-0.42, y, -0.03], 0.85), lantern([0.43, 0.17, 0.42]), box(0.014, 0.17, 0.014, P.woodDark, [0.43, 0, 0.42]));
  for (let i = 0; i < level; i++) root.add(cyl(0.013, 0.013, 0.05, [P.heart, '#fff3e0', P.roofTeal, '#ffd15c'][i], [0.33 + (i % 2) * 0.035, y + 0.012 + Math.floor(i / 2) * 0.026, 0.42], { sides: 7, rot: [HALF, 0, 0] })); // rolled towels
  return finish(root, ticks);
}

// ---------- tea garden ----------
function TeaGarden(level, seed) {
  const r = rngFrom(seed), root = group(), ticks = [], rows = level === 1 ? 3 : 4, hut = level >= 2;
  root.add(box(0.95, 0.025, 0.95, mix(P.soil, P.path, 0.35)));
  // rounded hedges on terraces that rise to the back
  for (let i = 0; i < rows; i++) {
    const z = 0.36 - i * (rows === 3 ? 0.27 : 0.21), up = i * 0.03, from = -0.42, to = hut && i > 1 || level > 2 && i ? 0.06 : 0.42, n = Math.round((to - from) / 0.105);
    root.add(box(to - from + 0.08, 0.025 + up, 0.155, i % 2 ? P.soil : dark(P.soil, 0.08), [(from + to) / 2, 0.012, z]), box(to - from + 0.09, 0.02 + up, 0.022, P.stoneLight, [(from + to) / 2, 0.012, z + 0.082]));
    for (let k = 0; k <= n; k++) { const s = 0.052 + level * 0.0045 + r() * 0.006; root.add(ball(s, (k + i) % 3 ? TEA : TEA_LIGHT, [from + (to - from) * k / n, 0.04 + up + s * 0.55, z], { scale: [1.15, 0.85, 1], detail: 1 })); }
    if (level >= 2) for (let k = 0; k < 3; k++) root.add(ball(0.012, '#fffaf0', [from + 0.05 + r() * (to - from - 0.1), 0.045 + up + 0.088, z + 0.02], { detail: 0 })); // blossoms
  }
  // baskets with leaves
  for (let i = 0; i < Math.min(3, level); i++) root.add(cyl(0.036, 0.027, 0.045, P.woodLight, [-0.4 + i * 0.09, 0.025, 0.455], { sides: 8 }), ball(0.03, TEA_LIGHT, [-0.4 + i * 0.09, 0.07, 0.455], { detail: 0, scale: [1, 0.5, 1] }));
  if (hut) { // where the leaves are dried
    const x = 0.29, z = -0.24, h = 0.16 + level * 0.018, roof = level >= 4 ? P.roofRed : level === 3 ? P.roofTeal : P.thatch;
    root.add(box(0.36, 0.05, 0.38, P.stone, [x, 0.015, z]), at([x, 0.06, z], 0, cabin(0.28, h, 0.13, 0.28, P.woodLight, roof, { over: 0.055, rows: 3 }), door([-0.05, 0, 0.142], 0.08, 0.13, P.woodDark), pane([0.075, 0.1, 0.142], 0.055, 0.06)), chimney([x + 0.09, 0.06 + h, z - 0.08], 0.16, 0.06));
  }
  if (level >= 3) { // the tea house: a table under an upturned roof
    const x = 0.27, z = 0.19;
    root.add(box(0.33, 0.03, 0.27, P.woodLight, [x, 0.06, z]), box(0.31, 0.045, 0.25, P.stone, [x, 0.02, z]), ...[-1, 1].flatMap(a => [-1, 1].map(b => box(0.018, 0.2, 0.018, P.roofRed, [x + a * 0.14, 0.09, z + b * 0.11]))),
      cone(0.27, 0.11, level >= 4 ? P.roofRed : P.roofTeal, [x, 0.29, z], { sides: 4, rot: [0, PI / 4, 0], scale: [1, 1, 0.85] }), ball(0.018, metal, [x, 0.41, z]),
      cyl(0.055, 0.055, 0.012, P.woodDark, [x, 0.13, z], { sides: 10 }), cyl(0.015, 0.02, 0.04, P.woodDark, [x, 0.09, z], { sides: 6 }), ball(0.022, P.roofTeal, [x, 0.16, z], { scale: [1.1, 0.8, 1] }), ...[-1, 1].map(s => cyl(0.012, 0.008, 0.016, '#fffaf0', [x + s * 0.035, 0.142, z + 0.012], { sides: 6 })), steam([x, 0.19, z]));
  }
  if (level >= 4) {
    for (const [x, z] of [[-0.44, 0.24], [-0.44, -0.2], [0.09, -0.41]]) root.add(box(0.014, 0.24, 0.014, P.woodDark, [x, 0.02, z]), lantern([x, 0.26, z]));
    // the oldest tea tree of the garden, in bloom
    root.add(limb([-0.36, 0.1, -0.4], [-0.34, 0.27, -0.38], 0.022, 0.014, P.trunk), lump(0.095, TEA, [-0.34, 0.33, -0.38], r, { scale: [1.15, 0.8, 1.05] }), ...Array.from({ length: 7 }, (_, i) => ball(0.015, '#fff3f6', [-0.34 + cos(i * 0.9) * 0.09, 0.345 + (i % 3) * 0.024, -0.38 + sin(i * 0.9) * 0.08], { detail: 0 })));
    flag(root, [0.16, 0.3, -0.24], 0.24, P.heart, ticks);
  }
  return finish(root, ticks);
}

// ---------- botanical garden: 3 by 3, a glass house with a dome in the middle, its door to +z ----------
/** A palm that grows under glass. */
const palm = (x, y, z, h, r) => group(limb([x, y, z], [x + 0.03, y + h, z + 0.01], 0.026, 0.016, P.trunk, 6), ...Array.from({ length: 8 }, (_, i) => { const a = i / 8 * TAU + r() * 0.3, l = 0.19 + r() * 0.04; return limb([x + 0.03, y + h, z], [x + 0.03 + cos(a) * l, y + h - 0.045 + (i % 2) * 0.05, z + sin(a) * l], 0.028, 0.004, i % 2 ? PALM : TEA_LIGHT, 3); }));
function BotanicalGarden(level, seed, stage = DONE) {
  const g = new THREE.Group(), ticks = [], r = rngFrom(seed), B = 0.09, R = 0.56, wall = 0.42, wing = 0.42, W = 0.62, reach = 1.24;
  // wings along x, a porch to +z; the lawn with its beds lies around
  g.add(box(2.94, 0.02, 2.94, mix(P.path, BASIN, 0.4)), ...[-1, 1].flatMap(a => [-1, 1].map(b => box(1.0, 0.03, 0.78, stage ? '#86b85c' : P.soil, [a * 0.88, 0.012, b * 0.98]))));
  g.add(cyl(R + 0.09, R + 0.12, B, P.stoneLight, [0, 0.01, 0], { sides: 16 }), box(reach * 2 + 0.1, B, W + 0.1, P.stoneLight, [0, 0.01, 0]), box(0.44, B, 0.5, P.stoneLight, [0, 0.01, R + 0.16]));
  const floor = 0.012, F = B + 0.01, round = (n, d, y, off = 0) => Array.from({ length: n }, (_, i) => { const a = (i + off) / n * TAU; return [sin(a) * d, y, cos(a) * d, a]; });
  g.add(cyl(R + 0.02, R + 0.02, floor, P.path, [0, F, 0], { sides: 16 }), box(reach * 2 - 0.02, floor, W - 0.04, P.path, [0, F, 0]));
  const xs = [0.66, 0.85, 1.04, reach], sidesX = xs.flatMap(x => [x, -x]);
  if (!stage) { // measured out: posts, stone and the first beds
    g.add(boxes(0.1, 0.12, 0.1, P.stone, [...round(8, R, F, 0.5), ...sidesX.flatMap(x => [[x, F, W / 2], [x, F, -W / 2]])]), boxes(0.03, 0.3, 0.03, P.woodLight, round(4, R + 0.3, 0.02, 0.5)));
    g.add(crane(1.35, [0, F, 0], ticks), blocks(1.05, 1.12, 0.02), blocks(-1.1, 1.2, 0.02), scaffold(0.9, 0.36, [-0.95, 0.02, 0.55]), ...[-0.6, 0.6].map(x => box(0.34, 0.05, 0.22, P.wood, [x, 0.03, -1.05])), ...Array.from({ length: 8 }, (_, i) => cone(0.03, 0.08, TEA, [-0.72 + (i % 4) * 0.075 + (i > 3 ? 1.2 : 0), 0.075, -1.05], { sides: 5 })));
    return finish(g, ticks);
  }
  // low walls of stone, and the frame of the glass
  const doorway = a => cos(a) > 0.93 || Math.abs(sin(a)) > 0.86, ribs = round(16, R, F, 0.5).filter(p => !doorway(p[3]));
  g.add(many(new THREE.BoxGeometry(0.235, 0.1, 0.05), TILES, round(16, R, F).filter(p => !doorway(p[3]))), box(reach - R + 0.02, 0.1, 0.05, TILES, [(reach + R) / 2, F, W / 2]), box(reach - R + 0.02, 0.1, 0.05, TILES, [-(reach + R) / 2, F, W / 2]), box(reach - R + 0.02, 0.1, 0.05, TILES, [(reach + R) / 2, F, -W / 2]), box(reach - R + 0.02, 0.1, 0.05, TILES, [-(reach + R) / 2, F, -W / 2]), ...[-1, 1].map(s => box(0.05, 0.1, W, TILES, [s * reach, F, 0])));
  const high = stage === 1 ? wall * 0.8 : wall + 0.2;
  g.add(posts(0.014, high, FRAME, ribs.map(([x, y, z]) => [x, y, z]), 5), posts(0.013, wing, FRAME, sidesX.flatMap(x => [[x, F, W / 2], [x, F, -W / 2]]), 5), ...[-1, 1].flatMap(s => [box(reach - R + 0.03, 0.02, 0.026, FRAME, [(reach + R) / 2 * s, F + wing, W / 2]), box(reach - R + 0.03, 0.02, 0.026, FRAME, [(reach + R) / 2 * s, F + wing, -W / 2])]));
  if (stage === 1) {
    g.add(crane(1.7, [0, F, 0], ticks), scaffold(1.0, 0.55, [0.98, 0.02, 0.46]), scaffold(1.0, 0.55, [-0.98, 0.02, 0.46]), blocks(1.05, 1.15, 0.045), blocks(-1.0, 1.2, 0.045), boxes(0.015, 0.26, 0.24, '#bfe0df', [[-0.5, 0.03, 1.1, 0.12], [-0.46, 0.03, 1.1, 0.12], [-0.42, 0.03, 1.1, 0.12]]));
    return finish(g, ticks);
  }
  // glass walls, the vaults of the wings and the dome
  const lift = F + high, vault = W / 2, arcs = [0.66, 0.85, 1.04, reach].flatMap(x => [x, -x]);
  g.add(ring(R, 0.018, FRAME, [0, lift, 0], { rot: [HALF, 0, 0] }), many(new THREE.TorusGeometry(vault, 0.012, 4, 10, PI).rotateY(HALF), FRAME, arcs.map(x => [x, F + wing, 0])), ...[-1, 1].map(s => box(reach - R + 0.05, 0.022, 0.022, FRAME, [(reach + R - 0.04) / 2 * s, F + wing + vault, 0])));
  const meridian = new THREE.TorusGeometry(R, 0.012, 4, 12, PI);
  g.add(many(meridian, FRAME, [0, 1, 2, 3].map(i => [0, lift, 0, i * PI / 4])), ring(R * 0.72, 0.009, FRAME, [0, lift + R * 0.69, 0], { rot: [HALF, 0, 0] }), cyl(0.12, 0.13, 0.08, FRAME, [0, lift + R - 0.03, 0], { sides: 10 }), dome(0.12, stage > 3 ? BRASS : FRAME, [0, lift + R + 0.05, 0]));
  // porch
  g.add(box(0.4, 0.4, 0.05, FRAME, [0, F, R + 0.3]), gable(0.48, 0.16, 0.34, stage > 2 ? P.roofTeal : P.wood, [0, F + 0.4, R + 0.17]), box(0.03, 0.4, 0.3, FRAME, [-0.185, F, R + 0.16]), box(0.03, 0.4, 0.3, FRAME, [0.185, F, R + 0.16]), archWindow(0.2, 0.31, [0, F, R + 0.327], 0, stage > 3 ? glow : P.woodDark, BRASS));
  if (stage >= 3) {
    const half = (radius, len) => new THREE.CylinderGeometry(radius, radius, len, 12, 1, true, 0, PI).rotateZ(HALF).rotateX(0);
    g.add(part(new THREE.CylinderGeometry(R - 0.006, R - 0.006, high - 0.1, 16, 1, true), glass, [0, F + 0.1 + (high - 0.1) / 2, 0]), part(new THREE.SphereGeometry(R - 0.006, 16, 6, 0, TAU, 0, HALF), glass, [0, lift, 0]));
    for (const s of [-1, 1]) {
      const mid = (reach + R) / 2 * s, len = reach - R;
      g.add(part(half(vault - 0.004, len), glass, [mid, F + wing, 0], { rot: [0, 0, 0] }), ...[-1, 1].map(b => part(new THREE.PlaneGeometry(len, wing - 0.1), glass, [mid, F + 0.1 + (wing - 0.1) / 2, b * W / 2])), part(new THREE.PlaneGeometry(W, wing - 0.1), glass, [reach * s, F + 0.1 + (wing - 0.1) / 2, 0], { rot: [0, HALF, 0] }), part(new THREE.CircleGeometry(vault, 12, 0, PI), glass, [reach * s, F + wing, 0], { rot: [0, HALF, 0] }));
    }
  }
  // what grows inside: beds first, everything once it is open
  const soil = (x, z, w, d) => box(w, 0.035, d, P.soil, [x, F + floor, z]);
  if (stage >= 3) g.add(soil(0.92, 0.17, 0.5, 0.17), soil(0.92, -0.17, 0.5, 0.17), soil(-0.92, 0.17, 0.5, 0.17), soil(-0.92, -0.17, 0.5, 0.17), cyl(0.27, 0.29, 0.05, BASIN, [0, F + floor, 0], { sides: 14 }));
  if (stage === 2) g.add(scaffold(0.9, 0.95, [0, 0.02, 1.16]), scaffold(1.0, 0.7, [1.0, 0.02, 0.47]), crane(2.0, [-0.95, 0.04, -0.95], ticks), blocks(1.0, 1.1, 0.045));
  if (stage === 3) g.add(scaffold(0.6, 0.7, [-0.95, 0.02, 0.47]), palm(0, F + 0.05, 0, 0.42, r), blocks(1.1, 1.2, 0.045), ...[0.2, 0.42].map(x => group(cyl(0.05, 0.035, 0.07, P.roofRed, [x, 0.02, 1.25], { sides: 8 }), lump(0.06, TEA, [x, 0.13, 1.25], r))));
  if (stage < DONE) return finish(g, ticks);

  g.add(cyl(0.22, 0.22, 0.02, P.soil, [0, F + 0.055, 0], { sides: 12 }), palm(0, F + 0.06, -0.03, 0.62, r), palm(0.14, F + 0.06, 0.1, 0.36, r), palm(-0.15, F + 0.06, 0.08, 0.3, r));
  const petals = [P.heart, '#ffd15c', '#fff3e0', '#b98be0', '#ff9a5c', P.roofRose];
  for (const s of [-1, 1]) for (const b of [-1, 1]) for (let i = 0; i < 5; i++) { const x = s * (0.72 + i * 0.1), z = b * 0.17, h = 0.1 + ((i * 7 + seed) % 4) * 0.035; g.add(limb([x, F + 0.04, z], [x, F + 0.04 + h, z], 0.007, 0.006, PALM, 4), i % 2 ? lump(0.052, i % 4 === 1 ? TEA : PALM, [x, F + 0.06 + h, z], r, { detail: 0 }) : fern([x, F + 0.03 + h * 0.6, z], 0.85, TEA_LIGHT, 5), ball(0.026, petals[(i + (s > 0 ? 3 : 0) + (b > 0 ? 1 : 0)) % 6], [x, F + 0.1 + h, z + 0.03 * b], { detail: 0 })); }
  // beds, round trees and two ponds with lilies on the lawn
  const beds = [-1, 1].flatMap(a => [-1, 1].map(b => [a, b]));
  for (const [a, b] of beds) {
    const cx = a * 0.88, cz = b * 0.98;
    if (b > 0) g.add(...[0, 1, 2].map(i => ring(0.27 - i * 0.075, 0.03, petals[(i + (a > 0 ? 0 : 3)) % 6], [cx, 0.055, cz], { rot: [HALF, 0, 0] })), limb([cx, 0.04, cz], [cx, 0.2, cz], 0.016, 0.012, P.trunk), lump(0.09, TEA, [cx, 0.27, cz], r));
    else g.add(at([cx, 0.035, cz], 0, cyl(0.29, 0.31, 0.03, BASIN, [0, 0, 0], { sides: 14 }), cyl(0.26, 0.26, 0.01, water, [0, 0.024, 0], { sides: 14 }), ...[0, 1, 2, 3].map(i => group(cyl(0.045, 0.045, 0.006, PALM, [cos(i * 1.7) * 0.14, 0.035, sin(i * 1.7) * 0.14], { sides: 8 }), cone(0.022, 0.03, i % 2 ? '#ffd9e4' : '#fff6ee', [cos(i * 1.7) * 0.14, 0.04, sin(i * 1.7) * 0.14], { sides: 6 })))));
    for (const [i, j] of [[-0.42, -0.31], [0.42, -0.31], [-0.42, 0.31], [0.42, 0.31]]) g.add(limb([cx + i, 0.03, cz + j], [cx + i, 0.12, cz + j], 0.012, 0.01, P.trunk, 4), lump(0.068, (i + j) * a > 0 ? TEA : PALM, [cx + i, 0.17, cz + j], r, { detail: 1, rough: 0.05 }));
  }
  g.add(streetLamp(-0.28, 1.3, 0.26), streetLamp(0.28, 1.3, 0.26), puffyHeart(0.2, 0.09, metal, [0, lift + R + 0.27, 0]), puffyHeart(0.11, 0.05, P.heart, [0, F + 0.47, R + 0.36]));
  for (const s of [-1, 1]) flag(g, [s * reach, F + wing + vault, 0], 0.26, s > 0 ? P.gold : P.heart, ticks);
  // butterflies over the beds
  [[0.88, 0.98, P.heart], [-0.8, 1.0, '#ffd15c'], [0.7, -0.9, '#b98be0']].forEach(([x, z, color], i) => {
    const wings = [-1, 1].map(s => prism([[0, -0.012], [s * 0.035, -0.022], [s * 0.042, 0.022], [0, 0.012]], 0.004, color, [0, 0, 0], { rot: [HALF, 0, 0] })), fly = live([x, 0.4, z], box(0.006, 0.006, 0.03, P.woodDark), ...wings);
    g.add(fly); ticks.push(t => { const a = t * 0.5 + i * 2.1; fly.position.set(x + cos(a) * 0.28, 0.36 + sin(a * 2.3) * 0.06, z + sin(a) * 0.22); fly.rotation.y = -a; });
  });
  return finish(g, ticks);
}

export const models = { HotSpring, Bathhouse, TeaGarden, BotanicalGarden };
