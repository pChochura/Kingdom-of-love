// Workshops and everything around the animals: Pasture, Carpenter, Weaver, ShepherdHut, Stable, and the cart that brings the goods.
import * as THREE from 'three';
import { PALETTE as P, glow, metal, water, rngFrom, bake, part, box, cyl, cone, ball, prism } from '../kit.js';
import { mix, dark, group, at, live, shingles, cabin, pane, door, chimney, bush, lantern, heart, beam, flag, finish } from './buildings.js';
import { fleece, sheepHead, sheep } from './isles.js';

const { PI } = Math;

// ---------- the horse and its cart ----------
/** Neck and head of a horse looking towards +z, the root of the neck at the origin. */
const horseHead = (coat, mane) => group(
  part(new THREE.BoxGeometry(0.042, 0.12, 0.055), coat, [0, 0.045, 0.022], { rot: [0.5, 0, 0] }),
  part(new THREE.BoxGeometry(0.04, 0.045, 0.1), coat, [0, 0.098, 0.078], { rot: [0.45, 0, 0] }),
  part(new THREE.BoxGeometry(0.043, 0.036, 0.03), dark(coat, 0.35), [0, 0.078, 0.12], { rot: [0.45, 0, 0] }),
  part(new THREE.BoxGeometry(0.016, 0.14, 0.022), mane, [0, 0.065, -0.008], { rot: [0.5, 0, 0] }),
  part(new THREE.BoxGeometry(0.046, 0.011, 0.013), '#241a18', [0, 0.112, 0.074], { rot: [0.45, 0, 0] }), // both eyes
  ...[-1, 1].map(s => part(new THREE.ConeGeometry(0.013, 0.046, 4), coat, [s * 0.016, 0.143, 0.046])));
/** Horse standing on the ground, about as high as a person at the ears. */
const horse = (pos, ry, coat = '#9a5b34', mane = '#4a2c1e') => at(pos, ry,
  ...[-1, 1].flatMap(s => [-1, 1].map(e => box(0.022, 0.1, 0.024, dark(coat, 0.25), [s * 0.026, 0, e * 0.066]))),
  part(new THREE.CylinderGeometry(0.043, 0.047, 0.19, 7), coat, [0, 0.132, 0], { rot: [PI / 2, 0, 0] }),
  part(new THREE.BoxGeometry(0.018, 0.1, 0.018), mane, [0, 0.11, -0.104], { rot: [0.25, 0, 0] }),
  at([0, 0.145, 0.075], 0, horseHead(coat, mane)));

/** Where the load stands on the cart: the middle of its floor. */
export const CART_LOAD = [0, 0.093, -0.135];
/** A small horse and cart facing +z, its middle on the ground at the origin. 0.6 long, 0.2 wide. */
export function buildCart() {
  const [, y, z] = CART_LOAD, wheel = (x, dz) => [part(new THREE.CylinderGeometry(0.05, 0.05, 0.016, 8), P.woodDark, [x, 0.05, z + dz], { rot: [0, 0, PI / 2] }), part(new THREE.CylinderGeometry(0.018, 0.018, 0.024, 6), P.gold, [x, 0.05, z + dz], { rot: [0, 0, PI / 2] })];
  return bake(group(horse([0, 0, 0.17], 0), box(0.15, 0.018, 0.27, P.woodLight, [0, y - 0.018, z]),
    ...[-1, 1].flatMap(s => [box(0.014, 0.04, 0.27, P.wood, [s * 0.075, y - 0.012, z]), ...wheel(s * 0.094, 0.078), ...wheel(s * 0.094, -0.078), beam([s * 0.055, 0.085, 0], [s * 0.052, 0.12, 0.22], 0.01, P.woodDark)]),
    box(0.15, 0.04, 0.014, P.wood, [0, y - 0.012, z + 0.13]), box(0.098, 0.022, 0.026, P.roofRed, [0, 0.166, 0.235])));
}

// ---------- shared pieces ----------
const CUT = '#efd09a', SMOKED = '#e0962f', STRAW = '#e5b95c', GRASS = '#8cc257';
const crate = (pos, s, ry = 0) => at(pos, ry, box(s, s, s, P.woodLight), box(s + 0.01, s * 0.16, s + 0.01, P.woodDark, [0, s * 0.03, 0]), box(s + 0.01, s * 0.16, s + 0.01, P.woodDark, [0, s * 0.81, 0]));
const bale = (pos, ry = 0) => at(pos, ry, box(0.15, 0.09, 0.1, STRAW), ...[-1, 1].map(s => box(0.012, 0.094, 0.104, P.wheatDark, [s * 0.04, -0.001, 0])));

// ---------- Pasture ----------
/** Sheep with its nose in the grass. */
const grazing = (pos, ry, head = sheepHead()) => { head.position.set(0, 0.085, 0.03); head.rotation.x = 0.75; const g = at(pos, ry, fleece(), head); g.scale.setScalar(1.45); return g; };
function Pasture(level, seed) {
  const r = rngFrom(seed), root = group(), ticks = [], kind = seed % 4, R = 0.455, flip = kind % 2 ? -1 : 1;
  root.add(box(0.97, 0.014, 0.97, GRASS));
  // shorter and longer grass, so that it is a meadow and not a carpet
  for (let i = 0; i < 6; i++) root.add(cyl(0.08 + r() * 0.05, 0.1 + r() * 0.05, 0.006, i % 2 ? P.leafLight : '#7cb54c', [(r() - 0.5) * 0.66, 0.014, (r() - 0.5) * 0.66], { sides: 7 }));
  for (let i = 0; i < 9; i++) { const x = (r() - 0.5) * 0.8, z = (r() - 0.5) * 0.8; root.add(cone(0.016, 0.055, P.leafDark, [x, 0.012, z], { sides: 4 }), cone(0.013, 0.042, P.leaf, [x + 0.02, 0.012, z + 0.01], { sides: 4 })); }
  // a fence of two rails all the way round, with a gate that stands open
  const side = kind % 4 * PI / 2;
  for (let q = 0; q < 4; q++) {
    const open = q === 0, g = at([0, 0, 0], side + q * PI / 2);
    for (let i = 0; i < 4; i++) g.add(box(0.03, 0.14, 0.03, P.wood, [-R + i * R * 2 / 3, 0, R]));
    for (const y of [0.055, 0.105]) if (open) for (const s of [-1, 1]) g.add(box(R * 2 / 3, 0.018, 0.014, P.woodLight, [s * R * 2 / 3, y, R])); else g.add(box(R * 2, 0.018, 0.014, P.woodLight, [0, y, R]));
    if (open) g.add(at([-R / 3, 0, R], 0.95, box(0.27, 0.018, 0.014, P.cream, [0.14, 0.045, 0]), box(0.27, 0.018, 0.014, P.cream, [0.14, 0.11, 0]), beam([0.02, 0.05, 0], [0.26, 0.12, 0], 0.012, P.cream), box(0.018, 0.12, 0.018, P.cream, [0.27, 0.02, 0])));
    root.add(g);
  }
  const tx = -0.24 * flip, tz = kind > 1 ? 0.24 : -0.26;
  root.add(at([tx, 0.012, tz], 0.2 * flip, box(0.26, 0.075, 0.12, P.woodDark), box(0.22, 0.02, 0.085, water, [0, 0.062, 0]), ...[-1, 1].map(s => box(0.03, 0.09, 0.14, P.wood, [s * 0.12, 0, 0]))));
  const head = sheepHead(); head.userData.live = true;
  root.add(grazing([0.15 * flip, 0.012, tz * -0.75], 2.4 * flip, head), grazing([0.13 * flip, 0.012, tz * 0.6], -0.7 * flip));
  const phase = r() * 6; ticks.push(t => { head.rotation.x = 0.75 - Math.max(0, Math.sin(t * 0.5 + phase) - 0.6) * 1.6; });
  // one thing of its own for each of the four
  const cx = -0.27 * flip, cz = -tz;
  if (kind === 0) root.add(ball(0.06, P.stone, [cx, 0.03, cz], { detail: 0 }), ball(0.04, P.stoneLight, [cx + 0.07, 0.02, cz + 0.03], { detail: 0 }));
  else if (kind === 1) root.add(bush([cx, 0.01, cz], 0.075));
  else if (kind === 2) root.add(cyl(0.05, 0.06, 0.06, P.trunk, [cx, 0.01, cz], { sides: 7 }), cyl(0.042, 0.042, 0.006, CUT, [cx, 0.07, cz], { sides: 7 }));
  else root.add(cone(0.075, 0.15, STRAW, [cx, 0.01, cz], { sides: 8 }), box(0.012, 0.18, 0.012, P.woodDark, [cx, 0.01, cz]));
  return finish(root, ticks);
}

// ---------- Carpenter ----------
/** Chair looking towards +z. */
const chair = (pos, ry, color) => at(pos, ry, ...[-1, 1].flatMap(s => [box(0.018, 0.09, 0.018, dark(color), [s * 0.045, 0, 0.045]), box(0.018, 0.21, 0.018, dark(color), [s * 0.045, 0, -0.045])]),
  box(0.115, 0.02, 0.115, color, [0, 0.085, 0]), box(0.09, 0.03, 0.012, color, [0, 0.13, -0.046]), box(0.09, 0.03, 0.012, color, [0, 0.175, -0.046]));
const table = (pos, w, d, color) => at(pos, 0, box(w, 0.022, d, color, [0, 0.13, 0]), ...[-1, 1].flatMap(s => [-1, 1].map(e => box(0.024, 0.13, 0.024, dark(color), [s * (w / 2 - 0.025), 0, e * (d / 2 - 0.025)]))));
const wardrobe = (pos, ry, color) => at(pos, ry, box(0.2, 0.31, 0.12, color, [0, 0.02, 0]), box(0.23, 0.025, 0.145, dark(color), [0, 0.33, 0]), box(0.22, 0.025, 0.135, dark(color)),
  ...[-1, 1].flatMap(s => [box(0.078, 0.25, 0.012, mix(color, P.cream, 0.35), [s * 0.046, 0.05, 0.06]), ball(0.01, P.gold, [s * 0.014, 0.17, 0.071], { detail: 0 })]), heart(0.06, 0.02, P.heart, [0, 0.375, 0.05]));
/** Rocks around the line where it touches the ground. */
const cradle = color => group(prism([[-0.05, 0], [0.05, 0], [0.072, 0.085], [-0.072, 0.085]], 0.19, color, [0, 0.03, 0]), box(0.115, 0.012, 0.165, P.cream, [0, 0.108, 0.01]), box(0.12, 0.014, 0.1, P.roofRose, [0, 0.112, 0.04]),
  box(0.145, 0.1, 0.016, dark(color), [0, 0.09, -0.095]), ...[-1, 1].map(e => prism([[-0.085, 0.03], [-0.04, 0.005], [0.04, 0.005], [0.085, 0.03], [0.05, 0.035], [-0.05, 0.035]], 0.016, dark(color), [0, 0, e * 0.07])));
function Carpenter(level, seed) {
  const r = rngFrom(seed), root = group(), ticks = [], roof = mix('#cf7440', '#d98a45', r()), paint = [P.roofTeal, '#d9a441', P.roofRed];
  root.add(box(0.94, 0.012, 0.92, '#e2c899'));
  // workshop: plastered at the back and the sides, open to the front
  const w = level === 1 ? 0.5 : 0.56, x = -0.46 + w / 2, z = -0.25, d = 0.34, h = 0.3, f = z + d / 2, up = level >= 3 ? 0.2 : 0;
  root.add(box(w, h, 0.03, P.cream, [x, 0, z - d / 2 + 0.015]), ...[-1, 1].map(s => box(0.03, h, d, P.cream, [x + s * (w / 2 - 0.015), 0, z])), box(w - 0.04, 0.02, d - 0.03, P.woodLight, [x, 0.01, z]), box(w - 0.05, h - 0.02, 0.02, P.woodDark, [x, 0.01, z - d / 2 + 0.04]));
  for (const s of [-1, 0, 1]) root.add(box(0.032, h, 0.032, P.wood, [x + s * (w / 2 - 0.014), 0, f]));
  root.add(box(w + 0.02, 0.035, 0.036, P.wood, [x, h - 0.03, f]), at([x, h, z], PI / 2, cabin(d, 0.02 + up, 0.17, w, P.cream, roof)));
  if (up) for (const s of [-1, 1]) root.add(pane([x + s * 0.14, h + 0.11, f], 0.09, 0.09, { shutters: P.roofTeal }));
  // planks lean on the wall inside
  for (let i = 0; i < 4; i++) root.add(box(0.045, 0.24, 0.014, i % 2 ? CUT : P.woodLight, [x - w * 0.32 + i * 0.055, 0.02, z + 0.02], { rot: [-0.2, 0, 0] }));
  // workbench in front, with a vice, a plane and curly shavings
  root.add(at([-0.2, 0.01, 0.06], 0, box(0.4, 0.035, 0.13, CUT, [0, 0.13, 0]), box(0.34, 0.02, 0.09, P.wood, [0, 0.045, 0]), ...[-1, 1].flatMap(s => [-1, 1].map(e => box(0.03, 0.13, 0.03, P.woodDark, [s * 0.16, 0, e * 0.045]))),
    box(0.3, 0.018, 0.05, P.woodLight, [0.03, 0.165, 0]), box(0.075, 0.03, 0.03, P.roofRed, [0.04, 0.183, 0]), box(0.05, 0.05, 0.04, P.iron, [-0.18, 0.13, 0.07]),
    ...[0, 1, 2, 3].map(i => part(new THREE.TorusGeometry(0.018, 0.006, 3, 6), CUT, [-0.08 + i * 0.07, 0.01, 0.1 + (i % 2) * 0.03], { rot: [PI / 2, 0, i] }))));
  // finished furniture for everybody to see
  const tx = level === 1 ? 0.24 : 0.2;
  root.add(table([tx, 0.012, 0.31], 0.21, 0.15, '#b5733d'), chair([tx - 0.19, 0.012, 0.32], PI / 2, paint[seed % 3]), at([tx, 0.164, 0.31], 0, cyl(0.022, 0.016, 0.035, P.cream, [0, 0, 0], { sides: 7 }), ball(0.026, P.heart, [0, 0.05, 0], { detail: 0 })));
  if (level === 1) root.add(chair([0.3, 0.012, 0.02], 0.3, paint[(seed + 1) % 3]));
  else root.add(chair([tx + 0.19, 0.012, 0.31], -PI / 2, paint[(seed + 1) % 3]), wardrobe([0.26, 0.012, 0.03], -0.12, '#8f5230'), at([0.33, 0.012, -0.27], 0, ...Array.from({ length: 4 + level }, (_, j) => box(0.2 - (j % 2) * 0.012, 0.024, 0.3, j % 2 ? CUT : P.woodLight, [0, j * 0.029, 0]))));
  if (level >= 3) {
    const rocker = live([-0.3, 0.012, 0.34], cradle('#c98f55')); rocker.rotation.y = 0.5; rocker.rotation.order = 'YXZ'; root.add(rocker); const phase = r() * 6; ticks.push(t => { rocker.rotation.z = Math.sin(t * 1.4 + phase) * 0.11; });
    root.add(chimney([x - w * 0.3, h + up + 0.08, z - 0.06], 0.22));
  }
  if (level >= 4) { // a show room across the yard, and a golden chair above it
    root.add(at([0.31, 0, -0.25], 0, cabin(0.28, 0.42, 0.17, 0.36, P.cream, roof)), box(0.29, 0.026, 0.02, P.wood, [0.31, 0.27, -0.068]), pane([0.31, 0.14, -0.07], 0.17, 0.15, { frame: P.wood }), pane([0.31, 0.37, -0.07], 0.1, 0.09, { flowers: [P.heart, '#ffd15c'] }), at([0.31, 0.6, -0.14], 0, chair([0, 0, 0], 0, P.gold)));
    flag(root, [x, h + up + 0.18, z], 0.24, P.heart, ticks);
  }
  return finish(root, ticks);
}

// ---------- Weaver ----------
const DYES = [P.heart, P.roofTeal, '#f0b63a', '#8a5bb0', '#4f8fd0', '#f7efe0'];
/** Cloth hanging from y = 0, with a stripe near its hem. */
const cloth = (w, h, color) => group(box(w, h, 0.012, color, [0, -h, 0]), box(w + 0.002, h * 0.12, 0.016, color === DYES[5] ? P.heart : P.cream, [0, -h * 0.84, 0]), box(w + 0.01, 0.016, 0.02, dark(color, 0.15), [0, -0.012, 0]));
/** Two poles and a line full of cloth, along x. */
function line(root, [x, z], len, count, first, ticks) {
  const y = 0.33, w = len / count - 0.025;
  for (const s of [-1, 1]) root.add(box(0.024, y + 0.03, 0.024, P.woodDark, [x + s * len / 2, 0, z]), box(0.024, 0.02, 0.09, P.woodDark, [x + s * len / 2, y, z]));
  root.add(box(len, 0.008, 0.008, P.cream, [x, y, z]));
  for (let i = 0; i < count; i++) {
    const at0 = [x + ((i + 0.5) / count - 0.5) * len, y + 0.006, z], c = cloth(w, 0.21 + (i % 2) * 0.03, DYES[(first + i) % 6]);
    if (ticks && i === count - 1) { const l = live(at0, c); root.add(l); ticks.push(t => { l.rotation.x = Math.sin(t * 1.3 + first) * 0.16 + 0.05; }); } else root.add(at(at0, 0, c));
  }
}
const basket = (pos, colors) => at(pos, 0, cyl(0.07, 0.052, 0.07, P.woodLight, [0, 0, 0], { sides: 9 }), cyl(0.074, 0.074, 0.014, P.wood, [0, 0.06, 0], { sides: 9 }), ...[0, 1, 2].map(i => ball(0.036, colors[i % colors.length], [Math.cos(i * 2.1) * 0.032, 0.085, Math.sin(i * 2.1) * 0.032])));
/** Upright loom with half a cloth on it, front towards +z. */
const loom = (pos, ry, color) => at(pos, ry, ...[-1, 1].flatMap(s => [box(0.03, 0.32, 0.03, P.wood, [s * 0.12, 0, 0]), box(0.032, 0.022, 0.15, P.woodDark, [s * 0.12, 0, 0])]), box(0.29, 0.03, 0.036, P.wood, [0, 0.3, 0]), box(0.27, 0.028, 0.034, P.wood, [0, 0.05, 0]),
  ...Array.from({ length: 7 }, (_, i) => box(0.007, 0.24, 0.007, P.cream, [-0.09 + i * 0.03, 0.07, 0])), box(0.2, 0.12, 0.014, color, [0, 0.07, 0.002]), box(0.202, 0.022, 0.018, P.cream, [0, 0.11, 0.002]), box(0.25, 0.018, 0.03, P.woodDark, [0, 0.2, 0.01]));
function Weaver(level, seed) {
  const r = rngFrom(seed), root = group(), ticks = [], roof = level === 1 ? P.thatch : mix(P.roofPlum, '#9a5a9e', r() * 0.6), wall = mix('#cfdcec', P.cream, r() * 0.35), first = seed % 6;
  const w = [0.42, 0.46, 0.5, 0.5][level - 1], h = level >= 3 ? 0.44 : 0.25, d = 0.34, x = -0.45 + w / 2, z = -0.26, f = z + d / 2;
  root.add(box(w + 0.03, 0.04, d + 0.03, P.stone, [x, 0, z]), at([x, 0.02, z], PI / 2, cabin(d, h, 0.2, w, wall, roof)), door([x - w * 0.24, 0.03, f], 0.1, 0.18, P.roofPlum), pane([x + w * 0.2, 0.16, f], 0.11, 0.1, { shutters: P.roofPlum }), at([x + w / 2, 0.16, z], PI / 2, pane([0, 0, 0], 0.09, 0.09)));
  if (level >= 2) root.add(chimney([x - w * 0.28, h + 0.08, z - 0.06], 0.24));
  if (level >= 3) root.add(box(w + 0.012, 0.026, 0.024, P.wood, [x, 0.27, f]), ...[-1, 1].map(s => pane([x + s * w * 0.22, 0.375, f], 0.09, 0.09, { flowers: [P.heart, '#ffd15c'] })));
  // coloured cloth on lines, more with every level
  line(root, [-0.02, 0.38], 0.84, 3 + Math.min(level, 2), first, ticks);
  if (level >= 2) line(root, [level >= 3 ? 0 : 0.1, 0.17], level >= 3 ? 0.8 : 0.6, level >= 3 ? 5 : 3, first + 2);
  root.add(loom([0.28, 0.005, -0.12], -0.15, DYES[(first + 1) % 5]), basket([0.12, 0, 0.02], ['#f7efe0', '#ede0c6']));
  if (level >= 2) root.add(basket([0.4, 0, 0], [DYES[0], DYES[2], DYES[4]]));
  if (level >= 3) for (let i = 0; i < level - 1; i++) root.add(cyl(0.06, 0.055, 0.09, P.wood, [0.14 + i * 0.14, 0, -0.38], { sides: 9 }), cyl(0.05, 0.05, 0.01, DYES[(first + i) % 5], [0.14 + i * 0.14, 0.086, -0.38], { sides: 9 }));
  if (level >= 4) { // drying tower: long cloths hang from its gallery
    const tx = 0.12, tz = -0.24, y = 0.74;
    root.add(box(0.17, y, 0.17, wall, [tx, 0, tz]), box(0.26, 0.026, 0.26, P.wood, [tx, y - 0.02, tz]), at([tx, y, tz], 0, cabin(0.2, 0.1, 0.17, 0.2, wall, roof, { rows: 2 })), pane([tx, y + 0.07, tz + 0.1], 0.08, 0.07));
    for (const a of [0, PI / 2, PI, -PI / 2]) root.add(at([tx, 0, tz], a, ...[-1, 1].map(s => at([s * 0.06, y - 0.015, 0.125], 0, cloth(0.1, 0.36, DYES[(first + (s > 0 ? 0 : 2) + Math.round(a) + 6) % 5])))));
    flag(root, [x - 0.05, h + 0.2, z], 0.24, P.heart, ticks);
  }
  return finish(root, ticks);
}

// ---------- ShepherdHut ----------
/** Smoked cheese in the shape of a spindle, lying along x. */
const oscypek = (pos, s = 1, ry = 0) => { // open tubes, as nobody can look inside
  const tube = (a, b, len, x, color) => part(new THREE.CylinderGeometry(a * s, b * s, len * s, 8, 1, true), color, [x * s, 0, 0], { rot: [0, 0, -PI / 2] });
  return at(pos, ry, tube(0.034, 0.034, 0.045, 0, SMOKED), tube(0.007, 0.034, 0.05, 0.047, '#eeb04a'), tube(0.034, 0.007, 0.05, -0.047, '#eeb04a'), ...[-1, 1].map(e => tube(0.036, 0.036, 0.009, e * 0.013, '#b96f1f')));
};
/** Log walls on a stone base under a steep roof. Ridge along z, the ends of the logs stick out at the corners. */
function logHut(w, wall, rise, d, color, roof, rocks = true) {
  const g = group(), base = 0.085, n = Math.round(wall / 0.048), step = wall / n, k = rise / (w / 2), over = 0.06, top = base + wall;
  g.add(box(w + 0.045, base, d + 0.045, P.stone));
  if (rocks) g.add(...Array.from({ length: 7 }, (_, i) => ball(0.036, i % 2 ? P.stoneLight : P.stoneDark, [(i / 6 - 0.5) * w, 0.03 + (i % 3) * 0.013, d / 2 + 0.012], { detail: 0 })), ...Array.from({ length: 5 }, (_, i) => ball(0.036, i % 2 ? P.stoneDark : P.stoneLight, [w / 2 + 0.012, 0.03 + (i % 3) * 0.013, (i / 4 - 0.5) * d], { detail: 0 })));
  g.add(prism([[-w / 2 + 0.02, base], [w / 2 - 0.02, base], [w / 2 - 0.02, top], [0, top + rise], [-w / 2 + 0.02, top]], d - 0.04, dark(color, 0.4)));
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) g.add(box(w + 0.05, step - 0.01, 0.03, i % 2 ? color : dark(color, 0.12), [0, base + i * step, s * (d / 2 - 0.015)]), box(0.03, step - 0.01, d + 0.05, i % 2 ? dark(color, 0.12) : color, [s * (w / 2 - 0.015), base + i * step + 0.006, 0]));
  // planks close the gables
  for (const s of [-1, 1]) for (let i = -2; i <= 2; i++) { const x = i * w * 0.17, y = rise * (1 - Math.abs(x) / (w / 2)) - 0.03; if (y > 0) g.add(box(w * 0.15, y, 0.02, i % 2 ? color : dark(color, 0.15), [x, top, s * (d / 2 - 0.012)])); }
  const cover = shingles(w + over * 2, rise + over * k, d + over * 2, roof, { rows: 5, t: 0.024 }); cover.position.y = top - over * k;
  return g.add(cover) && g;
}
function ShepherdHut(level, seed) {
  const r = rngFrom(seed), root = group(), ticks = [], timber = mix('#6a4128', '#7d5232', r() * 0.6), roof = mix('#8b7f78', '#7a6a60', r());
  const big = level >= 3, w = big ? 0.46 : 0.4, wall = big ? 0.24 : 0.19, rise = big ? 0.42 : 0.36, d = level === 1 ? 0.4 : 0.46, x = -0.2, z = -0.19, f = z + d / 2, ridge = 0.085 + wall + rise;
  root.add(box(0.94, 0.01, 0.92, '#93bd62'), at([x, 0, z], 0, logHut(w, wall, rise, d, timber, roof)));
  root.add(door([x - 0.07, 0.085, f + 0.004], 0.11, 0.17, '#a9713f'), box(0.16, 0.06, 0.07, P.stoneLight, [x - 0.07, 0, f + 0.045]), pane([x + 0.11, 0.2, f + 0.004], 0.08, 0.08, { frame: P.woodLight }), pane([x, 0.085 + wall + 0.11, f], 0.07, 0.07, { frame: P.woodLight }));
  // the smoke that cures the cheese comes through a vent in the ridge
  root.add(box(0.13, 0.04, 0.12, dark(roof, 0.4), [x, ridge + 0.02, z - 0.04]), at([x, ridge + 0.07, z - 0.04], 0, shingles(0.2, 0.06, 0.17, roof, { rows: 1 })));
  const puffs = [0, 1, 2].map(i => { const p = live([x, ridge, z], ball(0.05, '#ece7e2', [0, 0, 0]), ball(0.034, '#ddd7d3', [0.04, 0.015, 0.01], { detail: 0 })); root.add(p); return [p, i / 3 + r() * 0.1]; });
  const smoke = t => puffs.forEach(([p, at0]) => { const u = (t * 0.16 + at0) % 1; p.position.set(x + u * u * 0.14, ridge + 0.1 + u * 0.36, z - 0.04); p.scale.setScalar(Math.max(0.01, Math.sin(Math.PI * Math.min(1, u * 1.05 + 0.05)) * 1.15)); });
  smoke(0); ticks.push(smoke);
  // rack of golden cheeses
  const shelves = level === 1 ? 1 : level < 4 ? 2 : 3, rx = 0.23, rz = 0.29, size = 1.3;
  for (const s of [-1, 1]) root.add(box(0.026, 0.1 + shelves * 0.105, 0.026, P.woodDark, [rx + s * 0.205, 0, rz - 0.06]), box(0.026, 0.09, 0.026, P.woodDark, [rx + s * 0.205, 0, rz + 0.06]));
  for (let j = 0; j < shelves; j++) {
    const y = 0.09 + j * 0.105, sz = rz - j * 0.045;
    root.add(box(0.44, 0.016, 0.14 - j * 0.02, P.woodLight, [rx, y, sz]));
    for (let i = 0; i < 3; i++) root.add(oscypek([rx + (i - 1) * 0.135, y + 0.016 + 0.034 * size, sz + 0.012], size, PI / 2 - 0.35));
  }
  if (level >= 2) root.add(sheep([0.33, 0.008, -0.02], -0.6));
  if (level >= 3) root.add(...[0, 2.1, 4.2].map(a => beam([-0.26 + Math.cos(a) * 0.09, 0, 0.33 + Math.sin(a) * 0.09], [-0.26, 0.24, 0.33], 0.014, P.woodDark)), ball(0.052, P.iron, [-0.26, 0.11, 0.33], { scale: [1, 0.85, 1] }), cyl(0.045, 0.045, 0.008, P.cream, [-0.26, 0.135, 0.33], { sides: 8 }), cone(0.04, 0.06, glow, [-0.26, 0.01, 0.33], { sides: 5 }));
  if (level === 3) root.add(sheep([0.21, 0.008, -0.13], 0.5));
  const spruce = (px, pz, s) => at([px, 0, pz], 0, cyl(0.016, 0.02, 0.08, P.trunk, [0, 0, 0], { sides: 5 }), ...[0, 1, 2].map(i => cone((0.1 - i * 0.024) * s, 0.15 * s, i % 2 ? P.pineLight : P.pine, [0, 0.06 + i * 0.09 * s, 0], { sides: 7 })));
  root.add(spruce(0.36, -0.34, level >= 4 ? 1.25 : 1));
  if (level >= 4) { // a smoke house of its own, and a carved gable
    root.add(at([0.17, 0, -0.29], 0, logHut(0.22, 0.17, 0.24, 0.26, timber, roof, false)), door([0.17, 0.085, -0.155], 0.08, 0.13, '#a9713f'), heart(0.09, 0.03, P.gold, [x, 0.085 + wall + 0.22, f + 0.015]), ball(0.028, metal, [x, ridge + 0.05, f + 0.05]));
    flag(root, [x, ridge, f - 0.03], 0.24, P.heart, ticks);
  }
  return finish(root, ticks);
}

// ---------- Stable ----------
const COATS = [['#a4622f', '#4a2c1e'], ['#efe6d6', '#b9a48a'], ['#5b3a2a', '#2f211c'], ['#cf9a55', '#f3e2bd']];
function Stable(level, seed) {
  const r = rngFrom(seed), root = group(), ticks = [], roof = mix(P.pine, P.roofTeal, 0.25 + r() * 0.35), stalls = [2, 3, 3, 4][level - 1], bay = level >= 4 ? 0.215 : 0.24, w = stalls * bay + 0.05, h = 0.34, d = 0.3, x = -0.46 + w / 2, z = -0.27, f = z + d / 2;
  root.add(box(0.94, 0.012, 0.92, '#d9b982'), box(w + 0.03, 0.03, d + 0.03, P.stone, [x, 0, z]), at([x, 0.01, z], PI / 2, cabin(d, h, 0.17, w, P.plaster, roof, { over: 0.025 })), box(w + 0.01, 0.03, 0.03, P.wood, [x, h - 0.015, f]));
  for (let i = 0; i <= stalls; i++) root.add(box(0.032, h - 0.01, 0.03, P.wood, [x + (i - stalls / 2) * bay, 0.01, f]));
  // a horse looks out over each half door
  for (let i = 0; i < stalls; i++) {
    const sx = x + (i - (stalls - 1) / 2) * bay, [coat, mane] = COATS[(i + seed) % 4], head = horseHead(coat, mane);
    root.add(box(bay - 0.05, 0.27, 0.016, '#33231d', [sx, 0.03, f]), box(bay - 0.045, 0.105, 0.026, P.roofRed, [sx, 0.02, f + 0.008]), beam([sx - bay * 0.32, 0.03, f + 0.023], [sx + bay * 0.32, 0.115, f + 0.023], 0.014, P.cream), box(bay - 0.04, 0.016, 0.034, P.cream, [sx, 0.122, f + 0.008]));
    head.scale.setScalar(1.55); head.position.set(sx, 0.1, f + 0.025);
    if (i === seed % stalls) { head.userData.live = true; const phase = r() * 6; ticks.push(t => { head.rotation.x = Math.max(0, Math.sin(t * 0.8 + phase)) * 0.3; }); }
    root.add(head);
  }
  // hay, a trough, and the cart that brings the goods
  root.add(bale([-0.37, 0.01, 0.35], 0.15), bale([-0.2, 0.01, 0.37], -0.1), bale([-0.29, 0.1, 0.36], 0.05));
  if (level >= 2) root.add(at([level === 2 ? -0.22 : -0.34, 0.01, 0.13], level === 2 ? 0 : PI / 2, box(0.24, 0.065, 0.1, P.woodDark), box(0.2, 0.018, 0.07, water, [0, 0.055, 0])));
  const wheels = level === 1 ? 0.075 : 0.08;
  root.add(at([level === 1 ? 0.3 : 0.27, 0.01, 0.23], level === 1 ? 0.2 : 0.35, box(0.2, 0.022, 0.29, P.woodLight, [0, wheels + 0.01, -0.05]), ...[-1, 1].flatMap(s => [box(0.018, 0.065, 0.29, P.wood, [s * 0.1, wheels + 0.02, -0.05]),
    part(new THREE.CylinderGeometry(wheels, wheels, 0.02, 10), P.woodDark, [s * 0.125, wheels, -0.05], { rot: [0, 0, PI / 2] }), part(new THREE.CylinderGeometry(wheels * 0.72, wheels * 0.72, 0.024, 10), P.woodLight, [s * 0.125, wheels, -0.05], { rot: [0, 0, PI / 2] }), part(new THREE.CylinderGeometry(0.02, 0.02, 0.032, 6), P.gold, [s * 0.125, wheels, -0.05], { rot: [0, 0, PI / 2] }), beam([s * 0.07, wheels + 0.01, 0.09], [s * 0.07, 0.01, 0.27], 0.016, P.woodDark)]),
    ball(0.085, STRAW, [0, wheels + 0.05, -0.08], { scale: [1, 0.75, 1.3] })));
  if (level >= 3) { // hay loft over the middle, and a horse in the yard
    const c = COATS[(seed + 3) % 4];
    root.add(at([x, h, f - 0.12], 0, cabin(0.2, 0.13, 0.12, 0.26, P.plaster, roof, { over: 0.03, rows: 2 })), box(0.11, 0.1, 0.02, '#33231d', [x, h + 0.02, f + 0.01]), ball(0.05, STRAW, [x, h + 0.04, f + 0.012], { scale: [1.05, 0.7, 0.7] }));
    const h2 = horse([-0.02, 0.01, 0.17], -1.15, ...c); h2.scale.setScalar(1.35); root.add(h2);
  } else root.add(lantern([x + w / 2 + 0.02, 0.2, f + 0.03]));
  if (level === 2) root.add(crate([0.38, 0.01, -0.3], 0.11, 0.3));
  if (level >= 4) { // ridge turret with a golden horseshoe
    root.add(box(0.12, 0.16, 0.12, P.cream, [x, h + 0.16, z]), cyl(0.001, 0.115, 0.13, roof, [x, h + 0.32, z], { sides: 4, rot: [0, PI / 4, 0] }), ball(0.026, metal, [x, h + 0.46, z]), part(new THREE.TorusGeometry(0.036, 0.012, 4, 8, PI * 1.45), P.gold, [x, h + 0.25, z + 0.065], { rot: [0, 0, PI * 0.775 + PI] }));
    for (const s of [-1, 1]) flag(root, [x + s * w * 0.4, h + 0.17, z], 0.22, s > 0 ? P.heart : P.gold, ticks);
  }
  return finish(root, ticks);
}

export const models = { Pasture, Carpenter, Weaver, ShepherdHut, Stable };
