// Everything that grows: the three plant figures, plus the wild scenery around the board.
import * as THREE from 'three';
import { PALETTE as C, rngFrom, part, box, cyl, cone, ball, prism, gable, heartShape, group as kitGroup, bake, glow } from '../kit.js';

const BLOSSOM = '#ffc4d2', BLOSSOM_DEEP = '#f58fa9', FRUIT = '#e0393f', STRAW = '#e3bb62', SPROUT = '#9dbb4c', UNRIPE = '#cfc04e';
const group = (...parts) => parts.length ? kitGroup(...parts) : new THREE.Group();
const V = (...p) => new THREE.Vector3(...p);
const mix = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
const lerp = (a, b, t) => a + (b - a) * t;

/** Tapered branch from a to b, open ended. */
function limb(a, b, rA, rB, color, sides = 5) {
  const from = V(...a), to = V(...b), d = to.clone().sub(from);
  const m = part(new THREE.CylinderGeometry(rB, rA, d.length(), sides, 1, true), color, from.clone().add(to).multiplyScalar(0.5).toArray());
  m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  return m;
}
/** Icosahedron pushed about a little, so every clump of leaves and every stone has its own facets. */
function lump(r, color, pos, rng, { detail = 1, rough = 0.12, ...o } = {}) {
  const g = new THREE.IcosahedronGeometry(r, detail), p = g.attributes.position, seen = new Map();
  for (let i = 0; i < p.count; i++) {
    const v = V().fromBufferAttribute(p, i), key = v.toArray().map(n => Math.round(n / r * 50)).join();
    if (!seen.has(key)) seen.set(key, 1 + (rng() - 0.5) * 2 * rough);
    p.setXYZ(i, ...v.multiplyScalar(seen.get(key)).toArray());
  }
  return part(g, color, pos, o);
}
const bead = (r, material, pos, o) => part(new THREE.OctahedronGeometry(r, 0), material, pos, o);
/** One pine tier: a cone whose hem zigzags like drooping branches. */
function tier(r, h, color, [x, y, z], turn, points = 7) {
  const g = new THREE.ConeGeometry(r, h, points * 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const px = p.getX(i), pz = p.getZ(i);
    if (p.getY(i) > 0 || Math.hypot(px, pz) < r * 0.5) continue;
    if (Math.round(Math.atan2(px, pz) / Math.PI * points + points * 2) % 2) p.setXYZ(i, px * 0.8, -h / 2 + h * 0.13, pz * 0.8);
  }
  return part(g, color, [x, y + h / 2, z], { rot: [0, turn, 0] });
}
/** Painted light: tops of facets lighter, undersides darker, a touch of per-facet variety. Call after bake. */
function paint(root, rng, { top = 0.16, vary = 0.06 } = {}) {
  root.traverse(o => {
    const c = o.geometry?.attributes.color, n = o.geometry?.attributes.normal;
    if (!c) return;
    for (let i = 0; i < c.count; i += 3) {
      const k = 1 + top * n.getY(i) + (rng() - 0.5) * 2 * vary;
      for (let j = i; j < i + 3; j++) c.setXYZ(j, Math.min(1, c.getX(j) * k), Math.min(1, c.getY(j) * k), Math.min(1, c.getZ(j) * k));
    }
  });
  return root;
}
/** Bake, then lean the live group in the wind. A shear keeps its foot pinned to the ground. */
function windy(root, live, seed, rng, amount, extra) {
  bake(root); paint(root, rng);
  live.matrixAutoUpdate = false;
  const phase = (seed * 2.399) % 6.283, pace = 0.9 + ((seed * 0.618) % 1) * 0.5;
  root.userData.tick = (t, dt) => {
    const e = live.matrix.elements, s = t * pace + phase;
    e[4] = amount * (Math.sin(s) + 0.4 * Math.sin(s * 2.3 + 1)); e[6] = amount * 0.6 * Math.sin(s * 0.8 + 2);
    live.matrixWorldNeedsUpdate = true;
    extra?.(s, dt);
  };
  return root;
}
const liveGroup = (...parts) => { const g = group(...parts); g.userData.live = true; return g; };

// ---------- figures ----------
function Tree(level, seed) {
  const rng = rngFrom(seed), g = (level - 1) / 7, big = level >= 4;
  const height = lerp(0.56, 1.3, g), R = lerp(0.2, 0.44, g), fork = lerp(0.24, 0.52, g), r = lerp(0.028, 0.085, g);
  const tree = liveGroup(), add = (...p) => tree.add(...p), blossoms = seed % 2 === 0;
  const bend = (rng() - 0.5) * 0.05, mid = [bend, fork * 0.55, 0], top = [0, fork + 0.12, -0.03];
  add(limb([0, -0.01, 0], mid, r * 1.35, r * 0.82, C.trunk, 7), limb([mid[0] * 0.8, mid[1] - r * 0.5, 0], top, r * 0.93, r * 0.6, C.trunk, 7));
  if (big) for (let i = 0, n = level >= 6 ? 5 : 4; i < n; i++) {
    const a = i / n * 6.283 + 0.4 + rng() * 0.4, l = r * (2 + rng() * 0.6);
    add(limb([Math.sin(a) * r * 0.5, r * 1.1, Math.cos(a) * r * 0.5], [Math.sin(a) * l, -0.01, Math.cos(a) * l], r * 0.5, r * 0.18, C.trunk, 4));
  }
  // Canopy: a ring of clumps, open at the front so the trunk shows, and a crown on top.
  const ring = level < 3 ? 3 : level < 6 ? 4 : 5, clumpR = R * (level < 3 ? 0.62 : 0.55), clumps = [];
  const greens = [C.leafDark, C.leaf, mix(C.leaf, C.leafDark, 0.45)];
  for (let i = 0; i < ring; i++) {
    const a = Math.PI + (i - (ring - 1) / 2) * (6.283 / (ring + 0.35)) + (rng() - 0.5) * 0.2, d = R - clumpR;
    const p = [Math.sin(a) * d, fork + clumpR * 0.75 + (Math.cos(a) > 0 ? R * 0.12 : 0) + rng() * 0.03, Math.cos(a) * d];
    clumps.push([p, clumpR * (0.94 + rng() * 0.12), greens[i % 3]]);
    if (level >= 3 && i % 2 === 0) add(limb([mid[0], fork * 0.75, 0], [p[0] * 0.9, p[1] - clumpR * 0.5, p[2] * 0.9], r * 0.5, r * 0.25, C.trunk, 4));
  }
  const crownR = R * 0.62;
  clumps.push([[0.01, height - crownR * 0.92, -0.01], crownR, C.leaf]);
  if (level >= 3) clumps.push([[-R * 0.28, height - crownR * 0.75, R * 0.2], R * 0.42, mix(C.leaf, C.leafLight, 0.45)]);
  for (const [p, rad, color] of clumps) add(lump(rad, color, p, rng, { scale: [1, 0.9, 1], rot: [0, rng() * 6, 0] }));
  if (level >= 5) {
    // Blossom or fruit sits on the outside of the clumps, on the sides the camera sees.
    const n = [10, 13, 15, 17][level - 5];
    for (let i = 0, tries = 0; i < n && tries < 200; tries++) {
      const [p, rad] = clumps[tries % clumps.length], a = rng() * 6.283, up = blossoms ? rng() : rng() * 0.9 - 0.25, s = Math.sqrt(1 - up * up);
      const q = [p[0] + Math.sin(a) * s * rad * 0.97, p[1] + up * rad * 0.88, p[2] + Math.cos(a) * s * rad * 0.97];
      if (clumps.some(([o, or]) => o !== p && Math.hypot(q[0] - o[0], q[1] - o[1], q[2] - o[2]) < or)) continue;
      add(bead(blossoms ? 0.046 : 0.038, blossoms ? (i % 3 ? BLOSSOM : BLOSSOM_DEEP) : FRUIT, q, { rot: [rng(), rng() * 3, rng()] })); i++;
    }
  }
  if (level >= 6) {
    // Birdhouse on a stake of its own branch, front left.
    const x = -0.27, y = 0.33, z = 0.2;
    add(limb([0, y + 0.07, 0.02], [x, y - 0.005, z], 0.022, 0.014, C.trunk, 4), box(0.1, 0.1, 0.09, C.cream, [x, y, z]), gable(0.15, 0.07, 0.13, C.roofRed, [x, y + 0.1, z]),
      part(new THREE.CircleGeometry(0.022, 6), C.woodDark, [x, y + 0.055, z + 0.047]));
  }
  let swing;
  if (level >= 7) {
    const y = 0.56;
    add(limb([0, y - 0.08, 0], [0.4, y + 0.015, 0.2], 0.035, 0.018, C.trunk, 5));
    swing = liveGroup(...[-0.065, 0.065].map(x => box(0.012, 0.36, 0.012, C.sand, [x, -0.36, 0])), box(0.18, 0.022, 0.08, C.roofRed, [0, -0.375, 0]));
    swing.position.set(0.27, y, 0.14); swing.rotation.y = -0.46; add(swing);
  }
  if (level >= 8) add(part(new THREE.ShapeGeometry(heartShape(0.12), 3), C.heart, [0.005, 0.27, 0.095], { rot: [-0.12, 0, 0] }));
  const root = group(tree);
  return windy(root, tree, seed, rng, 0.016, swing && (s => { swing.rotation.x = Math.sin(s * 1.5) * 0.22; }));
}

function pine(add, x, z, h, r, tiers, rng, shades) {
  const foot = h * 0.16, turn = rng() * 6, step = (h - foot) / (tiers + 0.55);
  add(cyl(r * 0.13, r * 0.2, foot + 0.06, C.woodDark, [x, -0.01, z], { sides: 6 }));
  const rims = [];
  for (let i = 0; i < tiers; i++) {
    const k = i / tiers, tr = r * (1 - k * 0.72), y = foot + step * i, th = i === tiers - 1 ? h - y : step * 1.75;
    add(tier(tr, th, mix(shades[0], shades[1], k), [x, y, z], turn + i * 0.45, 6)); rims.push([tr, y, th]);
  }
  return rims;
}
function Conifer(level, seed) {
  const rng = rngFrom(seed), trees = liveGroup(), add = (...p) => trees.add(...p);
  const h = [0.7, 0.84, 0.98, 1.06, 1.16, 1.26, 1.36, 1.44][level - 1], shades = [C.pine, C.pineLight], flip = seed % 2 ? 1 : -1;
  const at = level < 4 ? [0, 0] : level < 6 ? [0.12 * flip, -0.08] : [0.04 * flip, -0.14];
  const r = level < 4 ? 0.23 + level * 0.035 : 0.32, stand = [[...at, h, r, level < 3 ? 3 : level < 6 ? 4 : 5]];
  if (level >= 4) stand.push([-0.25 * flip, 0.17, h * 0.62, 0.215, 3]);
  if (level >= 6) stand.push([0.27 * flip, 0.21, h * (level >= 7 ? 0.5 : 0.42), 0.195, 3]);
  stand.forEach(([x, z, th, tr, n], i) => {
    const rims = pine(add, x, z, th, tr, n, rng, i ? [mix(C.pine, C.pineLight, 0.35), mix(C.pineLight, C.leaf, 0.3)] : shades);
    if (level >= 5) rims.slice(0, -1).forEach(([rr, y], j) => { // cones hang under the hems
      for (let k = 0; k < (i ? 2 : 3); k++) {
        const a = k * 2.1 + j * 1.3 + i - 0.8;
        add(bead(0.034, C.wood, [x + Math.sin(a) * rr * 0.84, y + 0.015, z + Math.cos(a) * rr * 0.84], { scale: [0.8, 1.35, 0.8] }));
      }
    });
    if (level >= 7 && (i === 0 || level === 8)) { // a warm light string winding up the tree
      const count = i ? 9 : level === 8 ? 24 : 18, foot = rims[0][1], span = th * 0.94 - foot - 0.06;
      for (let k = 0; k < count; k++) {
        const y = foot + 0.05 + span * k / count, a = k * 0.85;
        let rad = 0;
        for (const [rr, ry, rh] of rims) if (y >= ry && y < ry + rh) rad = Math.max(rad, rr * (1 - (y - ry) / rh));
        add(bead(0.021, glow, [x + Math.sin(a) * (rad + 0.004), y, z + Math.cos(a) * (rad + 0.004)]));
      }
    }
  });
  if (level === 8) { // gold star
    const star = new THREE.Shape(Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5, q = i % 2 ? 0.032 : 0.075; return new THREE.Vector2(Math.sin(a) * q, Math.cos(a) * q); }));
    const s = new THREE.ExtrudeGeometry(star, { depth: 0.025, bevelEnabled: false }); s.translate(0, 0, -0.0125);
    add(part(s, C.gold, [at[0], h + 0.035, at[1]]));
  }
  return windy(group(trees), trees, seed, rng, 0.014);
}

function Wheat(level, seed) {
  const rng = rngFrom(seed), g = (level - 1) / 7, still = group(), field = liveGroup();
  const rows = 5, each = [6, 8, 11, 13, 15, 16, 18, 19][level - 1], tall = lerp(0.11, 0.42, g);
  const gold = level === 1 ? SPROUT : level === 2 ? UNRIPE : C.wheat, stem = level === 1 ? C.leaf : level === 2 ? SPROUT : C.wheatDark;
  still.add(box(0.95, 0.03, 0.95, mix(C.soil, C.woodDark, 0.45), [0, 0, 0]));
  const scarecrow = level >= 5, bale = level >= 7;
  for (let i = 0; i < rows; i++) {
    const x = (i - 2) * 0.192;
    still.add(gable(0.16, 0.05, 0.9, C.soil, [x, 0.028, 0]));
    for (let j = 0; j < each; j++) { // each tuft: stalks fanning up from the soil, then a pointed ear
      const z = lerp(-0.42, 0.42, j / (each - 1)) + (rng() - 0.5) * 0.02;
      if (bale && i > 2 && z > 0.12) continue;
      if (scarecrow && i === 2 && Math.abs(z) < 0.06) continue;
      const h = tall * (0.88 + rng() * 0.28), px = x + (j % 2 ? 1 : -1) * lerp(0.012, 0.032, g) + (rng() - 0.5) * 0.02, w = lerp(0.028, 0.043, g), eh = lerp(0.06, 0.12, g);
      const turn = { rot: [0, rng() * 2, 0] };
      field.add(part(new THREE.CylinderGeometry(w, 0, h, 3, 1, true), stem, [px, 0.055 + h / 2, z], turn));
      field.add(part(new THREE.ConeGeometry(w, eh, 3, 1, true), j % 3 ? gold : mix(gold, C.cream, 0.35), [px, 0.055 + h + eh / 2 - 0.002, z], turn));
    }
  }
  if (scarecrow) {
    const y = tall + 0.02;
    still.add(cyl(0.014, 0.014, y + 0.1, C.woodDark, [0, 0, 0], { sides: 4 }), box(0.34, 0.022, 0.022, C.wood, [0, y + 0.13, 0]),
      cyl(0.045, 0.075, 0.15, C.roofTeal, [0, y + 0.02, 0], { sides: 6 }), box(0.27, 0.05, 0.055, C.roofTeal, [0, y + 0.115, 0]),
      ball(0.055, C.cream, [0, y + 0.22, 0], { detail: 0 }), cyl(0.09, 0.09, 0.014, STRAW, [0, y + 0.25, 0], { sides: 7 }), cone(0.052, 0.08, STRAW, [0, y + 0.26, 0], { sides: 6 }),
      box(0.05, 0.02, 0.02, C.roofRed, [0, y + 0.165, 0.055]));
  }
  if (level >= 4) { // rail fence along the back and the left, from level 6 all round but the front
    const e = 0.465, h = 0.2;
    for (const [x, z] of [[-e, -e], [0, -e], [e, -e], [-e, 0], [-e, e]]) still.add(box(0.035, h + 0.03, 0.035, C.woodLight, [x, 0, z]));
    if (level >= 6) for (const z of [0, e]) still.add(box(0.035, h + 0.03, 0.035, C.woodLight, [e, 0, z]));
    for (const y of [0.09, 0.165]) still.add(box(0.93, 0.024, 0.014, C.woodLight, [0, y, -e]), ...(level >= 6 ? [-e, e] : [-e]).map(x => box(0.014, 0.024, 0.93, C.woodLight, [x, y, 0])));
  }
  if (bale) {
    still.add(part(new THREE.CylinderGeometry(0.115, 0.115, 0.17, 9), STRAW, [0.27, 0.15, 0.3], { rot: [Math.PI / 2, 0, 0.5] }));
    if (level === 8) { // a second bale on top, tied with a ribbon, and pennants on the fence
      still.add(part(new THREE.CylinderGeometry(0.105, 0.105, 0.16, 9), C.wheat, [0.27, 0.35, 0.3], { rot: [Math.PI / 2, 0, 0.9] }));
      for (const [y, q, a] of [[0.15, 0.12, 0.5], [0.35, 0.11, 0.9]]) still.add(part(new THREE.CylinderGeometry(q, q, 0.05, 9, 1, true), C.roofRed, [0.27, y, 0.3], { rot: [Math.PI / 2, 0, a] }));
      for (const x of [-0.465, 0, 0.465]) still.add(cyl(0.01, 0.012, 0.62, C.woodDark, [x, 0, -0.465], { sides: 5 }), prism([[0, 0], [0.13, -0.045], [0, -0.09]], 0.012, x ? C.heart : C.gold, [Math.min(x, 0.34), 0.62, -0.465]));
    }
  }
  return windy(group(still, field), field, seed, rng, 0.05);
}
export const models = { Tree, Conifer, Wheat };

// ---------- wild scenery ----------
const finish = (root, rng, o) => paint(bake(root), rng, o);

function rock(seed) {
  const rng = rngFrom(seed), s = 0.16 + rng() * 0.12, tone = [C.stone, C.stoneDark, C.stoneLight][Math.floor(rng() * 3)];
  const root = group(lump(s, tone, [0, s * 0.45, 0], rng, { rough: 0.16, scale: [1.15, 0.8, 0.95], rot: [0, rng() * 6, 0] }));
  for (let i = 0, n = 1 + Math.floor(rng() * 2.5); i < n; i++) {
    const a = rng() * 6.283, q = s * (0.35 + rng() * 0.2);
    root.add(lump(q, mix(tone, C.stone, 0.5), [Math.sin(a) * s * 1.2, q * 0.45, Math.cos(a) * s * 1.2], rng, { detail: 0, rough: 0.2 }));
  }
  return finish(root, rng);
}
function bush(seed) {
  const rng = rngFrom(seed), root = group(), s = 0.13 + rng() * 0.05, turn = rng() * 6;
  [[0, 0, 1.15, C.leaf], [1, 0, 0.85, C.leafDark], [-0.7, 0.75, 0.75, C.leafLight]].forEach(([x, z, k, color]) =>
    root.add(lump(s * k, color, [x * s * 1.05, s * k * 0.65, z * s * 1.05], rng, { scale: [1, 0.88, 1] })));
  if (rng() < 0.45) for (let i = 0; i < 7; i++) { const a = i * 2.4, up = 0.35 + rng() * 0.5, q = Math.sqrt(1 - up * up) * s * 1.13; root.add(bead(0.022, seed % 2 ? C.heart : BLOSSOM, [Math.sin(a) * q, s * 0.75 + up * s * 1.02, Math.cos(a) * q])); }
  root.rotation.y = turn;
  return finish(group(root), rng);
}
function blades(root, rng, n, spread, h) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + rng(), d = Math.sqrt(i / n) * spread, bh = h * (0.7 + rng() * 0.5), lean = 0.25 + d * 3;
    const m = part(new THREE.ConeGeometry(0.016, bh, 3, 1, true), [C.leaf, C.leafLight, C.leafDark][i % 3], [Math.sin(a) * (d + bh * lean * 0.4), bh * 0.46, Math.cos(a) * (d + bh * lean * 0.4)]);
    m.quaternion.setFromUnitVectors(V(0, 1, 0), V(Math.sin(a) * lean, 1, Math.cos(a) * lean).normalize());
    root.add(m);
  }
}
function grass(seed) {
  const rng = rngFrom(seed), root = group();
  blades(root, rng, 9 + Math.floor(rng() * 5), 0.06, 0.15);
  return finish(root, rng);
}
function flowers(seed) {
  const rng = rngFrom(seed), root = group(), petals = [C.heart, BLOSSOM, C.cream, '#b98be0', C.gold][Math.floor(rng() * 5)];
  blades(root, rng, 5, 0.08, 0.1);
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4 + rng() * 0.6, d = 0.03 + Math.sqrt(i / 5) * 0.13, h = 0.1 + rng() * 0.08, x = Math.sin(a) * d, z = Math.cos(a) * d;
    root.add(part(new THREE.ConeGeometry(0.008, h, 3, 1, true), C.leafDark, [x, h / 2, z]),
      part(new THREE.ConeGeometry(0.04, 0.03, 5, 1, true), petals, [x, h, z], { rot: [Math.PI + 0.3, a, 0] }), // open cup
      part(new THREE.ConeGeometry(0.04, 0.022, 5, 1, true), petals, [x, h + 0.018, z], { rot: [0.3, a, 0] }),
      bead(0.014, petals === C.gold ? C.woodDark : C.gold, [x, h + 0.03, z + 0.004], { scale: [1, 0.7, 1] }));
  }
  return finish(root, rng, { top: 0.08 });
}
function wildTree(seed) {
  const rng = rngFrom(seed), h = 0.75 + rng() * 0.4, r = h * 0.29, autumn = rng();
  const [a, b] = autumn < 0.12 ? ['#e79a4a', '#f0b95c'] : autumn < 0.24 ? [BLOSSOM_DEEP, BLOSSOM] : autumn < 0.6 ? [C.leafDark, C.leaf] : [C.leaf, C.leafLight];
  const t = rng() * 6.283, x = Math.sin(t) * r * 0.45, z = Math.cos(t) * r * 0.45;
  return finish(group(limb([0, -0.02, 0], [0, h * 0.5, 0], h * 0.06, h * 0.035, C.trunk, 6),
    lump(r, a, [x, h * 0.5, z], rng), lump(r * 0.82, b, [-x * 0.7, h - r * 0.8, -z * 0.7], rng)), rng);
}
function wildPine(seed) {
  const rng = rngFrom(seed), root = group(), h = 0.8 + rng() * 0.6, tone = rng() * 0.6;
  pine((...p) => root.add(...p), 0, 0, h, 0.2 + h * 0.09, h > 1.1 ? 4 : 3, rng, [mix(C.pine, C.pineLight, tone * 0.5), mix(C.pineLight, C.leaf, tone * 0.4)]);
  return finish(root, rng);
}
function cloud(seed) {
  const rng = rngFrom(seed), root = group(), n = 4 + Math.floor(rng() * 2), width = 2 + rng() * 1.6;
  const puff = (x, y, z, r, color) => root.add(ball(r, color, [x, y, z], { detail: 2, smooth: true, scale: [1.08, 0.88, 1] }));
  for (let i = 0; i < n; i++) { // a flat-bottomed row, fattest in the middle
    const k = i / (n - 1) * 2 - 1, r = width * lerp(0.19, 0.1, k * k) * (0.85 + rng() * 0.3);
    puff(k * (width / 2 - r), r * 0.8 - width * 0.16, (rng() - 0.5) * width * 0.2, r, i % 2 ? '#fffaf3' : '#ffffff');
  }
  const side = rng() < 0.5 ? -1 : 1; // two heaped on top
  puff(side * width * 0.07, width * 0.09, -width * 0.03, width * 0.17, '#ffffff');
  puff(-side * width * 0.15, width * 0.03, width * 0.04, width * 0.13, '#fffaf3');
  return bake(root);
}
function bird(seed) {
  const rng = rngFrom(seed), color = ['#fff6e6', C.roofTeal, C.roofRose][Math.floor(rng() * 3)], tip = mix(color, C.iron, 0.4);
  const root = group(ball(0.055, color, [0, 0, 0], { scale: [0.8, 0.75, 1.6] }), ball(0.04, color, [0, 0.03, 0.09], { detail: 0 }),
    cone(0.016, 0.05, C.gold, [0, 0.03, 0.12], { sides: 4, rot: [Math.PI / 2, 0, 0] }), prism([[0, 0.07], [0.04, -0.04], [0, -0.015], [-0.04, -0.04]], 0.012, tip, [0, 0.005, -0.12], { rot: [Math.PI / 2, 0, 0] }));
  const wing = (outline, s, c) => prism(s > 0 ? outline : outline.map(([x, z]) => [-x, z]), 0.012, c, [0, 0, 0], { rot: [Math.PI / 2, 0, 0] });
  const wings = [1, -1].map(s => {
    const w = liveGroup(wing([[0, 0.05], [0.1, 0.045], [0.1, -0.035], [0, -0.05]], s, color), wing([[0.1, 0.045], [0.21, -0.055], [0.1, -0.035]], s, tip));
    w.position.set(s * 0.025, 0.02, 0.005); root.add(w); return w;
  });
  bake(root);
  const phase = rng() * 6.283;
  root.userData.tick = t => { const f = Math.sin(t * 11 + phase) * 0.7 + 0.1; wings[0].rotation.z = f; wings[1].rotation.z = -f; };
  return root;
}
export const scenery = { rock, bush, grass, flowers, wildTree, wildPine, cloud, bird };

// Shared with models/realm.js
export { limb, lump, bead, windy };
