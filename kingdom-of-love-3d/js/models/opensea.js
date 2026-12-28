// What stands on the special islands of the open sea: the volcano with its glassworks and forges, the ruins with their dig sites and museums. Four levels each.
import * as THREE from 'three';
import { PALETTE as P, glow, metal, water, rngFrom, part, box, cyl, cone, ball, prism, bake } from '../kit.js';
import { mix, dark, group, at, live, cabin, pane, door, vent, chimney, bush, flower, sack, lantern, beam, flag, finish } from './buildings.js';

const LAVA = '#ff8a3c', ROCK = '#5d5358', ROCK_LIGHT = '#7b6d6c', ASH = '#4a4249', MARBLE = '#f3e8d6', MARBLE_DARK = '#d6c7ae', EARTH = '#a97a4d', EARTH_DARK = '#87592f', CLAY = '#c8794a', GLASS = ['#58b6c4', '#8ed0a4', '#f0a5b6', '#f3c65a', '#a98fd6'];

/** A round vase or bottle of coloured glass. */
const vase = (pos, s, color) => at(pos, 0, cyl(0.016 * s, 0.026 * s, 0.03 * s, color, [0, 0, 0], { sides: 7 }), ball(0.032 * s, color, [0, 0.05 * s, 0], { scale: [1, 1.1, 1] }), cyl(0.02 * s, 0.011 * s, 0.045 * s, color, [0, 0.076 * s, 0], { sides: 7 }));
/** An old jar of clay. */
const jar = (pos, s = 1, lying = 0) => { const g = at(pos, 0, cyl(0.036 * s, 0.018 * s, 0.045 * s, CLAY, [0, 0, 0], { sides: 8 }), cyl(0.02 * s, 0.036 * s, 0.035 * s, CLAY, [0, 0.045 * s, 0], { sides: 8 }), cyl(0.027 * s, 0.021 * s, 0.018 * s, dark(CLAY), [0, 0.078 * s, 0], { sides: 8 })); g.rotation.z = lying; return g; };
/** A marble column on its foot. h: up to the capital, which a broken one has not. */
const column = (pos, h, r = 0.032, whole = true) => at(pos, 0, box(r * 2.9, 0.022, r * 2.9, MARBLE_DARK), cyl(r * 0.86, r, h, MARBLE, [0, 0.02, 0], { sides: 9 }), ...(whole ? [box(r * 2.8, 0.026, r * 2.8, MARBLE_DARK, [0, h + 0.018, 0])] : []));
/** A handful of stones around a place. */
const stones = (r, n, [x, z], wide, colors, size = 0.03) => Array.from({ length: n }, () => ball(size * (0.6 + r() * 0.8), colors[Math.floor(r() * colors.length)], [x + (r() - 0.5) * wide, size * 0.3, z + (r() - 0.5) * wide], { detail: 0, scale: [1, 0.75, 1] }));

// ---------- volcano ----------
function Glassworks(level, seed) {
  const r = rngFrom(seed), root = group(), ticks = [];
  root.add(box(0.94, 0.014, 0.92, '#c9b18c'));
  // the furnace: a brick dome with a mouth that glows by day and night
  const x = level >= 3 ? -0.2 : -0.16, z = -0.16, s = 0.86 + level * 0.09, brick = mix(P.roofRed, CLAY, 0.55), y = 0.014;
  root.add(cyl(0.21 * s, 0.23 * s, 0.13 * s, brick, [x, y, z], { sides: 12 }), cyl(0.235 * s, 0.24 * s, 0.03, P.stone, [x, y, z], { sides: 12 }),
    part(new THREE.SphereGeometry(0.21 * s, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2), dark(brick, 0.1), [x, y + 0.13 * s, z], { scale: [1, 0.85, 1] }),
    box(0.13 * s, 0.12 * s, 0.06, P.stoneDark, [x, y + 0.03, z + 0.2 * s]), box(0.085 * s, 0.075 * s, 0.07, LAVA, [x, y + 0.045, z + 0.2 * s]), box(0.05 * s, 0.045 * s, 0.076, glow, [x, y + 0.052, z + 0.2 * s]));
  root.add(chimney([x, y + 0.24 * s, z - 0.05], 0.2 + level * 0.075, 0.085 + level * 0.008));
  if (level >= 4) for (let i = 0; i < 3; i++) root.add(box(0.13, 0.016, 0.13, i % 2 ? P.gold : P.stoneLight, [x, y + 0.33 + i * 0.1, z - 0.05]));
  // the hall beside it, with a wall of coloured panes later on
  if (level >= 2) {
    const w = 0.3 + (level - 2) * 0.04, hx = 0.24, h = 0.19 + level * 0.025;
    root.add(at([hx, y, -0.2], 0, cabin(w, h, 0.13, 0.36, P.cream, level >= 4 ? P.roofTeal : level === 3 ? P.roofPlum : P.roofSlate, { rows: 3 }), door([0.07, 0, 0.182], 0.085, 0.15, P.woodDark)));
    root.add(pane([hx - 0.07, y + 0.12, -0.015], 0.075, 0.085));
    if (level >= 3) for (let i = 0; i < 4; i++) root.add(box(0.05, 0.05, 0.012, GLASS[i], [hx + (i - 1.5) * 0.056, y + h + 0.01 + (i === 0 || i === 3 ? 0 : 0.022), -0.018]));
  }
  // sand and timber that wait, and what was blown today
  root.add(cone(0.09, 0.08, P.sand, [-0.37, y, 0.16], { sides: 7 }), cone(0.06, 0.05, dark(P.sand, 0.08), [-0.3, y, 0.23], { sides: 6 }));
  for (let i = 0; i < 2 + level; i++) root.add(part(new THREE.CylinderGeometry(0.02, 0.02, 0.17, 6), i % 2 ? P.wood : P.woodLight, [-0.4 + (i % 3) * 0.042, y + 0.02 + Math.floor(i / 3) * 0.036, 0.37], { rot: [Math.PI / 2, 0, 0] }));
  const shelf = 0.16, long = 0.26 + level * 0.035;
  root.add(box(long, 0.02, 0.15, P.woodLight, [shelf, y + 0.09, 0.26]), ...[-1, 1].flatMap(a => [-1, 1].map(b => box(0.018, 0.09, 0.018, P.woodDark, [shelf + a * (long / 2 - 0.02), y, 0.26 + b * 0.055]))));
  for (let i = 0; i < 2 + level; i++) root.add(vase([shelf + ((i + 0.5) / (2 + level) - 0.5) * long * 0.92, y + 0.11, 0.245 + (i % 2) * 0.035], 0.75 + r() * 0.25 + (i % 2) * 0.25, GLASS[(i + seed) % GLASS.length]));
  // the glassblower's pipe with a bubble that slowly grows
  const bubble = live([-0.05, y + 0.14, 0.2], ball(0.045, water, [0, 0, 0]), ball(0.03, LAVA, [0, 0, 0]));
  root.add(bubble, beam([x + 0.03, y + 0.02, z + 0.27], [-0.05, y + 0.13, 0.2], 0.012, P.iron));
  ticks.push(t => { bubble.scale.setScalar(0.75 + 0.35 * (0.5 + 0.5 * Math.sin(t * 1.1 + seed))); });
  if (level >= 4) { // the masterpiece: a tall flower of glass
    root.add(box(0.11, 0.05, 0.11, P.stoneLight, [0.38, y, 0.4]), cyl(0.01, 0.012, 0.16, GLASS[1], [0.38, y + 0.05, 0.4], { sides: 6 }), ball(0.028, GLASS[3], [0.38, y + 0.23, 0.4]));
    for (let i = 0; i < 6; i++) root.add(ball(0.03, GLASS[2], [0.38 + Math.cos(i * 1.047) * 0.045, y + 0.225, 0.4 + Math.sin(i * 1.047) * 0.045], { scale: [1, 0.55, 1] }));
    flag(root, [0.24, y + 0.41, -0.36], 0.22, P.heart, ticks);
  }
  root.add(lantern([0.44, 0.17, 0.12]), box(0.014, 0.17, 0.014, P.woodDark, [0.44, 0, 0.12]));
  return finish(root, ticks);
}

function Forge(level, seed) {
  const r = rngFrom(seed), root = group(), ticks = [], y = 0.014, h = 0.2 + level * 0.03, wall = level >= 3 ? P.stoneLight : P.stone, roof = level >= 4 ? P.roofRed : level >= 2 ? P.roofSlate : P.woodDark;
  root.add(box(0.94, 0.014, 0.92, '#a89a8c'));
  // the smithy, built against the rock
  root.add(...stones(r, 5, [-0.1, -0.4], 0.6, [ROCK, ROCK_LIGHT], 0.09));
  root.add(at([-0.17, y, -0.19], Math.PI / 2, cabin(0.36, h, 0.15, 0.46, wall, roof, { rows: 3 })));
  root.add(door([-0.27, y, -0.005], 0.1, 0.16, P.woodDark), pane([-0.13, y + 0.13, -0.002], 0.08, 0.08));
  root.add(chimney([-0.32, y + h - 0.02, -0.26], 0.26 + level * 0.05, 0.1));
  if (level >= 4) root.add(chimney([0.0, y + h - 0.02, -0.26], 0.28, 0.085));
  // the hearth under its own roof
  const hx = 0.26;
  root.add(...[-1, 1].flatMap(a => [-1, 1].map(b => box(0.026, 0.25 + (b > 0 ? 0.075 : 0), 0.026, P.wood, [hx + a * 0.15, y, -0.17 + b * 0.14]))), part(new THREE.BoxGeometry(0.37, 0.022, 0.37), roof, [hx, y + 0.295, -0.17], { rot: [-0.26, 0, 0] }));
  root.add(box(0.2, 0.1, 0.16, P.stoneDark, [hx, y, -0.22]), box(0.14, 0.02, 0.1, LAVA, [hx, y + 0.095, -0.22]), box(0.08, 0.02, 0.06, glow, [hx, y + 0.102, -0.22]));
  if (level >= 3) root.add(box(0.05, 0.3, 0.05, P.stoneDark, [hx + 0.02, y + 0.12, -0.33]), vent([hx + 0.02, y + 0.42, -0.33]));
  // anvil and hammer
  root.add(cyl(0.05, 0.055, 0.075, P.wood, [0.08, y, 0.17], { sides: 8 }), box(0.045, 0.03, 0.04, P.iron, [0.08, y + 0.075, 0.17]), box(0.12, 0.028, 0.05, '#6a6b78', [0.08, y + 0.1, 0.17]), box(0.05, 0.008, 0.022, LAVA, [0.07, y + 0.128, 0.17]));
  const hammer = live([0.2, y + 0.14, 0.17], box(0.13, 0.014, 0.014, P.woodLight, [-0.045, 0, 0]), box(0.032, 0.05, 0.034, P.iron, [-0.11, -0.018, 0]));
  root.add(hammer); ticks.push(t => { const k = (t * 1.1 + seed * 0.3) % 2.4; hammer.rotation.z = k < 1.2 ? -Math.abs(Math.sin(k * Math.PI / 0.6)) * 0.75 : 0; });
  // ore, bars of iron, and what is made of them
  root.add(at([-0.36, y, 0.31], 0.35, box(0.17, 0.07, 0.12, P.woodDark, [0, 0.02, 0]), ...stones(r, 5, [0, 0], 0.11, [ROCK, '#8a5a4a'], 0.032).map(m => { m.position.y = 0.1; return m; })));
  for (let i = 0; i < 2 + level * 2; i++) root.add(box(0.1, 0.022, 0.03, i % 2 ? '#8c8f9c' : '#767988', [-0.12 + (i % 2) * 0.012, y + Math.floor(i / 3) * 0.024, 0.32 + (i % 3) * 0.038]));
  if (level >= 2) root.add(cyl(0.05, 0.05, 0.09, P.wood, [0.37, y, 0.1], { sides: 9 }), cyl(0.043, 0.043, 0.012, water, [0.37, y + 0.083, 0.1], { sides: 9 }), cyl(0.053, 0.053, 0.012, P.iron, [0.37, y + 0.055, 0.1], { sides: 9 }));
  if (level >= 3) { // a gate of wrought iron, waiting for its buyer
    root.add(...[0, 1, 2, 3, 4].map(i => box(0.012, 0.13 + Math.sin(i / 4 * Math.PI) * 0.05, 0.012, P.iron, [0.2 + i * 0.045, y, 0.38])), box(0.2, 0.012, 0.012, P.iron, [0.29, y + 0.1, 0.38]), box(0.2, 0.012, 0.012, P.iron, [0.29, y + 0.03, 0.38]));
    root.add(...[1, 2, 3].map(i => ball(0.011, metal, [0.2 + i * 0.045, y + 0.14 + Math.sin(i / 4 * Math.PI) * 0.05, 0.38], { detail: 0 })));
  }
  if (level >= 4) flag(root, [-0.4, y + h + 0.05, -0.19], 0.32, P.gold, ticks);
  root.add(lantern([-0.44, 0.17, 0.05]), box(0.014, 0.17, 0.014, P.woodDark, [-0.44, 0, 0.05]));
  return finish(root, ticks);
}

/** Two tiles by two: a sleeping cone of dark rock, with fire deep in it. */
function Crater(level, seed) {
  const r = rngFrom(seed), root = group(), SIDES = 14, TOP = 0.74, rocks = [ROCK, ROCK_LIGHT, ASH, mix(ROCK, '#8a5a4a', 0.35)];
  // the slope, one wedge at a time, no two alike
  const rim = Array.from({ length: SIDES }, () => ({ h: TOP - 0.09 + r() * 0.16, r: 0.36 + r() * 0.05 })), foot = Array.from({ length: SIDES }, () => 0.84 + r() * 0.12), waist = Array.from({ length: SIDES }, () => 0.58 + r() * 0.07);
  const spot = (i, d, y) => { const a = i / SIDES * Math.PI * 2; return [Math.cos(a) * d, y, Math.sin(a) * d]; };
  const face = (color, ...pts) => { const g = new THREE.BufferGeometry(), v = []; for (let i = 1; i < pts.length - 1; i++) v.push(...pts[0], ...pts[i], ...pts[i + 1]); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(v.length / 3 * 2).fill(0), 2)); g.computeVertexNormals(); return part(g, color); };
  for (let i = 0; i < SIDES; i++) {
    const j = (i + 1) % SIDES, pick = () => rocks[Math.floor(r() * rocks.length)];
    root.add(face(pick(), spot(i, foot[i], 0), spot(i, waist[i], 0.36), spot(j, waist[j], 0.36), spot(j, foot[j], 0)));
    root.add(face(pick(), spot(i, waist[i], 0.36), spot(i, rim[i].r, rim[i].h), spot(j, rim[j].r, rim[j].h), spot(j, waist[j], 0.36)));
    root.add(face(mix(ASH, '#a8452a', 0.35), spot(i, rim[i].r, rim[i].h), spot(i, 0.24, TOP - 0.24), spot(j, 0.24, TOP - 0.24), spot(j, rim[j].r, rim[j].h)));
  }
  // the lake of fire: it glows a little by day, and lights the rim at night
  root.add(cyl(0.27, 0.27, 0.02, '#d8522a', [0, TOP - 0.25, 0], { sides: SIDES }), cyl(0.18, 0.21, 0.018, LAVA, [0.02, TOP - 0.236, 0.01], { sides: 9 }), cyl(0.07, 0.09, 0.012, glow, [0.03, TOP - 0.222, 0.02], { sides: 7 }));
  for (let i = 0; i < 4; i++) root.add(ball(0.045 + r() * 0.03, ASH, [Math.cos(i * 1.7 + 1) * 0.17, TOP - 0.235, Math.sin(i * 1.7 + 1) * 0.17], { detail: 0, scale: [1, 0.45, 1] }));
  // an old stream that ran down towards the player and went cold, warm only in its cracks
  root.add(beam([0.06, TOP - 0.05, 0.4], [0.12, 0.35, 0.65], 0.075, ASH), beam([0.12, 0.35, 0.64], [0.2, 0.02, 0.9], 0.085, ASH), beam([0.075, TOP - 0.05, 0.42], [0.125, 0.4, 0.655], 0.026, '#d8522a'), beam([0.135, 0.33, 0.7], [0.18, 0.13, 0.86], 0.02, '#d8522a'));
  for (let i = 0; i < 11; i++) { const a = i * 0.571 + r() * 0.4, d = 0.88 + r() * 0.07; root.add(ball(0.045 + r() * 0.05, rocks[i % rocks.length], [Math.cos(a) * d, 0.02, Math.sin(a) * d], { detail: 0, scale: [1, 0.8, 1] })); }
  for (const [x, z] of [[-0.86, 0.8], [0.84, 0.82], [-0.82, -0.84], [0.86, -0.8]]) root.add(bush([x, 0, z], 0.05 + r() * 0.03));
  root.add(vent([0, TOP - 0.1, 0]));
  return bake(root);
}

// ---------- ruins ----------
function DigSite(level, seed) {
  const r = rngFrom(seed), root = group(), ticks = [], w = 0.5 + level * 0.05, x = -0.12, z = 0.1;
  root.add(box(0.94, 0.012, 0.92, '#c2a475'));
  // the pit: steps of earth around what comes to light
  root.add(box(w + 0.07, 0.05, 0.028, EARTH, [x, 0, z - 0.25]), box(w + 0.07, 0.035, 0.028, EARTH, [x, 0, z + 0.25]), box(0.028, 0.05, 0.5, EARTH, [x - w / 2 - 0.02, 0, z]), box(0.028, 0.04, 0.5, EARTH, [x + w / 2 + 0.02, 0, z]), box(w, 0.02, 0.47, EARTH_DARK, [x, 0, z]));
  for (let i = 1; i < 3; i++) root.add(box(0.006, 0.008, 0.48, P.cream, [x - w / 2 + w * i / 3, 0.052, z]));
  root.add(box(w, 0.008, 0.006, P.cream, [x, 0.052, z]));
  // a floor of small stones: more of it with every level
  const FLOOR = [P.cream, P.roofTeal, CLAY, P.gold, MARBLE_DARK], n = 3 + level;
  for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) if (r() < 0.35 + level * 0.16) root.add(box(0.042, 0.01, 0.042, FLOOR[(i * 2 + j * 3 + seed) % FLOOR.length], [x - w / 2 + 0.045 + i * 0.048, 0.018, z - 0.17 + j * 0.048]));
  root.add(jar([x + w / 2 - 0.09, 0.03, z + 0.12], 0.95, 1.2), column([x + w / 2 - 0.1, 0.012, z - 0.12], 0.06 + level * 0.055, 0.034, level >= 3));
  if (level >= 2) root.add(column([x + 0.04, 0.012, z - 0.15], 0.05 + level * 0.05, 0.034, level >= 4), jar([x + 0.02, 0.02, z + 0.14], 0.8));
  // earth, barrow and spade
  root.add(cone(0.13, 0.13, EARTH, [0.34, 0.012, 0.32], { sides: 7 }), cone(0.08, 0.07, EARTH_DARK, [0.24, 0.012, 0.39], { sides: 6 }), beam([0.33, 0.1, 0.32], [0.38, 0.3, 0.34], 0.014, P.woodLight), box(0.05, 0.012, 0.014, P.woodDark, [0.383, 0.3, 0.342]));
  root.add(at([-0.36, 0.012, 0.41], 1.2, box(0.09, 0.05, 0.13, P.roofTeal, [0, 0.035, 0]), beam([-0.035, 0.05, 0.06], [-0.035, 0.08, 0.16], 0.011, P.woodDark), beam([0.035, 0.05, 0.06], [0.035, 0.08, 0.16], 0.011, P.woodDark), part(new THREE.CylinderGeometry(0.03, 0.03, 0.016, 8), P.iron, [0, 0.03, -0.075], { rot: [0, 0, Math.PI / 2] })));
  // the tent of the diggers, a hut later on
  if (level < 3) root.add(at([0.28, 0.012, -0.29], 0.25, prism([[-0.15, 0], [0.15, 0], [0, 0.22]], 0.24, P.cream), prism([[-0.05, 0], [0.05, 0], [0, 0.14]], 0.25, P.woodDark), box(0.012, 0.25, 0.012, P.wood, [0, 0, 0.125])));
  else root.add(at([0.27, 0.012, -0.28], 0, cabin(0.27, 0.17, 0.11, 0.24, P.woodLight, level >= 4 ? P.roofPlum : P.roofTeal, { rows: 2 }), door([-0.05, 0, 0.122], 0.075, 0.125, P.woodDark), pane([0.065, 0.1, 0.122], 0.055, 0.06)));
  if (level >= 2) { // a table with what was found today
    root.add(box(0.2, 0.016, 0.09, P.woodLight, [-0.29, 0.1, -0.32]), box(0.016, 0.1, 0.08, P.woodDark, [-0.37, 0, -0.32]), box(0.016, 0.1, 0.08, P.woodDark, [-0.21, 0, -0.32]), jar([-0.34, 0.116, -0.32], 0.55), ball(0.014, metal, [-0.27, 0.126, -0.31], { detail: 0 }), box(0.04, 0.012, 0.03, MARBLE, [-0.23, 0.116, -0.33]));
  }
  if (level >= 3) { // a lift for heavy stones
    const load = live([-0.1, 0.3, -0.13], box(0.006, 0.16, 0.006, P.stoneLight, [0, 0, 0]), box(0.09, 0.06, 0.06, MARBLE, [0, -0.06, 0]));
    root.add(beam([-0.24, 0.01, -0.2], [-0.1, 0.5, -0.13], 0.02, P.wood), beam([0.05, 0.01, -0.22], [-0.1, 0.5, -0.13], 0.02, P.wood), beam([-0.1, 0.01, 0.09], [-0.1, 0.5, -0.13], 0.02, P.wood), load);
    ticks.push(t => { load.position.y = 0.29 + Math.sin(t * 0.7 + seed) * 0.035; });
  }
  if (level >= 4) flag(root, [0.42, 0.012, -0.12], 0.44, P.heart, ticks);
  root.add(lantern([-0.44, 0.15, 0.1]), box(0.014, 0.15, 0.014, P.woodDark, [-0.44, 0, 0.1]));
  return finish(root, ticks);
}

function Museum(level, seed) {
  const root = group(), ticks = [], w = 0.62 + level * 0.055, d = 0.42 + (level >= 3 ? 0.06 : 0), z = -0.13, h = 0.24 + level * 0.035, posts = level >= 3 ? 6 : level === 2 ? 5 : 4, front = z + d / 2, roof = level >= 4 ? P.roofTeal : level >= 2 ? P.roofRose : CLAY;
  root.add(box(0.94, 0.012, 0.92, '#cdbb96'));
  root.add(box(w + 0.12, 0.03, d + 0.2, MARBLE_DARK, [0, 0.012, z + 0.03]), box(w + 0.07, 0.03, d + 0.15, MARBLE, [0, 0.042, z + 0.03]));
  root.add(box(w - 0.06, h, d - 0.04, P.cream, [0, 0.072, z]));
  for (let i = 0; i < posts; i++) root.add(column([((i + 0.5) / posts - 0.5) * (w - 0.01), 0.072, front + 0.045], h - 0.045, 0.024));
  root.add(box(w + 0.06, 0.04, d + 0.13, MARBLE_DARK, [0, 0.072 + h, z + 0.025]), prism([[-(w + 0.05) / 2, 0], [(w + 0.05) / 2, 0], [0, 0.13 + level * 0.01]], d + 0.11, MARBLE, [0, 0.112 + h, z + 0.025]));
  const rise = 0.13 + level * 0.01, half = (w + 0.05) / 2, tilt = Math.atan2(rise, half);
  for (const s of [-1, 1]) root.add(part(new THREE.BoxGeometry(Math.hypot(half, rise) + 0.03, 0.022, d + 0.15), roof, [s * half / 2, 0.125 + h + rise / 2, z + 0.025], { rot: [0, 0, -s * tilt] }));
  root.add(ball(0.034, metal, [0, 0.112 + h + rise * 0.42, front + 0.082], { scale: [1, 1, 0.5] }));
  // the door between the columns, and windows that show the finds
  root.add(door([0, 0.072, front - 0.02], 0.11, h * 0.66, P.roofTeal));
  for (const s of [-1, 1]) root.add(pane([s * w * 0.3, 0.072 + h * 0.5, front - 0.018], 0.07, 0.1));
  if (level >= 2) for (const s of [-1, 1]) root.add(box(0.075, 0.05, 0.075, P.stoneLight, [s * 0.34, 0.012, 0.31]), jar([s * 0.34, 0.062, 0.31], 1.15));
  if (level >= 3) root.add(cyl(0.12, 0.13, 0.08, MARBLE, [0, 0.112 + h + rise * 0.72, z], { sides: 12 }), part(new THREE.SphereGeometry(0.12, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2), roof, [0, 0.19 + h + rise * 0.72, z]), ball(0.02, metal, [0, 0.325 + h + rise * 0.72, z]));
  if (level >= 4) { // the bronze horse before the steps, and flags at both corners
    const c = '#b07a3a';
    root.add(box(0.2, 0.06, 0.12, P.stoneLight, [0, 0.012, 0.36]), box(0.1, 0.045, 0.045, c, [0, 0.12, 0.36]), ...[-1, 1].flatMap(a => [-1, 1].map(b => box(0.014, 0.055, 0.014, c, [a * 0.04, 0.072, 0.36 + b * 0.014]))), beam([0.045, 0.15, 0.36], [0.08, 0.21, 0.36], 0.03, c), box(0.05, 0.024, 0.026, c, [0.095, 0.2, 0.36]), beam([-0.05, 0.16, 0.36], [-0.08, 0.1, 0.36], 0.014, dark(c)));
    flag(root, [-w / 2 - 0.02, 0.1 + h, front], 0.24, P.heart, ticks); flag(root, [w / 2 + 0.02, 0.1 + h, front], 0.24, P.gold, ticks);
  } else root.add(flower([-0.42, 0.012, 0.42], P.heart), flower([0.42, 0.012, 0.42], P.gold), flower([-0.36, 0.012, 0.44], P.cream), flower([0.36, 0.012, 0.44], P.roofRose));
  for (const s of [-1, 1]) root.add(bush([s * 0.42, 0.012, 0.18], 0.045 + level * 0.006, level >= 2 ? P.roofRose : undefined));
  root.add(lantern([-0.2, 0.15, 0.4]), box(0.014, 0.15, 0.014, P.woodDark, [-0.2, 0, 0.4]));
  return finish(root, ticks);
}

/** What is left of a house: a corner of old stones with ivy and a broken column. */
function OldWall(level, seed) {
  const r = rngFrom(seed), root = group(), pale = [MARBLE, MARBLE_DARK, P.stone, P.stoneLight], along = r() < 0.5;
  const row = (len, high, place, turn) => {
    const n = Math.round(len / 0.13);
    for (let i = 0; i < n; i++) { const up = Math.max(1, Math.round(high * (1 - Math.abs(i / (n - 1) - 0.35) * 0.9) + (r() - 0.5) * 1.6)); for (let j = 0; j < up; j++) place.add(box(0.12 + r() * 0.012, 0.075, 0.12, pale[Math.floor(r() * 4)], [(i - (n - 1) / 2) * 0.13 + (j % 2) * 0.012, j * 0.076, 0], { rot: [0, (r() - 0.5) * 0.09, 0] })); }
    place.rotation.y = turn;
  };
  const long = at([0, 0, -0.24], 0), short = at([-0.33, 0, 0.06], 0);
  row(0.82, 5, long, 0); row(0.48, 3, short, Math.PI / 2);
  const all = group(long, short, column([0.26, 0, 0.18], 0.12 + r() * 0.16, 0.05, false));
  // the rest of the column lies in the grass
  all.add(part(new THREE.CylinderGeometry(0.043, 0.048, 0.2, 9), MARBLE, [0.02, 0.045, 0.34], { rot: [0, 0.4, Math.PI / 2] }), ...stones(r, 5, [0.05, 0.12], 0.5, pale, 0.035));
  for (let i = 0; i < 6; i++) all.add(ball(0.05 + r() * 0.025, i % 2 ? P.leaf : P.leafDark, [-0.36 + i * 0.075 + r() * 0.03, 0.05 + r() * 0.2, -0.165], { detail: 0, scale: [1, 1.1, 0.45] }));
  all.add(bush([0.38, 0, -0.1], 0.06), flower([0.12, 0, 0.05], P.cream), flower([-0.12, 0, 0.2], P.heart, 0.045));
  if (along) all.rotation.y = -Math.PI / 2;
  root.add(all);
  return bake(root);
}

export const models = { Glassworks, Forge, Crater, DigSite, Museum, OldWall };
