// Trees and flowers that feed sawmills, farms and bees: cherry, walnut and three kinds of flowers.
import * as THREE from 'three';
import { PALETTE as C, rngFrom, part, box, cyl, cone, ball, group, bake } from '../kit.js';
import { limb, lump, bead, windy } from './nature.js';

const BARK = '#6b2c2a', CHERRY = '#e0182d', CHERRY_DARK = '#b80f2c', GREY = '#8f8980', GREY_DARK = '#767069', NUT = '#b9cf57';
// Olive on the edge of what the seasons take for leaves: walnuts turn only half as pink and golden as the other trees.
const OLIVE = ['#4e5722', '#5c6529', '#6a7331'], PINK = '#f58f98', PINK_DARK = '#d67f82', TRUFFLE = '#2b211f', EARTH = '#7a4a2e';
const mix = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
const lerp = (a, b, t) => a + (b - a) * t;
const live = (...parts) => { const g = new THREE.Group(); if (parts.length) g.add(...parts); g.userData.live = true; return g; };
const at = (pos, ry, ...parts) => { const g = group(...parts); g.position.set(...pos); g.rotation.y = ry; return g; };

/** Triangles that face the sky, as one part: corners is a flat list of points, three to a triangle. */
function sheet(corners, color) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(corners.flat(), 3)); g.computeVertexNormals();
  return part(g, color);
}
/** Spots on the outside of the clumps, spread over all of them; low = how far down they may hang. */
function outside(clumps, count, low, rng) {
  const spots = [];
  for (let tries = 0; spots.length < count && tries < 600; tries++) {
    const [p, r, flat] = clumps[tries % clumps.length], a = rng() * 6.283, up = low + rng() * (0.85 - low), s = Math.sqrt(1 - up * up);
    const q = [p[0] + Math.sin(a) * s * r, p[1] + up * r * flat, p[2] + Math.cos(a) * s * r];
    if (q[2] < -0.2 && up < 0.3) continue; // nobody sees the back
    if (clumps.some(([o, or, of]) => o !== p && Math.hypot(q[0] - o[0], (q[1] - o[1]) / of, q[2] - o[2]) < or)) continue;
    if (spots.some(o => Math.hypot(q[0] - o[0], q[1] - o[1], q[2] - o[2]) < 0.1)) continue;
    spots.push(q);
  }
  return spots;
}

// ---------- trees ----------
const cherries = ([x, y, z], r, turn) => at([x, y, z], turn, limb([0, r * 1.5, 0], [r * 0.5, 0, r * 0.35], 0.006, 0.006, C.leafDark, 3), ...[-1, 1].map(s =>
  bead(r * 1.12, s > 0 ? CHERRY : CHERRY_DARK, [s * r * 1.02, -r * (s > 0 ? 0.5 : 0.95), r * 0.35], { rot: [0.3, s * 0.5, 0.2] })));
function basket([x, y, z], s = 1) {
  const g = at([x, y, z], 0, cyl(0.075 * s, 0.055 * s, 0.075 * s, C.woodLight, [0, 0, 0], { sides: 8 }), cyl(0.081 * s, 0.081 * s, 0.014 * s, C.woodDark, [0, 0.064 * s, 0], { sides: 8 }));
  for (let i = 0; i < 6; i++) g.add(bead(0.034 * s, i % 2 ? CHERRY : CHERRY_DARK, [Math.sin(i * 1.26) * (i ? 0.043 : 0) * s, (i ? 0.085 : 0.1) * s, Math.cos(i * 1.26) * (i ? 0.043 : 0) * s]));
  return g;
}

/** Low and wide: a short dark red trunk that forks early, and a flat crown full of cherries. */
function Cherry(level, seed) {
  const rng = rngFrom(seed + 40), g = (level - 1) / 7, tree = live(), add = (...p) => tree.add(...p), root = group(tree);
  const R = lerp(0.27, 0.53, g), height = lerp(0.46, 1.08, g), r = lerp(0.032, 0.09, g), fork = lerp(0.1, 0.24, g), flat = 0.66;
  const ring = level < 3 ? 4 : level < 6 ? 5 : 6, size = R * (ring === 4 ? 0.56 : 0.5), y = height - size * flat * 1.35, clumps = [], turn = rng() * 6;
  add(limb([0, -0.01, 0], [0, fork + r * 0.4, 0], r * 1.4, r * 0.9, BARK, 7));
  for (let i = 0; i < ring; i++) {
    const a = turn + i / ring * 6.283 + (rng() - 0.5) * 0.25, d = R - size * 0.9, p = [Math.sin(a) * d, y + (rng() - 0.5) * 0.05 * (1 + g), Math.cos(a) * d];
    clumps.push([p, size * (0.93 + rng() * 0.14), flat]);
    if (i % 2 === 0 || level > 4) add(limb([0, fork * 0.85, 0], [p[0] * 0.85, p[1], p[2] * 0.85], r * 0.62, r * 0.3, BARK, 5));
  }
  clumps.push([[0, height - R * 0.56 * flat, 0], R * 0.56, flat]);
  clumps.forEach(([p, rad], i) => add(lump(rad, i === ring ? mix(C.leaf, C.leafLight, 0.35) : [C.leaf, mix(C.leaf, C.leafDark, 0.4), mix(C.leaf, C.leafLight, 0.2)][i % 3], p, rng, { scale: [1, flat, 1], rot: [0, rng() * 6, 0] })));
  for (const q of outside(clumps, [6, 8, 10, 12, 14, 16, 18, 20][level - 1], -0.2, rng)) add(cherries(q, lerp(0.033, 0.041, g), Math.atan2(q[0], q[2])));
  // Picking time: a basket, a ladder, and at the end a second basket.
  if (level >= 5) root.add(basket([0.3, 0, 0.34], 1 + g * 0.3));
  if (level >= 6) {
    const foot = [-0.24, 0, 0.46], head = [-0.13, y + 0.05, 0.2], across = 0.05, step = t => foot.map((n, i) => lerp(n, head[i], t));
    for (const s of [-1, 1]) root.add(limb([foot[0] + s * across, 0, foot[2]], [head[0] + s * across, head[1], head[2]], 0.012, 0.012, C.woodLight, 4));
    for (let i = 1; i < 7; i++) { const [a, b, c] = step(i / 7); root.add(box(across * 2, 0.014, 0.014, C.woodLight, [a, b, c])); }
  }
  if (level >= 8) root.add(basket([0.1, 0, 0.43], 1.1));
  return windy(root, tree, seed, rng, 0.012);
}

/** Looks towards +z, snout to the ground. The head is the moving part. */
function rootingPig(pos, ry) {
  const s = 2.05, leg = (x, z) => box(0.017 * s, 0.045 * s, 0.017 * s, PINK_DARK, [x * s, 0, z * s]);
  const head = live(ball(0.037 * s, PINK, [0, 0, 0.026 * s], { scale: [0.95, 0.95, 1.1] }), cyl(0.017 * s, 0.021 * s, 0.03 * s, PINK_DARK, [0, -0.028 * s, 0.062 * s], { sides: 7, rot: [2.1, 0, 0] }),
    ...[-1, 1].flatMap(e => [cone(0.016 * s, 0.032 * s, PINK_DARK, [e * 0.024 * s, 0.022 * s, 0.018 * s], { sides: 4, rot: [0.5, 0, -e * 0.4] }), bead(0.0055 * s, C.iron, [e * 0.025 * s, 0.01 * s, 0.052 * s])]));
  head.position.set(0, 0.066 * s, 0.062 * s);
  const pig = at(pos, ry, leg(-0.028, 0.04), leg(0.028, 0.04), leg(-0.028, -0.042), leg(0.028, -0.042), ball(0.054 * s, PINK, [0, 0.083 * s, 0], { scale: [0.95, 0.86, 1.4], rot: [0.12, 0, 0] }),
    part(new THREE.TorusGeometry(0.011 * s, 0.004 * s, 4, 7), PINK_DARK, [0, 0.105 * s, -0.08 * s], { rot: [0, 1.2, 0] }), head);
  return { pig, head };
}
/** Broad and heavy: a thick grey trunk under a big dark dome with green nuts. digging: a pig looks for truffles at its foot. */
function Walnut(level, seed, mask = 0) {
  const rng = rngFrom(seed + 80), digging = mask & 1, g = (level - 1) / 7, tree = live(), add = (...p) => tree.add(...p), root = group(tree);
  const R = lerp(0.3, 0.5, g), height = lerp(0.72, 1.4, g), r = lerp(0.052, 0.12, g), fork = lerp(0.29, 0.54, g), back = -0.1, flat = 0.92;
  add(limb([0, -0.01, back], [0, fork * 0.6, back], r * 1.45, r, GREY, 8), limb([0, fork * 0.58, back], [0, fork + R * 0.4, back], r * 1.01, r * 0.75, GREY, 8));
  for (let i = 0, n = level < 4 ? 3 : 5; i < n; i++) { const a = i / n * 6.283 + 0.5, l = r * 2.3; add(limb([Math.sin(a) * r * 0.6, r, back + Math.cos(a) * r * 0.6], [Math.sin(a) * l, -0.01, back + Math.cos(a) * l], r * 0.5, r * 0.18, GREY_DARK, 4)); }
  const ring = level < 4 ? 4 : 5, size = R * 0.6, clumps = [], turn = Math.PI + rng() * 0.4;
  for (let i = 0; i < ring; i++) {
    const a = turn + i / ring * 6.283, d = R - size * 0.92, p = [Math.sin(a) * d, fork + size * 0.85 + rng() * 0.05, back * 0.6 + Math.cos(a) * d];
    clumps.push([p, size * (0.94 + rng() * 0.12), flat]);
    if (level >= 3) add(limb([0, fork * 0.75, back], [p[0] * 0.8, p[1] - size * 0.4, p[2] * 0.8], r * 0.5, r * 0.3, GREY, 5));
  }
  const top = R * 0.72;
  clumps.push([[0.02, height - top * flat, back * 0.6], top, flat]);
  if (level >= 4) clumps.push([[R * 0.38, height - top * 1.1, back * 0.6 + R * 0.3], R * 0.42, flat]);
  clumps.forEach(([p, rad], i) => add(lump(rad, OLIVE[i === ring ? 1 : i > ring ? 2 : i % 2], p, rng, { scale: [1, flat, 1], rot: [0, rng() * 6, 0], rough: 0.15 })));
  for (const q of outside(clumps, [6, 7, 9, 11, 13, 15, 17, 20][level - 1], -0.35, rng)) add(ball(lerp(0.033, 0.042, g), NUT, q, { detail: 0, scale: [1, 1.15, 1] }));
  if (level >= 6 && !digging) { // a sack of nuts leans on the trunk
    root.add(at([0.26, 0, 0.24], 0.3, ball(0.085, C.sand, [0, 0.07, 0], { scale: [1, 1.05, 0.85] }), cyl(0.06, 0.05, 0.04, C.woodLight, [0, 0.135, 0], { sides: 7 }), ...[0, 1, 2, 3].map(i => ball(0.026, i % 2 ? NUT : C.woodLight, [Math.sin(i * 1.6) * 0.03, 0.18, Math.cos(i * 1.6) * 0.03], { detail: 0 }))));
  }
  if (!digging) return windy(root, tree, seed, rng, 0.01);
  const side = seed % 2 ? 1 : -1, { pig, head } = rootingPig([-0.16 * side, 0, 0.3], side * 1.25);
  root.add(pig, cyl(0.19, 0.24, 0.018, EARTH, [0.15 * side, 0, 0.35], { sides: 9 }));
  for (const [x, z, s] of [[0.33, 0.24, 0.05], [0.34, 0.4, 0.04], [0.21, 0.22, 0.055], [0.05, 0.47, 0.035]]) root.add(lump(s, x > 0.3 ? C.soil : EARTH, [x * side, s * 0.4, z], rng, { detail: 0, rough: 0.2 }));
  for (const [x, z, s] of [[0.24, 0.42, 0.045], [0.14, 0.46, 0.038], [0.31, 0.33, 0.036]]) root.add(lump(s, TRUFFLE, [x * side, 0.018 + s * 0.7, z], rng, { detail: 0, rough: 0.16 }));
  return windy(root, tree, seed, rng, 0.01, s => { head.rotation.x = 0.12 + Math.sin(s * 2.1) * 0.2; });
}

// ---------- flowers ----------
/** A patch of ground with an uneven edge that nearly fills the tile. */
function patch(color, rng, y = 0.014, r = 0.47) {
  const n = 18, rim = Array.from({ length: n }, (_, i) => { const a = i / n * 6.283, d = r * Math.min(1.24, 1 / Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a)))) * (0.93 + rng() * 0.09); return [Math.sin(a) * d, y, Math.cos(a) * d]; });
  return sheet(rim.flatMap((p, i) => [[0, y, 0], p, rim[(i + 1) % n]]), color);
}
/** Spots all over the tile without rows: every next one is the loosest of a few tries. */
function strewn(count, rng, r = 0.43) {
  const spots = [];
  for (let i = 0; i < count; i++) {
    let best, far = -1;
    for (let k = 0; k < 7; k++) { const q = [(rng() * 2 - 1) * r, (rng() * 2 - 1) * r], d = Math.min(1, ...spots.map(o => Math.hypot(o[0] - q[0], o[1] - q[1]))); if (d > far) { far = d; best = q; } }
    spots.push(best);
  }
  return spots;
}
/** Three rounded leaflets on one stalk, a little tilted so that each catches its own light. */
function trefoil(x, y, z, s, turn) {
  return [0, 1, 2].flatMap(i => {
    const a = turn + i * 2.094, p = (d, side, h) => [x + Math.sin(a) * d + Math.cos(a) * side, y + h, z + Math.cos(a) * d - Math.sin(a) * side];
    const foot = p(0, 0, 0), l = p(s * 0.75, -s * 0.5, s * 0.3), r = p(s * 0.75, s * 0.5, s * 0.3), tip = p(s * 1.15, 0, s * 0.12);
    return [foot, l, r, l, tip, r];
  });
}
const blade = (x, z, h, w, color, rng) => part(new THREE.ConeGeometry(w, h, 3, 1, true), color, [x, h * 0.48, z], { rot: [(rng() - 0.5) * 0.5, rng() * 3, (rng() - 0.5) * 0.5] });

function Clover(level, seed, mask = 0) {
  const rng = rngFrom(seed + 120), blooms = mask & 1, root = group(patch(blooms ? C.leafDark : '#8c9a55', rng, 0.014, blooms ? 0.47 : 0.42));
  const greens = blooms ? [C.leaf, C.leafDark, mix(C.leaf, C.leafDark, 0.5)] : ['#6f9a48', '#7f9f50', '#5f8a42'], leaves = [[], [], []];
  strewn(blooms ? 60 : 24, rng).forEach(([x, z], i) => leaves[i % 3].push(...trefoil(x, 0.03 + rng() * (blooms ? 0.05 : 0.012), z, blooms ? 0.062 + rng() * 0.02 : 0.05, rng() * 6)));
  leaves.forEach((l, i) => root.add(sheet(l, greens[i])));
  if (blooms) strewn(27, rng, 0.42).forEach(([x, z], i) => {
    const h = 0.095 + rng() * 0.05, r = 0.036 + rng() * 0.011;
    root.add(part(new THREE.CylinderGeometry(0.006, 0.006, h, 3, 1, true), C.leaf, [x, h / 2, z]), ball(r, ['#f7a8c4', '#ffd3e0', '#fff0f2'][i % 3], [x, h + r * 0.5, z], { detail: 0, rot: [rng(), rng() * 3, 0] }));
  });
  return bake(root);
}

/** An open flower: petals as a shallow cup turned to the sky, and an eye. */
const bloom = (x, y, z, r, color, eye, rng, deep = 0.4) => [part(new THREE.ConeGeometry(r, r * deep, 6, 1, true), color, [x, y, z], { rot: [Math.PI + 0.25 - rng() * 0.3, rng() * 3, (rng() - 0.5) * 0.4] }),
  part(new THREE.ConeGeometry(r, r * 0.3, 6, 1, true), color, [x, y + r * deep * 0.5, z], { rot: [0.25 - rng() * 0.2, rng() * 3, 0] }), bead(r * 0.34, eye, [x, y + r * deep * 0.5 + r * 0.28, z + 0.004])];
function Wildflowers(level, seed, mask = 0) {
  const rng = rngFrom(seed + 160), blooms = mask & 1, field = live(), root = group(patch(blooms ? '#6a9a45' : '#b59c5c', rng), field);
  const grasses = blooms ? [C.leaf, C.leafLight, C.leafDark] : ['#d8bd76', '#c4a35a', '#a98a4c'];
  strewn(blooms ? 44 : 62, rng, 0.45).forEach(([x, z], i) => field.add(blade(x, z, (blooms ? 0.12 : 0.17) + rng() * 0.09, 0.018, grasses[i % 3], rng)));
  const kinds = [['#e8322c', '#2c2226', 0.056, 0.7], ['#3f63d8', '#26348f', 0.047, 0.45], ['#fff8ee', '#f2b632', 0.05, 0.25], ['#e8322c', '#2c2226', 0.052, 0.7], ['#fff8ee', '#f2b632', 0.045, 0.25], ['#4f7bea', '#26348f', 0.045, 0.45]];
  strewn(blooms ? 28 : 15, rng, 0.41).forEach(([x, z], i) => {
    const h = 0.15 + rng() * 0.11, [color, eye, r, deep] = kinds[(i + seed) % kinds.length];
    field.add(part(new THREE.CylinderGeometry(0.006, 0.006, h, 3, 1, true), blooms ? C.leafDark : '#8f7442', [x, h / 2, z]));
    if (blooms) field.add(...bloom(x, h, z, r, color, eye, rng, deep));
    else field.add(bead(0.026, i % 3 ? '#7d5a3a' : '#e9dcc0', [x, h + 0.02, z], { scale: [1, 1.3, 1] }));
  });
  return windy(root, field, seed, rng, 0.03);
}

/** Low cushions of heath. In bloom violet from top to foot, at rest dull green and brown. */
function Heather(level, seed, mask = 0) {
  const rng = rngFrom(seed + 200), blooms = mask & 1, root = group(patch(blooms ? '#6d5a4c' : '#7d7350', rng));
  const tones = blooms ? ['#8d4bb0', '#a763c6', '#b9559f'] : ['#6f6d43', '#7f7348', '#665c3e'], tips = blooms ? ['#c98be0', '#dba6ea', '#b06ad0'] : ['#8b8652', '#94805a', '#77704a'];
  strewn(9, rng, 0.33).forEach(([x, z], i) => {
    const r = 0.125 + rng() * 0.05, flat = 0.62 + rng() * 0.15;
    root.add(lump(r, tones[i % 3], [x, r * 0.25, z], rng, { scale: [1, flat, 1], rot: [0, rng() * 6, 0] }));
    for (let k = 0, n = blooms ? 11 : 6; k < n; k++) { // sprigs stand out of the cushion
      const up = 1 - (k + 0.5) / n * 0.75, a = k * 2.4 + i, s = Math.sqrt(1 - up * up), h = 0.055 + rng() * 0.025;
      const m = part(new THREE.ConeGeometry(0.015, h, 3, 1, true), tips[(i + k) % 3], [x + Math.sin(a) * s * r, r * 0.25 + up * r * flat + h * 0.3, z + Math.cos(a) * s * r]);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.sin(a) * s, up + 0.5, Math.cos(a) * s).normalize()); root.add(m);
    }
  });
  return bake(root);
}
export const models = { Cherry, Walnut, Clover, Wildflowers, Heather };
