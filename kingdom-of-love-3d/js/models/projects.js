// What royal projects bring: Carousel, Balloon, SwanPool, MusicBox, LanternTree, Peacock, Telescope, CrystalHeart, WindHarp and FerrisWheel. One tile each, all of
// one level. look: which copy it is, 0 for the first; every copy has other colours.
import * as THREE from 'three';
import { PALETTE as P, glow, metal, water, rngFrom, part, box, cyl, cone, ball, prism } from '../kit.js';
import { mix, dark, group, at, live, bush, flower, heart, beam, finish } from './buildings.js';
import { ring, puffyHeart } from './landmarks.js';
import { round, limb, lathe, rose } from './keepsakes.js';

const { PI, sin, cos } = Math, HALF = PI / 2, TURN = PI * 2;
const MARBLE = '#f1ebe0', MARBLE_DARK = '#d8cfc0';
/** Three colours that go together, for every copy others. */
const TONES = [[P.heart, P.cream, P.roofTeal], ['#4f74d9', '#fff3e0', P.gold], [P.roofPlum, '#f6d9e4', '#8fc7b5'], ['#3f8f6b', '#fbeecb', P.roofRose], ['#ef8a3c', '#fff6df', '#50607a']];
const tone = look => TONES[(look ?? 0) % TONES.length];

// ---------- painted horses that go round ----------
function Carousel(level, seed, look) {
  const root = group(), ticks = [], [a, b, c] = tone(look), n = 10, y = 0.1, top = 0.56;
  root.add(cyl(0.45, 0.46, 0.05, P.stone, [0, 0, 0], { sides: 24 }), cyl(0.41, 0.42, 0.05, a, [0, 0.05, 0], { sides: 24 }), ring(0.415, 0.009, metal, [0, 0.096, 0], { rot: [HALF, 0, 0] }));
  const turning = live([0, 0, 0], cyl(0.395, 0.395, 0.012, P.woodLight, [0, y, 0], { sides: 24 }), cyl(0.075, 0.085, top - y, b, [0, y, 0], { sides: 10 }), ...round(5, w => at([sin(w) * 0.078, y + 0.25, cos(w) * 0.078], w, heart(0.075, 0.016, a, [0, 0, 0]))));
  // a tent of coloured slopes, with a valance of round flaps
  for (let i = 0; i < n; i++) {
    const p = i / n * TURN, q = (i + 1) / n * TURN, m = (p + q) / 2, r = 0.43, h = 0.2, g = new THREE.BufferGeometry(), v = [[0, top + h, 0], [sin(p) * r, top, cos(p) * r], [sin(q) * r, top, cos(q) * r]], low = v.map(([x, y, z]) => [x, y - 0.02, z]);
    g.setAttribute('position', new THREE.Float32BufferAttribute([...v, low[0], low[2], low[1], v[1], low[1], v[2], v[2], low[1], low[2]].flat(), 3)); g.computeVertexNormals();
    turning.add(part(g, i % 2 ? b : a), at([sin(m) * r * 0.95, top - 0.028, cos(m) * r * 0.95], m, box(0.235, 0.03, 0.012, i % 2 ? a : b, [0, 0, 0]), ball(0.013, glow, [0, -0.008, 0.012], { detail: 0 })));
  }
  turning.add(ball(0.028, metal, [0, top + 0.205, 0]), puffyHeart(0.1, 0.05, P.heart, [0, top + 0.28, 0]));
  root.add(turning);
  const horses = round(6, (w, i) => {
    const coat = [MARBLE, P.woodLight, '#fff6e6', '#8d6b52', MARBLE, '#c9b7a4'][i], saddle = i % 2 ? c : a, up = y + 0.13;
    turning.add(cyl(0.006, 0.006, top - y, metal, [sin(w) * 0.27, y, cos(w) * 0.27], { sides: 5 }));
    const horse = live([sin(w) * 0.27, up, cos(w) * 0.27], ball(0.042, coat, [0, 0, 0], { detail: 1, scale: [0.72, 0.85, 1.5], smooth: true }), limb([0, 0.014, 0.045], [0, 0.082, 0.078], 0.024, 0.016, coat), ball(0.019, coat, [0, 0.09, 0.095], { detail: 1, scale: [0.8, 0.85, 1.5], smooth: true }),
      box(0.036, 0.022, 0.036, saddle, [0, 0.026, 0]), box(0.01, 0.055, 0.016, saddle, [0, 0.045, 0.045], { rot: [0.45, 0, 0] }), limb([0, 0.012, -0.055], [0, -0.03, -0.085], 0.011, 0.005, saddle, 5),
      ...[[-1, 0.035, 0.07], [1, 0.045, 0.085], [-1, -0.04, -0.075], [1, -0.035, -0.055]].map(([s, z, to]) => limb([s * 0.016, -0.02, z], [s * 0.017, -0.085, to], 0.01, 0.006, coat, 5)));
    horse.rotation.y = w + HALF; turning.add(horse); return [horse, i, up];
  });
  ticks.push(t => { turning.rotation.y = t * 0.4 + seed; for (const [o, i, up] of horses) o.position.y = up + 0.035 + sin(t * 2.2 + i * 2.1) * 0.035; });
  return finish(root, ticks);
}

// ---------- a balloon on its ropes ----------
function Balloon(level, seed, look) {
  const root = group(), ticks = [], [a, b, c] = tone(look), y = 0.66, R = 0.27, n = 12;
  root.add(cyl(0.38, 0.4, 0.04, P.stone, [0, 0, 0], { sides: 18 }), cyl(0.31, 0.32, 0.02, P.woodLight, [0, 0.04, 0], { sides: 18 }));
  const air = live([0, 0, 0]);
  // the envelope: gores in turn of two colours, narrow towards the burner
  const outline = [[0.05, -0.33], [0.1, -0.27], [0.19, -0.15], [0.25, -0.03], [R, 0.07], [0.245, 0.17], [0.17, 0.245], [0.075, 0.28], [0.0001, 0.285]];
  for (let i = 0; i < n; i++) air.add(part(new THREE.LatheGeometry(outline.map(p => new THREE.Vector2(...p)), 2, i / n * TURN, TURN / n), i % 2 ? b : a, [0, y, 0], { smooth: true }));
  air.add(part(new THREE.TorusGeometry(R + 0.002, 0.009, 5, 26), metal, [0, y + 0.07, 0], { rot: [HALF, 0, 0], smooth: true }), ...round(4, w => at([sin(w) * (R + 0.004), y + 0.07, cos(w) * (R + 0.004)], w, puffyHeart(0.13, 0.05, c === P.gold ? P.heart : c, [0, 0, 0.012]))));
  air.add(box(0.115, 0.08, 0.115, P.wood, [0, 0.13, 0]), box(0.128, 0.016, 0.128, P.woodDark, [0, 0.202, 0]), box(0.128, 0.014, 0.128, P.woodDark, [0, 0.124, 0]), cyl(0.018, 0.022, 0.03, P.iron, [0, 0.285, 0], { sides: 8 }), cone(0.013, 0.045, glow, [0, 0.315, 0], { sides: 6 }));
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) air.add(beam([x * 0.055, 0.21, z * 0.055], [x * 0.042, y - 0.32, z * 0.042], 0.006, P.woodLight), ball(0.017, P.thatch, [x * 0.07, 0.17, z * 0.02], { detail: 0, scale: [0.8, 1.3, 0.8] }));
  root.add(air);
  // four pegs hold it; the ropes follow
  const ropes = round(4, w => {
    const x = sin(w) * 0.32, z = cos(w) * 0.32, rope = live([x, 0.07, z], part(new THREE.CylinderGeometry(0.0045, 0.0045, 1, 5), P.woodLight, [0, 0.5, 0]));
    root.add(box(0.03, 0.055, 0.03, P.woodDark, [x, 0.035, z]), rope); return [rope, new THREE.Vector3(x, 0.07, z), new THREE.Vector3(sin(w) * 0.07, 0.135, cos(w) * 0.07)];
  }, PI / 4);
  round(4, (w, i) => root.add(bush([sin(w) * 0.42, 0, cos(w) * 0.42], 0.045, i % 2 ? a : b)));
  const UP = new THREE.Vector3(0, 1, 0), to = new THREE.Vector3();
  const sway = t => {
    air.position.set(sin(t * 0.5 + seed) * 0.018, 0.03 + sin(t * 0.8 + seed) * 0.022, cos(t * 0.43) * 0.014); air.rotation.set(sin(t * 0.6) * 0.02, sin(t * 0.17) * 0.15, cos(t * 0.52 + seed) * 0.025);
    air.updateMatrix();
    for (const [rope, from, hold] of ropes) { to.copy(hold).applyMatrix4(air.matrix).sub(from); rope.scale.set(1, to.length(), 1); rope.quaternion.setFromUnitVectors(UP, to.normalize()); }
  };
  ticks.push(sway);
  const out = finish(root, ticks); sway(0); return out;
}

// ---------- two swans on their own water ----------
/** Beak towards +z. */
const swan = (white, beak) => [ball(0.075, white, [0, 0.04, 0], { detail: 2, scale: [0.72, 0.62, 1.25], smooth: true }), limb([0, 0.05, 0.075], [0, 0.125, 0.115], 0.021, 0.016, white), limb([0, 0.125, 0.115], [0, 0.185, 0.1], 0.016, 0.014, white), limb([0, 0.185, 0.1], [0, 0.215, 0.125], 0.014, 0.015, white), ball(0.0145, white, [0, 0.185, 0.1], { smooth: true }), ball(0.0165, white, [0, 0.125, 0.115], { smooth: true }),
  ball(0.022, white, [0, 0.214, 0.133], { detail: 2, scale: [0.85, 0.85, 1.15], smooth: true }), cone(0.0095, 0.036, beak, [0, 0.19, 0.166], { sides: 5, rot: [HALF + 0.2, 0, 0] }), ball(0.0065, P.iron, [0, 0.212, 0.152], { detail: 0 }),
  ...[-1, 1].map(s => ball(0.06, mix(white, '#cfd8e2', 0.25), [s * 0.036, 0.062, -0.018], { detail: 2, scale: [0.36, 0.52, 1.35], rot: [0.28, s * -0.12, 0], smooth: true })), cone(0.03, 0.06, white, [0, 0.055, -0.1], { sides: 6, rot: [-1.05, 0, 0] })];
function SwanPool(level, seed, look) {
  const root = group(), ticks = [], [a, b] = tone(look), rng = rngFrom(seed), black = (look ?? 0) % 2 === 1;
  root.add(cyl(0.46, 0.47, 0.03, P.stone, [0, 0, 0], { sides: 26 }), part(new THREE.LatheGeometry([[0.43, 0], [0.45, 0.06], [0.44, 0.085], [0.385, 0.085], [0.38, 0.03], [0.0001, 0.03]].map(p => new THREE.Vector2(...p)), 26), MARBLE, [0, 0.025, 0]), cyl(0.38, 0.38, 0.004, '#2c7f8c', [0, 0.058, 0], { sides: 26 }), cyl(0.386, 0.386, 0.005, water, [0, 0.088, 0], { sides: 26 }));
  round(9, (w, i) => root.add(at([sin(w) * 0.435, 0.108, cos(w) * 0.435], w, i % 3 ? rose([0, 0.004, -0.02], i % 2 ? a : b, 0.95) : ball(0.02, metal, [0, 0.012, -0.02]))));
  for (const [x, z, r] of [[-0.24, -0.17, 0.05], [-0.17, -0.235, 0.036], [0.26, 0.14, 0.045], [0.21, 0.215, 0.034]]) root.add(cyl(r, r, 0.004, rng() < 0.5 ? P.leaf : P.leafDark, [x, 0.094, z], { sides: 9 }), ball(r * 0.4, a, [x + 0.008, 0.11, z], { detail: 0 }));
  // face to face their necks make a heart, and they turn together
  const pair = live([0, 0.075, 0], at([0, 0, -0.17], 0, ...swan('#fffaf2', '#f28c28')), at([0, 0, 0.17], PI, ...swan(black ? '#3b3f4d' : '#fffaf2', black ? '#d1495b' : '#f28c28')));
  root.add(pair);
  const rings = [0, 1].map(() => { const o = live([0, 0.0945, 0], part(new THREE.TorusGeometry(0.3, 0.0035, 4, 30), '#bfeaf0', [0, 0, 0], { rot: [HALF, 0, 0] })); root.add(o); return o; });
  const heart3 = live([0, 0.4, 0], puffyHeart(0.09, 0.045, a, [0, 0, 0])); root.add(heart3);
  ticks.push(t => { pair.rotation.y = t * 0.16 + seed; pair.position.y = 0.075 + sin(t * 1.4) * 0.004; heart3.position.y = 0.41 + sin(t * 1.1) * 0.02; heart3.rotation.y = t * 0.6; rings.forEach((o, i) => { const k = (t * 0.22 + i / 2) % 1; o.scale.set(0.35 + k * 0.85, 1 - k * 0.7, 0.35 + k * 0.85); }); });
  return finish(root, ticks);
}

// ---------- a box with a dancing couple ----------
function MusicBox(level, seed, look) {
  const root = group(), ticks = [], [a, b, c] = tone(look), w = 0.62, d = 0.5, h = 0.2, y = 0.05;
  root.add(box(0.8, 0.03, 0.68, P.stone), ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => ball(0.032, metal, [x * (w / 2 - 0.03), 0.04, z * (d / 2 - 0.03)])));
  root.add(box(w, h, d, a, [0, y, 0]), box(w + 0.03, 0.022, d + 0.03, metal, [0, y - 0.004, 0]), box(w + 0.03, 0.022, d + 0.03, metal, [0, y + h - 0.012, 0]), box(w - 0.05, 0.014, d - 0.05, b, [0, y + h + 0.004, 0]));
  root.add(puffyHeart(0.13, 0.04, b, [0, y + h * 0.48, d / 2 + 0.004]), ...[-1, 1].flatMap(s => [heart(0.05, 0.02, P.gold, [s * 0.17, y + h * 0.5, d / 2]), at([s * w / 2, y + h * 0.5, 0], HALF, heart(0.085, 0.022, P.gold, [0, 0, 0]))]));
  // the lid stands open, with a mirror inside
  const lid = at([0, y + h + 0.008, -d / 2], 0, box(w, 0.4, 0.045, a, [0, 0, 0]), box(w - 0.07, 0.33, 0.01, '#d5eef2', [0, 0.035, 0.024]), ...[-1, 1].map(s => box(0.018, 0.4, 0.055, metal, [s * w / 2, 0, 0])), box(w + 0.018, 0.018, 0.055, metal, [0, 0.394, 0]), puffyHeart(0.1, 0.05, P.heart, [0, 0.45, 0]));
  lid.rotation.x = -0.22; root.add(lid);
  // the crank turns as long as it plays
  const crank = live([w / 2 + 0.03, y + h * 0.42, 0.12], part(new THREE.CylinderGeometry(0.012, 0.012, 0.05, 7), metal, [0, 0, 0], { rot: [0, 0, HALF] }), box(0.012, 0.085, 0.014, metal, [0.024, -0.008, 0]), ball(0.02, P.woodDark, [0.038, 0.075, 0])); root.add(crank);
  const f = y + h + 0.018, dance = live([0, f, 0.03], cyl(0.12, 0.13, 0.014, metal, [0, 0, 0], { sides: 18 }),
    lathe([[0.001, 0], [0.075, 0], [0.066, 0.04], [0.032, 0.11], [0.022, 0.14], [0.032, 0.18], [0.024, 0.205], [0.009, 0.215], [0.009, 0.23]], b, [-0.04, 0.014, 0], 12), ball(0.024, '#ffdcc2', [-0.034, 0.262, 0], { detail: 2, smooth: true }), ball(0.018, P.woodDark, [-0.048, 0.276, 0], { smooth: true }),
    limb([0.055, 0.014, 0.018], [0.05, 0.12, 0.006], 0.012, 0.016, P.iron), limb([0.07, 0.014, -0.02], [0.054, 0.12, -0.006], 0.012, 0.016, P.iron), lathe([[0.001, 0], [0.034, 0], [0.029, 0.04], [0.034, 0.1], [0.022, 0.115], [0.01, 0.122], [0.01, 0.138]], c, [0.05, 0.11, 0], 10), ball(0.0245, '#ffdcc2', [0.044, 0.272, 0], { detail: 2, smooth: true }), ball(0.021, P.woodDark, [0.052, 0.285, 0], { smooth: true }),
    limb([-0.034, 0.195, 0.028], [0, 0.23, 0.085], 0.009, 0.007, '#ffdcc2', 5), limb([0.045, 0.2, 0.028], [0, 0.23, 0.085], 0.01, 0.007, c, 5), limb([0.045, 0.2, -0.028], [-0.045, 0.16, -0.03], 0.01, 0.007, c, 5));
  root.add(dance);
  const notes = [0, 1, 2].map(() => { const o = live([0, 0, 0], ball(0.014, P.iron, [0, 0, 0], { scale: [1.2, 0.85, 0.8] }), box(0.005, 0.055, 0.005, P.iron, [0.014, 0.003, 0]), box(0.022, 0.011, 0.005, P.iron, [0.024, 0.049, 0])); root.add(o); return o; });
  ticks.push(t => { dance.rotation.y = t * 0.9 + seed; crank.rotation.x = t * 1.6; notes.forEach((o, i) => { const k = (t * 0.17 + i / 3) % 1; o.position.set((i - 1) * 0.16 + sin(k * 5 + i) * 0.04, f + 0.12 + k * 0.38, 0.12); o.scale.setScalar(Math.max(0.01, sin(k * PI) * 1.2)); }); });
  return finish(root, ticks);
}

// ---------- a tree full of lanterns ----------
function LanternTree(level, seed, look) {
  const root = group(), ticks = [], rng = rngFrom(seed + 5), [a, b, c] = tone(look), leaves = [['#f29bb0', '#ffc3cd'], ['#6fae4a', '#a5cc58'], ['#d9a94e', '#f2cf77'], ['#b48bd0', '#d8bbe8'], ['#e8743b', '#f6a55f']][(look ?? 0) % 5];
  root.add(cyl(0.3, 0.33, 0.05, P.stoneLight, [0, 0, 0], { sides: 14 }), cyl(0.27, 0.27, 0.02, P.leafDark, [0, 0.045, 0], { sides: 14 }));
  root.add(limb([0, 0.05, 0], [0.03, 0.27, 0], 0.062, 0.043, P.trunk), limb([0.03, 0.27, 0], [0, 0.46, 0.01], 0.043, 0.032, P.trunk), ...round(3, w => limb([sin(w) * 0.1, 0.05, cos(w) * 0.1], [0.01, 0.15, 0], 0.024, 0.03, P.trunk)));
  const arms = round(5, (w, i) => { const y = 0.6 + (i % 2) * 0.08, r = 0.24; root.add(limb([0.01, 0.38, 0], [sin(w) * r * 0.85, y, cos(w) * r * 0.85], 0.026, 0.014, P.trunk)); return [sin(w) * r, y, cos(w) * r]; }, 0.4);
  for (const [i, [x, y, z]] of [...arms, [0, 0.79, 0]].entries()) root.add(ball(0.15 + rng() * 0.025, leaves[i % 2], [x, y + 0.06, z], { detail: 1, scale: [1, 0.76, 1], rot: [rng(), rng() * 3, 0] }));
  const lights = round(9, (w, i) => {
    const r = 0.2 + (i % 3) * 0.075, len = 0.09 + (i % 4) * 0.035, y = 0.6 + (i % 2) * 0.04, color = [a, b, c][i % 3];
    const o = live([sin(w) * r, y, cos(w) * r], cyl(0.0035, 0.0035, len, P.iron, [0, -len, 0], { sides: 4 }), ball(0.034, color, [0, -len - 0.032, 0], { detail: 1, scale: [1, 1.08, 1] }), cyl(0.0355, 0.0355, 0.018, glow, [0, -len - 0.041, 0], { sides: 8 }), cyl(0.016, 0.016, 0.009, P.gold, [0, -len - 0.004, 0], { sides: 7 }), cyl(0.014, 0.014, 0.01, P.gold, [0, -len - 0.074, 0], { sides: 7 }));
    root.add(o); return [o, i];
  }, 0.2);
  round(6, (w, i) => root.add(flower([sin(w) * 0.39, 0, cos(w) * 0.39], [a, b, c][i % 3], 0.05)));
  ticks.push(t => { for (const [o, i] of lights) { o.rotation.x = sin(t * 1.1 + i * 1.7) * 0.09; o.rotation.z = cos(t * 0.9 + i * 2.3) * 0.09; } });
  return finish(root, ticks);
}

// ---------- a peacock that shows its tail ----------
function Peacock(level, seed, look) {
  const root = group(), ticks = [], [body, tail, eye] = [['#2f6fc4', '#2f9a86', P.gold], ['#fffaf2', '#f3ead9', P.roofRose], [P.roofPlum, '#a85c9a', '#ffd15c'], ['#2f8f6b', '#5ab06a', '#4f74d9'], ['#d1495b', '#ef8a3c', '#fff0c0']][(look ?? 0) % 5];
  root.add(cyl(0.34, 0.38, 0.05, P.stone, [0, 0, 0], { sides: 18 }), cyl(0.29, 0.31, 0.045, MARBLE, [0, 0.05, 0], { sides: 18 }), cyl(0.26, 0.26, 0.012, P.leaf, [0, 0.092, 0], { sides: 18 }));
  for (const s of [-1, 1]) root.add(limb([s * 0.035, 0.1, 0.06], [s * 0.028, 0.2, 0.04], 0.008, 0.01, '#b98a4a', 5), box(0.03, 0.01, 0.05, '#b98a4a', [s * 0.035, 0.1, 0.075]));
  root.add(ball(0.095, body, [0, 0.25, 0.03], { detail: 2, scale: [0.85, 0.9, 1.25], smooth: true }), limb([0, 0.28, 0.1], [0, 0.42, 0.13], 0.05, 0.026, body), limb([0, 0.42, 0.13], [0, 0.475, 0.135], 0.026, 0.024, body), ball(0.036, body, [0, 0.488, 0.142], { detail: 2, smooth: true }), cone(0.012, 0.042, P.gold, [0, 0.468, 0.182], { sides: 5, rot: [HALF + 0.15, 0, 0] }),
    ...[-1, 1].flatMap(s => [ball(0.0075, P.iron, [s * 0.026, 0.496, 0.166], { detail: 0 }), ball(0.06, dark(body, 0.12), [s * 0.066, 0.25, 0.01], { detail: 2, scale: [0.4, 0.75, 1.35], smooth: true })]),
    ...[-1, 0, 1].flatMap(k => [beam([0, 0.515, 0.135], [k * 0.028, 0.57, 0.125], 0.004, P.gold), ball(0.009, eye, [k * 0.028, 0.574, 0.125], { detail: 0 })]));
  // two rows of feathers, each with its eye, on one fan that quivers
  const fan = live([0, 0.24, -0.03]);
  for (const [row, n, r, z] of [[0, 15, 0.43, -0.03], [1, 12, 0.31, -0.012], [2, 9, 0.2, 0.006]]) for (let i = 0; i < n; i++) {
    const w = (i / (n - 1) - 0.5) * (PI * 1.08), x = sin(w) * r, y = cos(w) * r * 0.98, s = [0.055, 0.05, 0.043][row], feather = at([x, y, z], 0, part(new THREE.CylinderGeometry(s, s, 0.008, 12), row === 1 ? mix(tail, body, 0.35) : tail, [0, 0, 0], { rot: [HALF, 0, 0], scale: [0.85, 1, 1.25] }),
      part(new THREE.CylinderGeometry(s * 0.6, s * 0.6, 0.008, 10), eye, [0, 0.006, 0.0045], { rot: [HALF, 0, 0], scale: [0.85, 1, 1.1] }), part(new THREE.CylinderGeometry(s * 0.32, s * 0.32, 0.008, 8), body, [0, 0.004, 0.009], { rot: [HALF, 0, 0] }));
    feather.rotation.z = -w; fan.add(beam([0, 0, z], [x, y, z], 0.017, row === 1 ? dark(tail, 0.18) : dark(tail, 0.08)), feather);
  }
  fan.rotation.x = -0.24; root.add(fan);
  round(6, (w, i) => root.add(bush([sin(w) * 0.42, 0, cos(w) * 0.42], 0.042, i % 2 ? eye : tail)), PI / 6);
  ticks.push(t => { const k = Math.max(0, sin(t * 0.5 + seed)) ** 4; fan.rotation.z = sin(t * 26) * 0.012 * k + sin(t * 0.7) * 0.03; fan.rotation.x = -0.24 + sin(t * 0.45) * 0.035; });
  return finish(root, ticks);
}

// ---------- brass, glass and the sky ----------
function Telescope(level, seed, look) {
  const root = group(), ticks = [], [a, b] = tone(look), floor = 0.13, y = 0.45;
  root.add(cyl(0.43, 0.45, 0.05, P.stone, [0, 0, 0], { sides: 8 }), cyl(0.37, 0.38, 0.045, P.stoneLight, [0, 0.05, 0], { sides: 8 }), cyl(0.33, 0.33, 0.035, '#3a4468', [0, 0.095, 0], { sides: 24 }), ring(0.325, 0.008, metal, [0, 0.13, 0], { rot: [HALF, 0, 0] }), box(0.2, 0.05, 0.1, P.stoneLight, [0, 0, 0.44]));
  round(8, (w, i) => root.add(part(new THREE.OctahedronGeometry(i % 2 ? 0.012 : 0.02), glow, [sin(w) * 0.265, floor + 0.004, cos(w) * 0.265], { scale: [1, 0.35, 1] })), PI / 8);
  round(3, w => root.add(limb([sin(w) * 0.17, floor, cos(w) * 0.17], [sin(w) * 0.022, y - 0.05, cos(w) * 0.022], 0.013, 0.016, P.woodDark, 6), ball(0.017, metal, [sin(w) * 0.17, floor + 0.008, cos(w) * 0.17])), 0.5);
  root.add(cyl(0.035, 0.045, 0.05, metal, [0, y - 0.08, 0], { sides: 10 }));
  // the tube looks up along +z and slowly follows a star
  const tube = at([0, 0, 0], 0), along = (r0, r1, len, z, color) => tube.add(part(new THREE.CylinderGeometry(r1, r0, len, 16), color, [0, 0, z + len / 2], { rot: [HALF, 0, 0], smooth: true }));
  along(0.026, 0.03, 0.07, -0.27, P.iron); along(0.034, 0.034, 0.025, -0.21, metal); along(0.04, 0.048, 0.2, -0.19, a); along(0.054, 0.054, 0.024, 0, metal); along(0.054, 0.064, 0.2, 0.02, b); along(0.071, 0.071, 0.03, 0.21, metal);
  tube.add(part(new THREE.CylinderGeometry(0.06, 0.06, 0.006, 16), '#a9dbe8', [0, 0, 0.241], { rot: [HALF, 0, 0] }), part(new THREE.CylinderGeometry(0.011, 0.011, 0.17, 8), metal, [0, 0.074, -0.08], { rot: [HALF, 0, 0] }), box(0.012, 0.03, 0.014, P.iron, [0, 0.043, -0.11]), box(0.012, 0.03, 0.014, P.iron, [0, 0.043, -0.04]), puffyHeart(0.05, 0.025, P.heart, [0, 0.082, 0.12]));
  tube.rotation.x = -0.62;
  const mount = live([0, y, 0], tube, ...[-1, 1].map(s => box(0.014, 0.1, 0.05, metal, [s * 0.056, -0.05, 0])), box(0.13, 0.014, 0.055, metal, [0, -0.055, 0])); root.add(mount);
  // a little chart table, and the star they look at
  root.add(at([-0.27, floor, 0.12], 0.7, box(0.12, 0.012, 0.085, P.woodLight, [0, 0.1, 0]), cyl(0.009, 0.011, 0.1, P.woodDark, [0, 0, 0], { sides: 5 }), box(0.09, 0.004, 0.06, P.cream, [0, 0.112, 0]), box(0.02, 0.004, 0.014, P.heart, [0.018, 0.115, 0.008])));
  const star = live([0, 0, 0], part(new THREE.OctahedronGeometry(0.03), glow, [0, 0, 0]), part(new THREE.OctahedronGeometry(0.02), glow, [0, 0, 0], { scale: [2.2, 0.4, 0.4] }), part(new THREE.OctahedronGeometry(0.02), glow, [0, 0, 0], { scale: [0.4, 0.4, 2.2] })); root.add(star);
  ticks.push(t => { const w = sin(t * 0.12 + seed) * 1.1; mount.rotation.y = w; star.position.set(sin(w) * 0.42, 0.86 + sin(t * 0.7) * 0.015, cos(w) * 0.42); star.rotation.y = t * 0.8; });
  return finish(root, ticks);
}

// ---------- a heart that grew in the dark ----------
const clear = new Map();
/** Glass of a colour, one material for all of its copies. */
function crystal(color) {
  if (!clear.has(color)) clear.set(color, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.28, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.9, flatShading: true }));
  return clear.get(color);
}
function CrystalHeart(level, seed, look) {
  const root = group(), ticks = [], rng = rngFrom(seed + 9), glass = crystal(['#ff6f9c', '#5fb4ff', '#b98aff', '#5fdcb0', '#ffb04a'][(look ?? 0) % 5]), rock = '#6d6577';
  for (let i = 0; i < 9; i++) { const w = i / 9 * TURN + rng() * 0.4, r = 0.24 + rng() * 0.13, s = 0.075 + rng() * 0.05; root.add(part(new THREE.DodecahedronGeometry(s, 0), i % 2 ? rock : dark(rock, 0.18), [sin(w) * r, s * 0.45, cos(w) * r], { rot: [rng() * 3, rng() * 3, 0], scale: [1, 0.8, 1] })); }
  root.add(cyl(0.2, 0.34, 0.13, rock, [0, 0, 0], { sides: 9 }), cyl(0.13, 0.19, 0.06, dark(rock, 0.12), [0, 0.13, 0], { sides: 7 }));
  // shards around it, all leaning outwards
  round(8, (w, i) => {
    const h = 0.13 + rng() * 0.13, r = 0.023 + rng() * 0.012, shard = at([sin(w) * 0.24, 0.05, cos(w) * 0.24], w, part(new THREE.CylinderGeometry(r, r * 0.85, h, 6), glass, [0, h / 2, 0]), part(new THREE.ConeGeometry(r, r * 2, 6), glass, [0, h + r, 0]));
    shard.rotation.set(0.3 * cos(w) + 0.05, 0, -0.3 * sin(w)); root.add(shard); if (i % 2) root.add(part(new THREE.OctahedronGeometry(0.016), glow, [sin(w) * 0.17, 0.19, cos(w) * 0.17]));
  }, 0.2);
  const g = new THREE.ExtrudeGeometry(new THREE.Shape([[0, -0.2], [0.13, -0.075], [0.215, 0.045], [0.205, 0.125], [0.135, 0.175], [0.055, 0.16], [0, 0.1], [-0.055, 0.16], [-0.135, 0.175], [-0.205, 0.125], [-0.215, 0.045], [-0.13, -0.075]].map(p => new THREE.Vector2(...p))), { depth: 0.05, bevelEnabled: true, bevelThickness: 0.055, bevelSize: 0.05, bevelOffset: -0.05, bevelSegments: 1, curveSegments: 1 });
  g.translate(0, 0, -0.025);
  const big = live([0, 0.5, 0], part(g, glass)), bits = live([0, 0.5, 0], ...round(6, (w, i) => part(new THREE.OctahedronGeometry(i % 2 ? 0.015 : 0.022), i % 3 ? glass : glow, [sin(w) * 0.32, sin(i * 2.2) * 0.13, cos(w) * 0.32], { scale: [0.7, 1.4, 0.7] })));
  root.add(big, bits);
  ticks.push(t => { big.rotation.y = sin(t * 0.35 + seed) * 0.9; big.position.y = 0.5 + sin(t * 0.9) * 0.02; bits.rotation.y = -t * 0.25; });
  return finish(root, ticks);
}

// ---------- a harp for the wind ----------
function WindHarp(level, seed, look) {
  const root = group(), ticks = [], [a, b, c] = tone(look), y = 0.1;
  root.add(cyl(0.4, 0.42, 0.05, P.stone, [0, 0, 0], { sides: 18 }), cyl(0.33, 0.34, 0.05, MARBLE_DARK, [0, 0.05, 0], { sides: 18 }), box(0.46, 0.035, 0.16, a, [0, y, 0]), box(0.48, 0.012, 0.18, metal, [0, y - 0.004, 0]));
  // the straight body, the bent neck and the pillar
  const neck = k => [-0.2 + k * 0.42, 0.82 - 0.2 * k + sin(k * PI * 1.6) * 0.075, 0], foot = k => [-0.17 + k * 0.33, y + 0.05 + k * 0.03, 0];
  for (let i = 0; i < 10; i++) root.add(limb(neck(i / 10), neck((i + 1) / 10), 0.028, 0.028, a, 8), ball(0.028, a, neck(i / 10), { smooth: true }));
  root.add(limb([-0.21, y + 0.03, 0], [-0.205, 0.82, 0], 0.024, 0.02, b, 10), ...[0.2, 0.46, 0.72].map(h => part(new THREE.TorusGeometry(0.026, 0.008, 5, 12), metal, [-0.208, h, 0], { rot: [HALF, 0, 0], smooth: true })), limb([0.19, y + 0.03, 0], [0.222, 0.555, 0], 0.045, 0.026, a, 10), ball(0.034, metal, neck(1)), at([-0.205, 0.9, 0], 0, puffyHeart(0.12, 0.06, P.heart, [0, 0.015, 0])));
  root.add(limb(foot(0), foot(1), 0.016, 0.016, a, 6));
  const strings = Array.from({ length: 8 }, (_, i) => {
    const k = 0.1 + i / 8 * 0.86, hi = neck(k), lo = foot(k * 0.98), len = Math.hypot(hi[0] - lo[0], hi[1] - lo[1]), o = live(lo, part(new THREE.CylinderGeometry(0.0042, 0.0042, len, 4), metal, [0, len / 2, 0]));
    o.rotation.z = -Math.atan2(hi[0] - lo[0], hi[1] - lo[1]); root.add(o, ball(0.0085, P.cream, [hi[0], hi[1], 0.026], { detail: 0 })); return [o, lo[2], i];
  });
  // ribbons in the wind, roses at its foot
  const ribbons = [a, b, c].map((color, i) => { const o = live([-0.205, 0.85 - i * 0.012, 0]); for (let k = 0; k < 5; k++) { const p = [-0.045 * k - 0.02, -0.018 * k + sin(k * 1.4 + i) * 0.014, 0], q = [-0.045 * (k + 1) - 0.02, -0.018 * (k + 1) + sin((k + 1) * 1.4 + i) * 0.014, 0], m = beam(p, q, 0.005, color === MARBLE ? P.gold : color); m.scale.z = 4; m.scale.y = 1.06; o.add(m); } root.add(o); return [o, i]; });
  round(9, (w, i) => root.add(at([sin(w) * 0.365, 0.05, cos(w) * 0.365], 0, ball(0.03, i % 2 ? P.leaf : P.leafDark, [0, 0.012, 0], { detail: 0 }), rose([0, 0.042, 0], [a, b, c][i % 3], 0.95))));
  ticks.push(t => { for (const [o, z, i] of strings) o.position.z = z + sin(t * 31 + i) * 0.004 * Math.max(0, sin(t * 1.3 - i * 0.7)) ** 2; for (const [o, i] of ribbons) o.rotation.set(sin(t * 1.9 + i) * 0.16, 0.5 * (i - 1) + sin(t * 0.8 + i * 1.5 + seed) * 0.35, sin(t * 1.4 + i * 2) * 0.12); });
  return finish(root, ticks);
}

// ---------- a wheel to look over the town ----------
function FerrisWheel(level, seed, look) {
  const root = group(), ticks = [], [a, b, c] = tone(look), n = 8, y = 0.53, R = 0.36, gap = 0.075;
  root.add(box(0.72, 0.045, 0.5, P.stone), box(0.6, 0.02, 0.36, P.woodLight, [0, 0.045, 0]));
  for (const z of [-0.13, 0.13]) for (const x of [-1, 1]) root.add(beam([x * 0.23, 0.05, z * 1.2], [0, y, z], 0.026, b));
  for (const z of [-0.13, 0.13]) root.add(at([0, y, z], z < 0 ? PI : 0, puffyHeart(0.1, 0.04, P.heart, [0, 0, 0.022])));
  root.add(part(new THREE.CylinderGeometry(0.016, 0.016, 0.28, 8), P.iron, [0, y, 0], { rot: [HALF, 0, 0] }), beam([-0.12, 0.29, -0.147], [0.12, 0.29, -0.147], 0.016, b), beam([-0.12, 0.29, 0.147], [0.12, 0.29, 0.147], 0.016, b));
  const wheel = live([0, y, 0], ...[-gap, gap].flatMap(z => [part(new THREE.TorusGeometry(R, 0.011, 5, 32), a, [0, 0, z], { smooth: true }), part(new THREE.TorusGeometry(R * 0.55, 0.007, 4, 24), a, [0, 0, z], { smooth: true }), part(new THREE.CylinderGeometry(0.035, 0.035, 0.016, 12), metal, [0, 0, z], { rot: [HALF, 0, 0] })]),
    ...round(n, (w, i) => [...[-gap, gap].map(z => beam([0, 0, z], [sin(w) * R, cos(w) * R, z], 0.009, i % 2 ? b : a)), beam([sin(w) * R, cos(w) * R, -gap], [sin(w) * R, cos(w) * R, gap], 0.01, P.iron), ...[-gap, gap].map(z => ball(0.0135, glow, [sin(w + PI / n) * R, cos(w + PI / n) * R, z * 1.13], { detail: 0 }))]).flat());
  root.add(wheel);
  // the cabins always hang straight
  const cabins = round(n, (w, i) => {
    const color = [a, b, c][i % 3], o = live([0, 0, 0], box(0.092, 0.045, 0.088, color, [0, -0.093, 0]), ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => box(0.007, 0.05, 0.007, P.cream, [x * 0.04, -0.05, z * 0.038])), prism([[-0.056, 0], [0.056, 0], [0, 0.034]], 0.1, i % 3 === 0 ? b : a, [0, -0.004, 0]), ball(0.015, '#ffdcc2', [-0.017, -0.035, 0], { smooth: true }), ball(0.015, '#e8b48c', [0.017, -0.035, 0], { smooth: true }));
    root.add(o); return [o, w];
  });
  root.add(at([0.29, 0.065, 0.19], -0.3, box(0.09, 0.12, 0.08, b, [0, 0, 0]), prism([[-0.062, 0], [0.062, 0], [0, 0.05]], 0.1, a, [0, 0.12, 0]), box(0.05, 0.045, 0.006, '#4a3228', [0, 0.055, 0.041])));
  for (const [x, z, k] of [[-0.4, 0.22, a], [-0.41, -0.2, c], [0.42, -0.2, b]]) root.add(bush([x, 0, z], 0.05, k));
  // it stops at the top for a while: every eighth of a turn, for as long as it moved
  const turn = t => { const step = t / 5 + seed, whole = Math.floor(step), k = Math.min(1, (step - whole) * 1.7), at0 = (whole + k * k * (3 - 2 * k)) / n * TURN; wheel.rotation.z = -at0; for (const [o, w] of cabins) { o.position.set(sin(w + at0) * R, y + cos(w + at0) * R, 0); o.rotation.z = k < 1 ? sin(k * PI) * 0.09 : sin(t * 2.2) * 0.02; } };
  ticks.push(turn);
  const out = finish(root, ticks); turn(0); return out;
}

export const models = { Carousel, Balloon, SwanPool, MusicBox, LanternTree, Peacock, Telescope, CrystalHeart, WindHarp, FerrisWheel };
