// Keepsakes: Statue, Maypole, Fountain, RoseBed, Sundial, LoveArch, Bandstand, Dovecote and StarGlobe. Small things of beauty for a tile, all of one level.
import * as THREE from 'three';
import { PALETTE as P, glow, metal, water, rngFrom, part, box, cyl, cone, ball } from '../kit.js';
import { mix, dark, group, at, live, bush, flower, lantern, heart, beam, finish } from './buildings.js';
import { ring, dome, puffyHeart, taper } from './landmarks.js';

const { PI, sin, cos } = Math, HALF = PI / 2, TURN = PI * 2;
const MARBLE = '#f1ebe0', MARBLE_DARK = '#d8cfc0', BLUE = ['#4f74d9', '#6f95ee', '#3c57b5'], ROSES = ['#e8485f', '#ff9aa8', '#fff3e0'], WATER_DEEP = '#2c7f8c';
export const round = (n, f, turn = 0) => Array.from({ length: n }, (_, i) => f(i / n * TURN + turn, i));
/** A rod between two points, thicker at one end. */
export function limb(a, b, ra, rb, color, sides = 7) {
  const u = new THREE.Vector3(...a), v = new THREE.Vector3(...b), m = part(new THREE.CylinderGeometry(rb, ra, u.distanceTo(v), sides), color, u.clone().lerp(v, 0.5).toArray(), { smooth: true });
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.sub(u).normalize()); return m;
}
/** A body turned on a lathe: outline [[radius, height], ...] from the bottom up. */
export const lathe = (outline, color, pos, sides = 14, o) => part(new THREE.LatheGeometry(outline.map(p => new THREE.Vector2(...p)), sides), color, pos, { smooth: true, ...o });
/** A rose on a cushion of leaves. */
export const rose = (pos, color, s = 1) => at(pos, 0, ball(0.026 * s, color, [0, 0, 0], { detail: 1, scale: [1, 0.85, 1] }), ball(0.013 * s, dark(color, 0.22), [0, 0.017 * s, 0], { detail: 0 }));

// ---------- two lovers, dancing ----------
function Statue(level, seed) {
  const root = group(), rng = rngFrom(seed);
  root.add(cyl(0.4, 0.42, 0.045, P.stone, [0, 0, 0], { sides: 20 }), cyl(0.32, 0.33, 0.05, MARBLE_DARK, [0, 0.045, 0], { sides: 20 }), taper(0.36, 0.2, 0.36, 0.3, 0.3, MARBLE, [0, 0.095, 0]), box(0.35, 0.035, 0.35, MARBLE_DARK, [0, 0.295, 0]));
  for (let i = 0; i < 4; i++) root.add(at([0, 0.2, 0], i * HALF, heart(0.1, 0.02, P.gold, [0, 0, 0.168])));
  const y = 0.33;
  // she: a wide skirt that swings to one side; he: long legs, a short coat
  root.add(lathe([[0.001, 0], [0.105, 0], [0.095, 0.05], [0.05, 0.15], [0.034, 0.2], [0.048, 0.255], [0.036, 0.29], [0.013, 0.305], [0.013, 0.325]], MARBLE, [-0.065, y, 0.01], 14, { rot: [0, 0, -0.07] }),
    ball(0.034, MARBLE, [-0.044, y + 0.352, 0.012], { detail: 2, smooth: true }), ball(0.022, MARBLE, [-0.072, y + 0.375, 0.004], { detail: 1, smooth: true }));
  root.add(limb([0.09, y, 0.045], [0.066, y + 0.17, 0.012], 0.017, 0.024, MARBLE_DARK), limb([0.115, y, -0.045], [0.07, y + 0.17, -0.012], 0.017, 0.024, MARBLE_DARK),
    lathe([[0.001, 0], [0.05, 0], [0.043, 0.05], [0.05, 0.14], [0.034, 0.165], [0.014, 0.175], [0.014, 0.2]], MARBLE_DARK, [0.068, y + 0.145, 0], 12, { rot: [0, 0, 0.05] }), ball(0.035, MARBLE_DARK, [0.055, y + 0.375, 0], { detail: 2, smooth: true }));
  // one pair of hands high, the other arms around each other
  root.add(limb([-0.05, y + 0.27, 0.045], [0.0, y + 0.33, 0.13], 0.014, 0.011, MARBLE), limb([0.06, y + 0.29, 0.045], [0.0, y + 0.33, 0.13], 0.015, 0.011, MARBLE_DARK), ball(0.016, MARBLE, [0, y + 0.332, 0.132], { detail: 1, smooth: true }),
    limb([0.065, y + 0.285, -0.045], [-0.075, y + 0.21, -0.045], 0.015, 0.011, MARBLE_DARK), limb([-0.05, y + 0.27, -0.03], [0.07, y + 0.305, -0.055], 0.013, 0.01, MARBLE));
  for (const [i, s] of [[-1, -1], [1, -1], [1, 1], [-1, 1]].entries()) root.add(bush([s[0] * 0.3, 0.03, s[1] * 0.3], 0.05 + rng() * 0.012, ROSES[i % 3]));
  return finish(root, []);
}

// ---------- a pole with ribbons ----------
function Maypole(level, seed) {
  const root = group(), ticks = [], h = 1.02, colors = [P.heart, P.gold, P.roofTeal, P.cream, P.roofPlum, P.roofRose];
  root.add(cyl(0.2, 0.22, 0.05, P.stone, [0, 0, 0], { sides: 14 }), cyl(0.11, 0.14, 0.05, P.stoneLight, [0, 0.05, 0], { sides: 12 }), cyl(0.018, 0.026, h - 0.1, P.cream, [0, 0.1, 0], { sides: 8 }));
  for (let i = 0; i < 9; i++) root.add(part(new THREE.TorusGeometry(0.0245 - i * 0.0006, 0.006, 4, 10), i % 2 ? P.heart : P.roofTeal, [0, 0.17 + i * 0.085, 0], { rot: [HALF + 0.35, 0, i * 0.7], smooth: true }));
  round(8, (a, i) => root.add(at([sin(a) * 0.3, 0, cos(a) * 0.3], 0, flower([0, 0, 0], colors[i % 6], 0.05 + (i % 3) * 0.012))));
  // everything that hangs from the wreath turns with it
  const y = h - 0.14, crown = live([0, y, 0], ring(0.15, 0.022, P.leaf, [0, 0, 0], { rot: [HALF, 0, 0] }),
    ...round(12, (a, i) => ball(0.022, colors[(i * 5) % 6], [sin(a) * 0.155, 0.016, cos(a) * 0.155], { detail: 0 })), ...round(4, a => beam([0, 0.095, 0], [sin(a) * 0.145, 0.012, cos(a) * 0.145], 0.007, P.woodLight)));
  root.add(crown, puffyHeart(0.13, 0.07, P.heart, [0, h + 0.07, 0]), ball(0.024, metal, [0, h - 0.005, 0]));
  const ribbons = round(6, (a, i) => {
    const r = 0.155, one = live([sin(a) * r, -0.012, cos(a) * r]);
    let from = [0, 0, 0];
    for (let k = 1; k <= 5; k++) { const to = [sin(a) * (0.012 * k + 0.016 * k * k / 2.4), -0.098 * k, cos(a) * (0.012 * k + 0.016 * k * k / 2.4)], m = beam(from, to, 0.007, colors[i]); m.scale.x = 5; m.scale.y = 1.03; one.add(at([0, 0, 0], 0, m)); from = to; }
    crown.add(one); return [one, a];
  });
  ticks.push(t => { crown.rotation.y = sin(t * 0.35 + seed) * 1.1; ribbons.forEach(([o, a], i) => { const w = sin(t * 1.7 + i * 1.3) * 0.07; o.rotation.set(cos(a) * -w, 0, sin(a) * w); }); });
  return finish(root, ticks);
}

// ---------- a fountain of three bowls ----------
function Fountain(level, seed) {
  const root = group(), ticks = [];
  root.add(cyl(0.44, 0.45, 0.03, P.stone, [0, 0, 0], { sides: 24 }));
  const bowl = (r, deep, wall, y, color) => lathe([[r * 0.3, 0], [r, deep], [r, deep + 0.014], [r - wall, deep + 0.014], [r - wall, deep - 0.02], [0.001, deep - 0.03]], color, [0, y, 0], 20);
  root.add(part(new THREE.LatheGeometry([[0.37, 0], [0.39, 0.03], [0.375, 0.1], [0.395, 0.115], [0.395, 0.135], [0.33, 0.135], [0.33, 0.05], [0.001, 0.05]].map(p => new THREE.Vector2(...p)), 24), P.stoneLight, [0, 0.03, 0]), cyl(0.326, 0.326, 0.004, WATER_DEEP, [0, 0.083, 0], { sides: 24 }), cyl(0.331, 0.331, 0.004, water, [0, 0.128, 0], { sides: 24 }));
  round(8, a => root.add(at([sin(a) * 0.383, 0.095, cos(a) * 0.383], a, heart(0.055, 0.016, P.roofRose, [0, 0, 0.003]))), PI / 8);
  root.add(lathe([[0.075, 0], [0.05, 0.05], [0.036, 0.12], [0.05, 0.2]], MARBLE_DARK, [0, 0.085, 0], 12), bowl(0.2, 0.06, 0.018, 0.27, MARBLE), cyl(0.183, 0.183, 0.004, water, [0, 0.331, 0], { sides: 20 }),
    lathe([[0.036, 0], [0.026, 0.06], [0.03, 0.13]], MARBLE_DARK, [0, 0.31, 0], 10), bowl(0.115, 0.042, 0.014, 0.43, MARBLE), cyl(0.102, 0.102, 0.004, water, [0, 0.473, 0], { sides: 16 }), cyl(0.014, 0.02, 0.06, P.gold, [0, 0.455, 0], { sides: 8 }), puffyHeart(0.12, 0.06, metal, [0, 0.575, 0]));
  for (let i = 0; i < 7; i++) root.add(cyl(0.012, 0.012, 0.004, metal, [sin(i * 2.4 + seed) * (0.17 + i * 0.02), 0.09, cos(i * 2.4 + seed) * (0.17 + i * 0.02)], { sides: 7 }));
  // threads of water from bowl to bowl, and drops that run down them
  const curve = (r, y, out, fall, k) => [r + out * k, y - fall * k * k];
  const drops = [];
  for (const [n, r, y, out, fall, turn] of [[6, 0.113, 0.484, 0.04, 0.145, 0], [8, 0.198, 0.342, 0.06, 0.205, 0.4]]) round(n, (a, i) => {
    for (let k = 0; k < 4; k++) { const [r0, y0] = curve(r, y, out, fall, k / 4), [r1, y1] = curve(r, y, out, fall, (k + 1) / 4); root.add(limb([sin(a) * r0, y0, cos(a) * r0], [sin(a) * r1, y1, cos(a) * r1], 0.0085, 0.0085, water, 5)); }
    if (i % 2) return;
    const d = live([0, 0, 0], ball(0.013, '#e9fbff', [0, 0, 0], { detail: 0 })); root.add(d); drops.push([d, a, r, y, out, fall, i * 0.37 + turn]);
  }, turn);
  ticks.push(t => { for (const [d, a, r, y, out, fall, late] of drops) { const k = (t * 0.9 + late) % 1, [q, h] = curve(r, y, out, fall, k); d.position.set(sin(a) * (q + 0.006), h, cos(a) * (q + 0.006)); } });
  return finish(root, ticks);
}

// ---------- blue roses in the shape of a heart ----------
/** The rim of a heart in the xz plane, its tip towards the viewer. */
const heartAt = (a, s) => [s * 0.0265 * 16 * sin(a) ** 3, -s * 0.0265 * (13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a)) - 0.03];
function RoseBed(level, seed) {
  const root = group(), rng = rngFrom(seed), n = 26;
  const plate = (s, y, h, color) => { const shape = new THREE.Shape(round(n * 2, a => { const [x, z] = heartAt(a, s); return new THREE.Vector2(x, -z); })), g = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false }); return part(g, color, [0, y, 0], { rot: [-HALF, 0, 0] }); };
  root.add(plate(0.99, 0, 0.035, P.soil), plate(0.86, 0.035, 0.03, P.leafDark));
  round(n, (a, i) => { const [x, z] = heartAt(a, 1.0); root.add(at([x, 0, z], rng() * 3, part(new THREE.BoxGeometry(0.062, 0.06, 0.05), i % 2 ? P.stoneLight : P.stone, [0, 0.03, 0]))); });
  let i = 0;
  for (const [s, count, y] of [[0.8, 20, 0.085], [0.58, 14, 0.105], [0.35, 8, 0.12], [0.1, 2, 0.13]]) round(count, a => {
    const [x, z] = heartAt(a, s), h = y + rng() * 0.02;
    root.add(ball(0.036, i % 3 ? P.leafDark : P.leaf, [x, h - 0.028, z], { detail: 0, rot: [rng() * 3, rng() * 3, 0] }), rose([x, h + 0.008, z], BLUE[i++ % 3], 1.12));
  }, 0.12);
  root.add(box(0.014, 0.12, 0.014, P.woodDark, [0.3, 0, 0.32]), at([0.3, 0.13, 0.32], 0.2, box(0.13, 0.065, 0.014, P.woodLight, [0, -0.02, 0.004]), heart(0.045, 0.02, P.heart, [0, 0.012, 0.004])));
  return finish(root, []);
}

// ---------- a sundial ----------
function Sundial(level, seed) {
  const root = group();
  root.add(cyl(0.42, 0.43, 0.03, P.stone, [0, 0, 0], { sides: 24 }), cyl(0.36, 0.36, 0.012, P.path, [0, 0.03, 0], { sides: 24 }));
  // hours in the ground: twelve stones, the four quarters golden
  round(12, (a, i) => root.add(at([sin(a) * 0.3, 0.036, cos(a) * 0.3], a, i % 3 ? box(0.034, 0.014, 0.05, P.stoneLight) : box(0.045, 0.02, 0.07, P.gold))));
  root.add(lathe([[0.12, 0], [0.12, 0.03], [0.085, 0.05], [0.06, 0.11], [0.05, 0.2], [0.065, 0.27], [0.1, 0.3]], MARBLE, [0, 0.04, 0], 12), cyl(0.2, 0.17, 0.035, MARBLE_DARK, [0, 0.335, 0], { sides: 20 }));
  const face = at([0, 0.38, 0], 0, cyl(0.185, 0.185, 0.018, P.roofTeal, [0, -0.012, 0], { sides: 24 }), ring(0.18, 0.011, metal, [0, 0.008, 0], { rot: [HALF, 0, 0] }), ...round(12, (a, i) => at([sin(a) * 0.148, 0.004, cos(a) * 0.148], a, box(i % 3 ? 0.008 : 0.013, 0.008, i % 3 ? 0.026 : 0.036, P.cream))),
    part(new THREE.CylinderGeometry(0.03, 0.03, 0.008, 10), metal, [0, 0.012, 0]));
  // the hand that throws the shadow: a golden blade with a heart
  const blade = new THREE.ExtrudeGeometry(new THREE.Shape([[-0.1, 0], [0.105, 0], [-0.1, 0.16]].map(p => new THREE.Vector2(...p))), { depth: 0.014, bevelEnabled: false }); blade.translate(0, 0, -0.007);
  face.add(part(blade, metal, [0, 0.008, 0]), at([-0.1, 0.19, 0], 0, puffyHeart(0.065, 0.035, P.heart, [0, 0, 0])));
  face.rotation.y = -0.6; root.add(face);
  round(4, (a, i) => root.add(bush([sin(a) * 0.4, 0, cos(a) * 0.4], 0.045, ['#ffd15c', '#fff3e0'][i % 2])), PI / 4);
  return finish(root, []);
}

// ---------- an arch of roses ----------
function LoveArch(level, seed) {
  const root = group(), rng = rngFrom(seed), ticks = [], r = 0.27, foot = 0.4;
  root.add(box(0.3, 0.014, 0.84, P.path), ...[-0.3, -0.1, 0.1, 0.3].map((z, i) => box(0.2, 0.012, 0.13, i % 2 ? P.stoneLight : P.stone, [(i % 2 - 0.5) * 0.02, 0.01, z])));
  for (const z of [-0.09, 0.09]) {
    for (const s of [-1, 1]) root.add(box(0.032, foot + 0.02, 0.032, P.cream, [s * r, 0, z]), box(0.055, 0.04, 0.055, P.stone, [s * r, 0, z]));
    root.add(part(new THREE.TorusGeometry(r, 0.016, 5, 16, PI), P.cream, [0, foot, z], { smooth: true }));
  }
  // rungs between both frames, and what climbs over them
  for (const s of [-1, 1]) for (const y of [0.1, 0.19, 0.28, 0.37]) root.add(box(0.014, 0.014, 0.18, P.cream, [s * r, y, 0]));
  for (let i = 1; i < 8; i++) { const a = i / 8 * PI; root.add(part(new THREE.BoxGeometry(0.014, 0.014, 0.18), P.cream, [cos(a) * r, foot + sin(a) * r, 0])); }
  const way = k => k < 0.28 ? [-r, k / 0.28 * foot] : k > 0.72 ? [r, (1 - k) / 0.28 * foot] : [-cos((k - 0.28) / 0.44 * PI) * r, foot + sin((k - 0.28) / 0.44 * PI) * r];
  for (let i = 0; i < 46; i++) {
    const k = (i + rng() * 0.7) / 46, [x, y] = way(k), out = 1.05 + rng() * 0.05, z = (rng() - 0.5) * 0.23, up = y > foot ? out : 1, px = x * out, py = y > foot ? foot + (y - foot) * up : Math.max(0.03, y);
    root.add(ball(0.03 + rng() * 0.017, i % 3 ? P.leaf : P.leafDark, [px, py, z], { detail: 0, rot: [rng() * 3, rng() * 3, 0] }));
    if (i % 5 < 3) root.add(rose([px * 1.06, py + (y > foot ? 0.026 : 0.004), z * 1.2 + (rng() - 0.5) * 0.02], ROSES[i % 3], 0.95));
  }
  const sign = live([0, foot + r - 0.03, 0], cyl(0.003, 0.003, 0.045, P.iron, [0, -0.045, 0], { sides: 4 }), puffyHeart(0.13, 0.06, glow, [0, -0.1, 0]));
  root.add(sign); ticks.push(t => { sign.rotation.z = sin(t * 1.3 + seed) * 0.09; });
  for (const s of [-1, 1]) root.add(at([s * 0.38, 0, 0.27], 0, cyl(0.045, 0.034, 0.07, P.roofRed, [0, 0, 0], { sides: 8 }), ball(0.05, P.leaf, [0, 0.092, 0], { detail: 1 }), rose([0.012, 0.135, 0.012], ROSES[0], 0.9), rose([-0.03, 0.115, 0.02], ROSES[2], 0.8)));
  return finish(root, ticks);
}

// ---------- a stage for the band ----------
function Bandstand(level, seed) {
  const root = group(), ticks = [], n = 8, R = 0.33, floor = 0.1, top = 0.52;
  root.add(cyl(0.41, 0.42, 0.05, P.stone, [0, 0, 0], { sides: n, rot: [0, PI / n, 0] }), cyl(0.385, 0.385, 0.05, P.woodLight, [0, 0.05, 0], { sides: n, rot: [0, PI / n, 0] }), box(0.2, 0.05, 0.1, P.stoneLight, [0, 0, 0.43]));
  const post = i => (i + 0.5) / n * TURN;
  for (let i = 0; i < n; i++) {
    const a = post(i), b = post(i + 1), p = [sin(a) * R, cos(a) * R], q = [sin(b) * R, cos(b) * R], mid = (a + b) / 2;
    root.add(cyl(0.013, 0.016, top - floor, P.cream, [p[0], floor, p[1]], { sides: 6 }), beam([p[0], top - 0.012, p[1]], [q[0], top - 0.012, q[1]], 0.026, P.roofTeal));
    if (i !== n - 1) root.add(beam([p[0], floor + 0.115, p[1]], [q[0], floor + 0.115, q[1]], 0.014, P.cream), ...[0.25, 0.5, 0.75].map(k => box(0.009, 0.11, 0.009, P.cream, [p[0] + (q[0] - p[0]) * k, floor, p[1] + (q[1] - p[1]) * k])));
    root.add(at([sin(mid) * R * 0.945, top - 0.055, cos(mid) * R * 0.945], mid, heart(0.05, 0.012, i % 2 ? P.heart : P.gold, [0, 0, 0])));
  }
  // the roof: eight slopes in two colours, and a lantern under it
  for (let i = 0; i < n; i++) {
    const a = post(i - 1), b = post(i), r = 0.42, g = new THREE.BufferGeometry(), y = top, h = 0.21, v = [[0, y + h, 0], [sin(a) * r, y, cos(a) * r], [sin(b) * r, y, cos(b) * r]], low = v.map(([x, y, z]) => [x, y - 0.018, z]);
    g.setAttribute('position', new THREE.Float32BufferAttribute([...v, low[0], low[2], low[1], v[1], low[1], v[2], v[2], low[1], low[2]].flat(), 3)); g.computeVertexNormals();
    root.add(part(g, i % 2 ? P.cream : P.roofRed));
  }
  root.add(cyl(0.028, 0.036, 0.035, P.gold, [0, top + 0.195, 0], { sides: 8 }), puffyHeart(0.1, 0.05, P.heart, [0, top + 0.285, 0]), cyl(0.003, 0.003, 0.09, P.iron, [0, top + 0.075, 0], { sides: 4 }), lantern([0, top + 0.02, 0]));
  // the instruments wait: a drum, a double bass on its stand, a chair with a horn
  root.add(cyl(0.05, 0.05, 0.06, P.roofPlum, [-0.12, floor + 0.022, -0.08], { sides: 12 }), cyl(0.053, 0.053, 0.012, P.cream, [-0.12, floor + 0.08, -0.08], { sides: 12 }), cyl(0.053, 0.053, 0.012, P.gold, [-0.12, floor + 0.012, -0.08], { sides: 12 }));
  const bass = at([0.12, floor, -0.09], -0.4, ball(0.05, P.wood, [0, 0.06, 0], { scale: [1, 1.05, 0.5], detail: 2, smooth: true }), ball(0.036, P.wood, [0, 0.12, 0], { scale: [1, 1, 0.55], detail: 2, smooth: true }), box(0.013, 0.13, 0.014, P.woodDark, [0, 0.14, 0.012]), box(0.03, 0.02, 0.014, P.woodDark, [0, 0.265, 0.012]));
  bass.rotation.x = -0.12; root.add(bass);
  root.add(box(0.075, 0.012, 0.075, P.wood, [0.02, floor + 0.055, -0.19]), ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => box(0.01, 0.057, 0.01, P.woodDark, [0.02 + x * 0.03, floor, -0.19 + z * 0.03])), at([0.02, floor + 0.085, -0.185], 0.7, part(new THREE.ConeGeometry(0.03, 0.09, 9, 1), metal, [0, 0, 0], { rot: [HALF, 0, 0] })));
  round(5, (a, i) => root.add(flower([sin(a) * 0.45, 0, cos(a) * 0.45], ROSES[i % 3], 0.05)), 0.75);
  // a few notes in the air
  const notes = [0, 1, 2].map(i => { const o = live([0, 0, 0], ball(0.013, P.roofPlum, [0, 0, 0], { detail: 1, scale: [1.2, 0.85, 0.8] }), box(0.005, 0.05, 0.005, P.roofPlum, [0.013, 0.003, 0]), box(0.02, 0.01, 0.005, P.roofPlum, [0.022, 0.045, 0])); root.add(o); return o; });
  ticks.push(t => notes.forEach((o, i) => { const k = (t * 0.16 + i / 3) % 1; o.position.set(sin(i * 2.1 + k * 3) * 0.17, 0.3 + k * 0.2, 0.27 + k * 0.14); o.scale.setScalar(Math.max(0.01, sin(k * PI) * 1.15)); o.rotation.z = sin(t * 2 + i) * 0.2; }));
  return finish(root, ticks);
}

// ---------- doves and their house ----------
const dove = () => [ball(0.034, '#fffaf0', [0, 0, 0], { scale: [0.75, 0.75, 1.25], detail: 1, smooth: true }), ball(0.02, '#fffaf0', [0, 0.026, 0.03], { detail: 1, smooth: true }), cone(0.006, 0.016, '#f28c28', [0, 0.018, 0.048], { sides: 4, rot: [HALF, 0, 0] }), part(new THREE.BoxGeometry(0.03, 0.007, 0.045), '#f0e6da', [0, 0.004, -0.05])];
const wing = s => { const w = live([s * 0.02, 0.012, 0], part(new THREE.BoxGeometry(0.062, 0.006, 0.036), '#fffaf0', [s * 0.031, 0, 0])); return w; };
function Dovecote(level, seed) {
  const root = group(), ticks = [], y = 0.4;
  root.add(cyl(0.16, 0.18, 0.04, P.stone, [0, 0, 0], { sides: 10 }), cyl(0.034, 0.045, y - 0.04, P.wood, [0, 0.04, 0], { sides: 7 }));
  round(4, a => root.add(beam([sin(a) * 0.035, y - 0.13, cos(a) * 0.035], [sin(a) * 0.14, y, cos(a) * 0.14], 0.02, P.woodDark)), PI / 4);
  root.add(cyl(0.21, 0.2, 0.028, P.woodDark, [0, y, 0], { sides: 8 }));
  for (const [i, at0] of [0.028, 0.158].entries()) {
    root.add(cyl(0.15 - i * 0.012, 0.155 - i * 0.012, 0.12, i ? P.cream : mix(P.cream, P.plaster, 0.5), [0, y + at0, 0], { sides: 8 }), cyl(0.18 - i * 0.012, 0.18 - i * 0.012, 0.014, P.woodDark, [0, y + at0 + 0.117, 0], { sides: 8 }));
    round(4, a => root.add(at([0, y + at0, 0], a, cyl(0.027, 0.027, 0.012, P.woodDark, [0, 0.062, 0.139 - i * 0.012], { sides: 10, rot: [HALF, 0, 0] }), cyl(0.02, 0.02, 0.014, '#2d1d18', [0, 0.062, 0.141 - i * 0.012], { sides: 10, rot: [HALF, 0, 0] }), box(0.05, 0.008, 0.035, P.woodLight, [0, 0.022, 0.152 - i * 0.012]))), PI / 8 + i * PI / 4);
  }
  root.add(cone(0.205, 0.17, P.roofTeal, [0, y + 0.286, 0], { sides: 8 }), cone(0.14, 0.13, dark(P.roofTeal, 0.12), [0, y + 0.345, 0], { sides: 8 }), puffyHeart(0.085, 0.045, metal, [0, y + 0.51, 0]));
  root.add(at([0.215, y + 0.045, 0.02], 1.9, ...dove()), at([-0.13, y + 0.19 + 0.13, 0.13], -0.5, ...dove()));
  root.add(at([0.24, 0.026, 0.27], -2.2, ...dove()), ...[0, 1, 2, 3, 4].map(i => ball(0.006, P.wheat, [0.12 + sin(i * 2) * 0.05, 0.005, 0.2 + cos(i * 3) * 0.04], { detail: 0 })));
  for (const [x, z, c] of [[-0.3, 0.22, 0], [-0.24, -0.28, 1], [0.32, -0.2, 2]]) root.add(bush([x, 0, z], 0.055, ROSES[c]));
  const flying = [0, 1].map(i => { const l = wing(-1), r = wing(1), o = live([0, 0, 0], ...dove(), l, r); root.add(o); return [o, l, r, i * PI + seed]; });
  ticks.push(t => { for (const [o, l, r, late] of flying) { const a = t * 0.55 + late, flap = sin(t * 9 + late) * 0.6; o.position.set(sin(a) * 0.37, y + 0.36 + sin(a * 2) * 0.05, cos(a) * 0.37); o.rotation.set(0, a + HALF, 0); l.rotation.z = -flap; r.rotation.z = flap; } });
  return finish(root, ticks);
}

// ---------- the stars on golden rings ----------
function StarGlobe(level, seed) {
  const root = group(), ticks = [], y = 0.56, R = 0.25;
  root.add(cyl(0.38, 0.4, 0.04, '#3a4468', [0, 0, 0], { sides: 16 }), cyl(0.3, 0.32, 0.04, '#4b5785', [0, 0.04, 0], { sides: 16 }), ring(0.345, 0.008, metal, [0, 0.041, 0], { rot: [HALF, 0, 0] }));
  round(10, (a, i) => root.add(part(new THREE.OctahedronGeometry(i % 2 ? 0.011 : 0.016), glow, [sin(a) * 0.35, 0.046, cos(a) * 0.35], { scale: [1, 0.6, 1] })));
  root.add(lathe([[0.13, 0], [0.12, 0.02], [0.05, 0.045], [0.03, 0.1], [0.045, 0.14], [0.03, 0.16]], P.gold, [0, 0.08, 0], 14));
  // three arms carry the outer ring
  round(3, a => { for (let k = 0; k < 4; k++) { const q = k => { const b = HALF * k; return [sin(a) * sin(b) * (R + 0.045), y - 0.02 - cos(b) * (R + 0.055), cos(a) * sin(b) * (R + 0.045)]; }; root.add(limb(q(k / 4), q((k + 1) / 4), 0.013, 0.012, metal, 6)); } });
  root.add(ring(R + 0.045, 0.015, metal, [0, y - 0.02, 0], { rot: [HALF, 0, 0] }));
  const big = (r, tube, rot) => part(new THREE.TorusGeometry(r, tube, 6, 36), metal, [0, 0, 0], { rot, smooth: true });
  const sky = live([0, y, 0], big(R, 0.012, [0, 0, 0]), big(R - 0.004, 0.012, [0, HALF, 0]), big(R - 0.03, 0.016, [HALF + 0.41, 0, 0]), limb([0, -R - 0.02, 0], [0, R + 0.03, 0], 0.007, 0.007, P.gold, 6), ball(0.02, metal, [0, R + 0.03, 0]),
    ball(0.095, '#3f6fb5', [0, 0, 0], { detail: 2, smooth: true }), ...[[0.4, 0.5], [2.1, 0.1], [3.6, 0.7], [5, -0.4], [1.2, -0.5]].map(([a, b]) => ball(0.04, P.leafLight, [sin(a) * cos(b) * 0.068, sin(b) * 0.068, cos(a) * cos(b) * 0.068], { detail: 1, scale: 0.95 })));
  sky.rotation.z = 0.3; root.add(sky);
  const stars = live([0, y, 0], ...round(7, (a, i) => { const b = sin(i * 2.3) * 0.55, r = R - 0.075; return part(new THREE.OctahedronGeometry(i % 3 ? 0.014 : 0.021), glow, [sin(a) * cos(b) * r, sin(b) * r, cos(a) * cos(b) * r]); }));
  root.add(stars);
  ticks.push(t => { sky.rotation.y = t * 0.22 + seed; stars.rotation.y = -t * 0.13; });
  return finish(root, ticks);
}

export const models = { Statue, Maypole, Fountain, RoseBed, Sundial, LoveArch, Bandstand, Dovecote, StarGlobe };
