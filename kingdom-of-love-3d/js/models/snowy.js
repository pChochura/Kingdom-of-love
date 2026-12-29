// What stands on a snowy island: the ice cellar, the sledge run, and the ice palace in the stages of its building.
import * as THREE from 'three';
import { PALETTE as P, glow, metal, rngFrom, part, box, cyl, cone, ball } from '../kit.js';
import { mix, dark, group, at, live, cabin, pane, door, chimney, sack, lantern, beam, flag, finish } from './buildings.js';
import { taper, dome, arch, archWindow, ring, streetLamp } from './landmarks.js';
import { many, boxes, posts, scaffold, crane, blocks } from './mega.js';

const { PI, sin, cos } = Math, HALF = PI / 2, DONE = 4;
const SNOW = '#f1f6fc', SNOW_BLUE = '#d6e5f2', ICE = '#93cbe6', ICE_LIGHT = '#c3e4f3', ICE_DARK = '#5f9fc9';
/** Clear ice: it glitters, and seems to hold a little of the sky. */
const ice = new THREE.MeshStandardMaterial({ color: '#9fd8ee', roughness: 0.14, metalness: 0.08, emissive: '#2f86b8', emissiveIntensity: 0.28 });

/** A flat piece from a to b: w wide, t thick. */
const slab = (a, b, w, t, color) => { const [dx, dy, dz] = b.map((v, i) => v - a[i]), long = Math.hypot(dx, dy, dz); return at(a.map((v, i) => (v + b[i]) / 2), Math.atan2(dx, dz), part(new THREE.BoxGeometry(w, t, long), color, [0, 0, 0], { rot: [-Math.asin(dy / long), 0, 0] })); };
/** Splinters of clear ice that lean apart. */
const crystals = (x, z, s, rng, n = 4) => group(...Array.from({ length: n }, (_, i) => { const a = i / n * PI * 2 + rng(), lean = i ? 0.34 : 0; return part(new THREE.ConeGeometry(0.035 * s, (i ? 0.16 : 0.27) * s, 5), ice, [x + cos(a) * lean * 0.12 * s, (i ? 0.07 : 0.13) * s, z + sin(a) * lean * 0.12 * s], { rot: [sin(a) * lean, 0, -cos(a) * lean] }); }));
const drift = (x, z, r, high = 0.4) => ball(r, SNOW, [x, 0, z], { scale: [1, high, 0.8] });
const barrel = (x, z, s = 1) => group(cyl(0.042 * s, 0.042 * s, 0.09 * s, P.wood, [x, 0, z], { sides: 9 }), cyl(0.045 * s, 0.045 * s, 0.012, P.iron, [x, 0.06 * s, z], { sides: 9 }));
/** A small sledge that looks to +z, with somebody in a red cap on it. */
const sledge = (color, rider = true) => group(...[-1, 1].map(s => box(0.012, 0.022, 0.15, P.woodDark, [s * 0.032, 0, 0])), box(0.08, 0.014, 0.13, color, [0, 0.022, -0.005]),
  ...rider ? [box(0.05, 0.055, 0.045, P.roofTeal, [0, 0.036, -0.02]), box(0.045, 0.022, 0.07, P.roofPlum, [0, 0.036, 0.03]), ball(0.026, '#e3ab7c', [0, 0.112, -0.02]), cone(0.028, 0.045, P.roofRed, [0, 0.122, -0.022], { sides: 7 }), ball(0.01, SNOW, [0, 0.168, -0.022], { detail: 0 })] : []);

function IceCellar(level, seed) {
  const r = rngFrom(seed), root = group(), ticks = [], s = 0.2 + level * 0.027, x = -0.1, z = -0.12, rows = 3 + (level > 2);
  root.add(box(0.94, 0.012, 0.92, SNOW_BLUE));
  // the vault: rows of ice blocks, each a little further in
  for (let i = 0; i < rows; i++) {
    const a = i / rows * HALF, b = (i + 1) / rows * HALF, n = Math.max(6, Math.round(13 * cos(a))), inner = Math.max(cos(b) * s, 0.05);
    root.add(part(new THREE.CylinderGeometry(inner, cos(a) * s, (sin(b) - sin(a)) * s, n), i % 2 ? ICE_LIGHT : ICE, [x, 0.012 + (sin(a) + sin(b)) / 2 * s, z], { rot: [0, i * 0.23, 0] }));
  }
  for (const [dx, dz, k] of [[-0.95, 0.35, 0.09], [0.85, -0.55, 0.1], [-0.6, -0.85, 0.09]]) root.add(drift(x + dx * s, z + dz * s, k + level * 0.008, 0.6));
  // the way down, behind a stout door
  const w = 0.13 + level * 0.01, h = 0.15 + level * 0.012, long = s + 0.13;
  root.add(box(w + 0.06, h, long, level >= 3 ? P.stoneLight : ICE_LIGHT, [x, 0.012, z + long / 2]), box(w + 0.1, 0.03, long + 0.03, SNOW, [x, 0.012 + h, z + long / 2]));
  root.add(door([x, 0.012, z + long + 0.004], w - 0.02, h - 0.035, level >= 4 ? P.roofTeal : P.woodDark));
  // ice sawn from the lake, waiting to go in
  const cut = [[0.32, 0.012, 0.3], [0.32, 0.012, 0.17], [0.32, 0.092, 0.24, 0.3], [0.2, 0.012, 0.36, 0.2], [0.2, 0.092, 0.35, 0.5]].slice(0, 1 + level);
  root.add(many(new THREE.BoxGeometry(0.11, 0.08, 0.11), ice, cut));
  // what it is all for
  root.add(barrel(-0.37, 0.2), sack([-0.4, 0.012, 0.33], 0.8, 0.4));
  if (level >= 2) root.add(barrel(-0.27, 0.27, 0.9), box(0.13, 0.06, 0.1, P.woodLight, [0.36, 0.012, -0.02]), ...[-1, 0, 1].map(i => ball(0.021, i ? P.roofRed : P.gold, [0.36 + i * 0.036, 0.078, -0.02], { detail: 0 })));
  if (level >= 3) { // fish and hams in the cold wind
    root.add(...[-0.07, 0.2].map(a => box(0.016, 0.26, 0.016, P.woodDark, [0.24 + a, 0.012, -0.34])), box(0.31, 0.014, 0.014, P.wood, [0.305, 0.262, -0.34]));
    root.add(...[0, 1, 2, 3].map(i => i % 2 ? part(new THREE.ConeGeometry(0.02, 0.075, 5), '#9fb3c4', [0.2 + i * 0.066, 0.215, -0.34], { rot: [PI, 0, 0] }) : ball(0.026, '#c4705c', [0.2 + i * 0.066, 0.21, -0.34], { detail: 0, scale: [0.8, 1.35, 0.8] })));
    root.add(cyl(0.022, 0.026, 0.1, P.stoneDark, [x + 0.03, 0.012 + s * 0.96, z], { sides: 7 }), ball(0.035, SNOW, [x + 0.03, 0.115 + s, z], { detail: 0, scale: [1, 0.5, 1] }));
  }
  if (level >= 4) { // a hoist swings the blocks
    const arm = live([0.42, 0.42, 0.36], box(0.24, 0.018, 0.018, P.wood, [-0.09, 0, 0]), box(0.005, 0.12, 0.005, P.woodDark, [-0.19, -0.12, 0]), box(0.075, 0.055, 0.075, ice, [-0.19, -0.175, 0]));
    root.add(cyl(0.014, 0.019, 0.42, P.woodDark, [0.42, 0.012, 0.36], { sides: 6 }), arm); ticks.push(t => { arm.rotation.y = -0.35 + sin(t * 0.4 + seed) * 0.35; });
    flag(root, [x - 0.07, 0.012 + s * 0.9, z], 0.24, P.heart, ticks);
  }
  root.add(crystals(-0.4, -0.38, 0.5 + r() * 0.2, r, 3), lantern([x - w / 2 - 0.09, 0.14, z + long]), box(0.014, 0.14, 0.014, P.woodDark, [x - w / 2 - 0.09, 0, z + long]));
  return finish(root, ticks);
}

function SledgeRun(level, seed) {
  const r = rngFrom(seed), root = group(), ticks = [], top = [0, 0.24, 0.33, 0.43, 0.53][level], N = 9;
  root.add(box(0.94, 0.012, 0.92, SNOW_BLUE));
  // the run bends once on its way down; every level starts higher
  const way = new THREE.CatmullRomCurve3([[-0.24, top, -0.27], [0.02, top * 0.74, -0.29], [0.28, top * 0.44, -0.1], [0.2, top * 0.2, 0.17], [-0.06, 0.04, 0.31], [-0.32, 0.026, 0.34]].map(p => new THREE.Vector3(...p)));
  const spots = Array.from({ length: N + 1 }, (_, i) => way.getPoint(i / N).toArray());
  for (let i = 0; i < N; i++) {
    const [a, b] = [spots[i], spots[i + 1]], out = new THREE.Vector3(b[2] - a[2], 0, a[0] - b[0]).normalize(), side = k => [a, b].map(p => [p[0] + out.x * k, p[1] + 0.022, p[2] + out.z * k]);
    root.add(slab(a, b, 0.17, 0.022 + (i % 2) * 0.004, i % 2 ? ICE_LIGHT : ICE)); // two tones, one a hair thicker, so that no two faces lie in one plane
    for (const k of [-0.088, 0.088]) root.add(slab(...side(k), 0.03, 0.05, SNOW));
    if (a[1] > 0.1 && i % 2 === 0) root.add(level > 1 ? box(0.02, a[1] - 0.02, 0.02, P.woodDark, [a[0], 0.006, a[2]]) : drift(a[0], a[2], 0.13, a[1] / 0.15));
  }
  // where it starts: a hill of snow, later a tower with a roof
  if (level === 1) root.add(part(new THREE.CylinderGeometry(0.1, 0.24, top - 0.02, 9), SNOW, [-0.29, top / 2 - 0.004, -0.27]));
  else {
    root.add(...[-1, 1].flatMap(a => [-1, 1].map(b => box(0.022, top, 0.022, P.wood, [-0.32 + a * 0.08, 0, -0.27 + b * 0.08]))), box(0.2, 0.02, 0.2, P.woodLight, [-0.32, top - 0.012, -0.27]));
    root.add(...Array.from({ length: Math.round(top / 0.055) }, (_, i) => box(0.09, 0.01, 0.022, P.woodLight, [-0.32, i * 0.055 + 0.03, -0.155 + 0.1 * (1 - i * 0.055 / top)])), ...[-1, 1].map(s => beam([-0.32 + s * 0.045, 0.01, -0.05], [-0.32 + s * 0.045, top, -0.165], 0.012, P.woodDark)));
    if (level >= 3) root.add(...[-1, 1].flatMap(a => [-1, 1].map(b => box(0.016, 0.17, 0.016, P.wood, [-0.32 + a * 0.08, top + 0.008, -0.27 + b * 0.08]))), taper(0.25, 0.09, 0.25, 0.02, 0.02, level >= 4 ? P.roofRed : P.roofTeal, [-0.32, top + 0.176, -0.27]));
    else root.add(box(0.2, 0.01, 0.012, P.wood, [-0.32, top + 0.07, -0.362]), box(0.012, 0.075, 0.012, P.wood, [-0.413, top, -0.362]), box(0.012, 0.075, 0.012, P.wood, [-0.227, top, -0.362]));
  }
  // somebody is always on the way down
  const riders = [live([0, 0, 0], sledge(P.roofRed)), ...level >= 3 ? [live([0, 0, 0], sledge(P.gold))] : []], ahead = new THREE.Vector3();
  root.add(...riders);
  ticks.push(t => riders.forEach((o, i) => {
    const u = (t * 0.16 + i * 0.5 + seed * 0.21) % 1, k = Math.min(1, u / 0.72), go = 0.02 + 0.93 * k * k * (3 - 2 * k) ** 0.6;
    way.getPoint(Math.min(go, 0.95), o.position); way.getTangent(Math.min(go, 0.95), ahead);
    o.position.y += 0.015; o.rotation.set(-Math.asin(ahead.y), Math.atan2(ahead.x, ahead.z), 0, 'YXZ'); o.scale.setScalar(Math.min(1, u * 14, (1 - u) * 14) + 1e-3);
  }));
  root.add(drift(0.4, 0.4, 0.1), drift(-0.02, 0, 0.13, 0.35), at([0.34, 0.012, 0.36], -0.7, sledge(P.roofTeal, false)));
  if (level >= 2) root.add(...[[-0.42, 0.18], [0.42, 0.18]].map(([x, z]) => group(cone(0.075, 0.13, P.pine, [x, 0.03, z], { sides: 7 }), cone(0.052, 0.1, P.pineLight, [x, 0.11, z], { sides: 7 }), cyl(0.012, 0.012, 0.03, P.trunk, [x, 0.01, z], { sides: 5 }))));
  if (level >= 4) { // a hut with something hot to drink
    root.add(at([-0.04, 0.012, 0.03], 0.35, cabin(0.19, 0.12, 0.08, 0.15, P.woodLight, P.roofPlum, { rows: 2 }), door([-0.04, 0, 0.076], 0.05, 0.085, P.roofTeal), pane([0.045, 0.07, 0.077], 0.045, 0.045)));
    root.add(chimney([-0.09, 0.16, 0], 0.09, 0.035)); flag(root, [-0.32, top + 0.25, -0.27], 0.17, P.gold, ticks);
  }
  root.add(crystals(0.41, -0.39, 0.55 + r() * 0.15, r, 3), lantern([-0.44, 0.15, 0.42]), box(0.014, 0.15, 0.014, P.woodDark, [-0.44, 0, 0.42]));
  return finish(root, ticks);
}

/** Three tiles by three. A round keep with a star on its spire, a hall with tall windows, four towers, and a frozen pond where people dance. */
function IcePalace(level, seed, stage = DONE) {
  const r = rngFrom(seed), root = group(), ticks = [], done = stage === DONE, Z = -0.38, floor = 0.13;
  // Stage 1: the place is cleared, with the pond and the base of ice.
  root.add(box(2.92, 0.03, 2.92, SNOW_BLUE), box(2.36, 0.05, 1.72, ICE_DARK, [0, 0.03, Z]), box(2.24, 0.05, 1.6, ICE_LIGHT, [0, 0.08, Z]));
  root.add(part(new THREE.CylinderGeometry(0.66, 0.66, 0.02, 28), SNOW, [0, 0.036, 0.92], { scale: [1.35, 1, 0.68] }), part(new THREE.CylinderGeometry(0.6, 0.6, 0.02, 28), ice, [0, 0.042, 0.92], { scale: [1.35, 1, 0.66] }));
  const towers = [[-0.92, -0.94, 0.86], [0.92, -0.94, 0.86], [-0.92, 0.18, 0.72], [0.92, 0.18, 0.72]], hall = 0.52;
  if (stage === 0) {
    root.add(posts(0.016, 0.2, P.woodDark, [[-1, floor, -1.1], [1, floor, -1.1], [-1, floor, 0.3], [1, floor, 0.3]]), boxes(2, 0.008, 0.008, P.cream, [[0, floor + 0.17, -1.1], [0, floor + 0.17, 0.3]]), many(new THREE.BoxGeometry(0.2, 0.12, 0.14), ice, [[-0.4, floor, -0.5], [-0.18, floor, -0.48, 0.2], [-0.3, floor + 0.121, -0.5, 0.1], [0.5, floor, -0.2, 0.7], [0.62, floor, -0.6, 0.3]]), blocks(0.9, 1.2, 0.03));
    root.add(at([-1.05, 0.03, 1.15], 0.6, sledge(P.wood, false)), crane(1.15, [0.1, floor, -0.85], ticks));
  }
  // Stage 2: the walls of the hall, and the towers begin.
  if (stage >= 1) {
    const high = stage === 1 ? 0.38 : hall;
    root.add(box(1.72, high, 0.98, ICE, [0, floor, Z]), box(1.78, 0.05, 1.04, ICE_DARK, [0, floor, Z]));
    if (stage >= 2) root.add(box(1.8, 0.05, 1.06, SNOW, [0, floor + hall, Z]), boxes(0.09, 0.07, 0.05, ICE_LIGHT, Array.from({ length: 9 }, (_, i) => [-0.8 + i * 0.2, floor + hall + 0.05, Z + 0.49])));
    for (const x of [-0.68, -0.44, 0.44, 0.68]) root.add(archWindow(0.13, 0.32, [x, floor + 0.09, Z + 0.492], 0, stage >= 3 ? glow : ICE_DARK, SNOW));
    for (const s of [-1, 1]) for (const z of [-0.62, -0.2]) root.add(archWindow(0.13, 0.32, [s * 0.862, floor + 0.09, z], s * HALF, stage >= 3 ? glow : ICE_DARK, SNOW));
    for (const [x, z, h] of towers) root.add(cyl(0.165, 0.19, stage === 1 ? 0.34 : h, ICE_LIGHT, [x, floor, z], { sides: 10 }), cyl(0.2, 0.21, 0.05, ICE_DARK, [x, floor, z], { sides: 10 }));
    root.add(cyl(0.4, 0.42, stage === 1 ? 0.5 : 1.02, ICE, [0, floor, Z - 0.05], { sides: 14 }));
  }
  if (stage === 1) root.add(scaffold(1.1, 0.5, [0, floor, Z + 0.62]), crane(1.5, [1.12, floor, -0.35], ticks), many(new THREE.BoxGeometry(0.2, 0.12, 0.14), ice, [[-1.1, 0.03, 0.7], [-1.1, 0.151, 0.7, 0.2], [-1.12, 0.03, 0.88, 0.1]]), blocks(1, 1.2, 0.03));
  // Stage 3: towers and keep at their full height.
  if (stage >= 2) {
    for (const [x, z, h] of towers) root.add(cyl(0.215, 0.17, 0.07, SNOW, [x, floor + h, z], { sides: 10 }), archWindow(0.075, 0.18, [x, floor + h - 0.28, z + 0.158], 0, stage >= 3 ? glow : ICE_DARK, SNOW));
    root.add(cyl(0.47, 0.41, 0.08, SNOW, [0, floor + 1.02, Z - 0.05], { sides: 14 }), cyl(0.3, 0.33, 0.3, ICE_LIGHT, [0, floor + 1.1, Z - 0.05], { sides: 12 }));
    root.add(...[-1, 0, 1].map(i => archWindow(0.11, 0.26, [sin(i * 0.62) * 0.395, floor + 0.69, Z - 0.05 + cos(i * 0.62) * 0.395], i * 0.62, stage >= 3 ? glow : ICE_DARK, SNOW)));
    // the porch with its great door
    root.add(box(0.5, 0.44, 0.2, ICE_LIGHT, [0, floor, Z + 0.55]), at([0, floor, Z + 0.652], 0, box(0.24, 0.3, 0.02, SNOW), door([0, 0, 0.012], 0.17, 0.25, P.roofTeal)));
  }
  if (stage === 2) root.add(scaffold(0.9, 1.15, [0, floor, Z + 0.76]), crane(1.9, [-0.5, floor + 0.05, 0.5], ticks), blocks(1, 1.2, 0.03));
  // Stage 4: spires of clear ice, and light behind the windows.
  if (stage >= 3) {
    for (const [x, z, h] of towers) root.add(cone(0.2, 0.5, ice, [x, floor + h + 0.07, z], { sides: 8 }), ball(0.028, metal, [x, floor + h + 0.585, z]));
    root.add(cone(0.36, 0.86, ice, [0, floor + 1.4, Z - 0.05], { sides: 10 }), ring(0.31, 0.018, metal, [0, floor + 1.4, Z - 0.05], { rot: [HALF, 0, 0] }));
    for (let i = 0; i < 6; i++) { const a = i * PI / 3 + PI / 6; root.add(cone(0.055, 0.26, ice, [sin(a) * 0.42, floor + 1.1, Z - 0.05 + cos(a) * 0.42], { sides: 6 })); }
    root.add(...[-1, 1].map(s => cone(0.075, 0.26, ice, [s * 0.21, floor + 0.44, Z + 0.55], { sides: 6 })), taper(0.4, 0.13, 0.2, 0.03, 0.16, SNOW, [0, floor + 0.44, Z + 0.55]));
    for (const s of [-1, 1]) root.add(dome(0.17, ICE_LIGHT, [s * 0.56, floor + hall + 0.05, Z], 0.95), cone(0.03, 0.16, ice, [s * 0.56, floor + hall + 0.2, Z], { sides: 6 }));
    root.add(box(0.54, 0.05, 0.14, ICE_LIGHT, [0, 0.03, Z + 0.93]), box(0.46, 0.1, 0.12, SNOW, [0, 0.03, Z + 0.83]));
  }
  if (stage === 3) root.add(scaffold(0.7, 0.62, [-0.66, floor, 0.32]), crane(1.3, [1.18, floor, 0.02], ticks), blocks(-1.1, 1.2, 0.03));
  if (done) {
    // a golden star on the highest spire turns slowly
    const star = live([0, floor + 2.32, Z - 0.05], ...[0, 1, 2].map(i => part(new THREE.OctahedronGeometry(0.095), metal, [0, 0, 0], { rot: [0, 0, i * PI / 3], scale: [0.34, 1, 0.34] })));
    root.add(star); ticks.push(t => { star.rotation.y = t * 0.5; });
    for (const [x, z, h] of towers.slice(2)) flag(root, [x, floor + h + 0.56, z], 0.2, x < 0 ? P.heart : P.gold, ticks);
    for (const [x, z, s] of [[-1.3, -1.25, 1.5], [1.3, -1.25, 1.35], [-1.28, 0.62, 1.05], [1.28, 0.6, 1.15], [-1.32, -0.35, 0.9], [1.32, -0.4, 0.8]]) root.add(crystals(x, z, s, r, 5));
    // swans of ice beside the stairs
    for (const s of [-1, 1]) root.add(at([s * 0.44, 0.03, 0.42], s * -0.5, cyl(0.075, 0.09, 0.07, ICE_DARK, [0, 0, 0], { sides: 8 }), ball(0.075, ice, [0, 0.115, -0.01], { scale: [0.75, 0.7, 1.15] }), beam([0, 0.14, 0.055], [0, 0.23, 0.075], 0.026, ice), ball(0.026, ice, [0, 0.24, 0.088]), cone(0.012, 0.035, P.gold, [0, 0.225, 0.115], { sides: 5 })));
    root.add(...[[-0.98, 0.56], [0.98, 0.56], [-0.98, 1.3], [0.98, 1.3]].map(([x, z]) => streetLamp(x, z, 0.3)));
    // two couples on the pond
    const pair = (a, b) => group(...[[-0.034, a, P.roofPlum], [0.034, b, P.roofTeal]].flatMap(([x, dress, hair]) => [cone(0.036, 0.1, dress, [x, 0, 0], { sides: 7 }), ball(0.021, '#e3ab7c', [x, 0.112, 0]), ball(0.022, hair, [x, 0.121, -0.006], { detail: 0 })]), box(0.07, 0.01, 0.01, P.cream, [0, 0.066, 0.012]));
    const couples = [live([0, 0.053, 0.92], pair(P.heart, '#34506e')), live([0, 0.053, 0.92], pair(P.gold, P.roofPlum))]; root.add(...couples);
    ticks.push(t => couples.forEach((c, i) => { const a = t * 0.35 + i * PI; c.position.set(cos(a) * 0.5, 0.053, 0.92 + sin(a) * 0.24); c.rotation.y = -t * 1.3 + i; }));
  }
  return finish(root, ticks);
}

export const models = { IceCellar, SledgeRun, IcePalace };
