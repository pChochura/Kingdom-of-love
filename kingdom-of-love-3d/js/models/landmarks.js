// Landmarks: Church, Library, Monument, Pond and Road.
import * as THREE from 'three';
import { PALETTE as P, glow, metal, water, rngFrom, part, box, cyl, cone, ball, prism, gable, heartShape, group, bake } from '../kit.js';

const { PI, sin, cos } = Math, HALF = PI / 2;
const WALL = '#f3e6cf', TRIM = '#cfc3b0', BLOSSOM = ['#ff8fa3', '#ffd166', '#fff3e0', '#c79bff'];
/** Polished rosy heart of the kingdom. Shared, so it stays one material. */
const ruby = new THREE.MeshStandardMaterial({ color: P.heart, roughness: 0.28, metalness: 0.05, emissive: '#b3122f', emissiveIntensity: 0.35 });
const grow = (a, b, level) => a + (b - a) * (level - 1) / 7;
const live = (...children) => { const g = group(...children); g.userData.live = true; return g; };

// ---------- shared pieces ----------

/** Smooth pillow heart, s tall and wide, d thick, standing in the xy plane. */
function puffyHeart(s, d, material, pos, o) {
  const outline = heartShape(s).getPoints(s > 0.3 ? 8 : s > 0.1 ? 6 : 4).slice(0, -1), n = outline.length, rings = s > 0.3 ? 5 : s > 0.1 ? 3 : 2, v = [], index = [];
  const cy = 0.08 * s, row = k => (k + rings) * n;
  for (let k = -rings; k <= rings; k++) {
    const a = k / rings * HALF * 0.98, r = cos(a) ** 0.75, z = sin(a) * d / 2;
    for (const p of outline) v.push(p.x * r, cy + (p.y - cy) * r, z);
  }
  // The outline runs clockwise seen from +z, so rows are stitched to face outwards.
  for (let k = -rings; k < rings; k++) for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, a = row(k) + i, b = row(k) + j, c = row(k + 1) + i, e = row(k + 1) + j;
    index.push(a, c, b, b, c, e);
  }
  const back = v.length / 3; v.push(0, cy, -d / 2, 0, cy, d / 2);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; index.push(back, row(-rings) + i, row(-rings) + j, back + 1, row(rings) + j, row(rings) + i); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(index); g.computeVertexNormals();
  return part(g, material, pos, { smooth: true, ...o });
}
/** Flat heart plaque for flags and walls. */
function plaque(s, d, material, pos, o) {
  const g = new THREE.ExtrudeGeometry(heartShape(s), { depth: d, bevelEnabled: false, curveSegments: 3 });
  g.translate(0, 0, -d / 2); return part(g, material, pos, o);
}
/** Open gable roof: two slopes with thickness t. Ridge along z, eaves at pos. */
const slopes = (w, h, d, t, color, pos, o) =>
  prism([[-w / 2, 0], [-w / 2 + t, 0], [0, h - t * 2 * h / w], [w / 2 - t, 0], [w / 2, 0], [0, h]], d, color, pos, o);
/** Box whose top is tw by td: hipped roofs, plinths, spires. */
function taper(w, h, d, tw, td, color, [x, y, z], o) {
  const g = new THREE.BoxGeometry(w, h, d), a = g.attributes.position;
  for (let i = 0; i < a.count; i++) if (a.getY(i) > 0) a.setXYZ(i, a.getX(i) * tw / w, h / 2, a.getZ(i) * td / d);
  return part(g, color, [x, y + h / 2, z], o);
}
const dome = (r, color, pos, scaleY = 1) => part(new THREE.SphereGeometry(r, r > 0.1 ? 16 : 8, r > 0.1 ? 6 : 3, 0, PI * 2, 0, HALF), color, pos, { scale: [1, scaleY, 1], smooth: true });
const ring = (r, tube, color, pos, o) => part(new THREE.TorusGeometry(r, tube, r > 0.05 ? 5 : 4, r > 0.05 ? 18 : 8), color, pos, { smooth: true, ...o });
const arch = (w, h, steps = w > 0.075 ? 6 : 4) => {
  const r = w / 2, out = [[-r, 0], [r, 0]];
  for (let i = 0; i <= steps; i++) out.push([r * cos(i / steps * PI), h - r + r * sin(i / steps * PI)]);
  return out;
};
/** Framed arched window (or door). pos = middle of the sill on the wall, turn = which way it faces. */
function archWindow(w, h, pos, turn = 0, fill = glow, frame = TRIM) {
  const pane = () => part(new THREE.ShapeGeometry(new THREE.Shape(arch(w, h).map(p => new THREE.Vector2(...p)))), fill, [0, 0, 0.013]); // lit glass needs no sides
  const g = group(prism(arch(w + 0.028, h + 0.016), 0.016, frame, [0, -0.004, 0]), fill === glow ? pane() : prism(arch(w, h), 0.026, fill), box(w + 0.045, 0.014, 0.036, frame, [0, -0.012, 0.004]));
  g.position.set(...pos); g.rotation.y = turn; return g;
}
function flowers(x, z, rng, y = 0, size = 1) {
  const g = group(ball(0.032 * size, P.leaf, [0, 0.014 * size, 0], { detail: 0, scale: [1.3, 0.8, 1.2] }));
  for (let i = 0; i < 3; i++) {
    const a = rng() * 1.2 + i * 2.1;
    g.add(part(new THREE.OctahedronGeometry(0.017 * size), BLOSSOM[Math.floor(rng() * BLOSSOM.length)], [cos(a) * 0.026 * size, (0.036 + rng() * 0.012) * size, sin(a) * 0.026 * size]));
  }
  g.position.set(x, y, z); return g;
}
const bush = (x, z, r, color = P.leafDark) => ball(r, color, [x, r * 0.7, z], { scale: [1, 0.95, 1] });
function lantern(x, z, h = 0.2) {
  return group(cyl(0.008, 0.012, h, P.iron, [x, 0, z], { sides: 5 }), box(0.036, 0.042, 0.036, glow, [x, h, z]), cone(0.036, 0.028, P.iron, [x, h + 0.042, z], { sides: 4, rot: [0, PI / 4, 0] }));
}

// ---------- church ----------

function Church(level, seed) {
  const rng = rngFrom(seed), g = new THREE.Group(), L = level;
  const roof = L <= 2 ? P.roofSlate : P.roofPlum, roofEdge = L <= 2 ? '#3d4a61' : '#5f2c52';
  const w = 0.38, d = grow(0.54, 0.82, L), h = grow(0.27, 0.46, L), rise = 0.32, x0 = 0.05, front = grow(0.3, 0.35, L), back = front - d, zc = front - d / 2, base = 0.04;
  const left = x0 - w / 2, right = x0 + w / 2, eave = base + h;

  // nave
  g.add(box(w + 0.05, base, d + 0.05, P.stone, [x0, 0, zc]), box(w, h, d, WALL, [x0, base, zc]), gable(w, rise * 0.93, d, WALL, [x0, eave, zc]));
  g.add(slopes(w + 0.09, rise + 0.05, d + 0.05, 0.05, roof, [x0, eave - 0.035, zc]));
  g.add(box(0.022, 0.022, d + 0.06, L >= 8 ? metal : roofEdge, [x0, eave + rise + 0.005, zc]));

  // front: steps, door, rose window
  g.add(box(0.2, 0.028, 0.1, P.stoneLight, [x0, 0, front + 0.06]), box(0.24, 0.014, 0.13, P.stone, [x0, 0, front + 0.065]));
  g.add(archWindow(0.115, 0.2, [x0, base, front], 0, P.woodDark, P.stone), box(0.008, 0.17, 0.03, P.woodLight, [x0, base, front]), ball(0.009, metal, [x0 + 0.02, base + 0.08, front + 0.016], { detail: 0 }));
  const ry = eave + 0.07, rr = 0.068;
  g.add(cyl(rr, rr, 0.024, glow, [x0, ry - 0.012, front + 0.004], { sides: 16, rot: [HALF, 0, 0] }), ring(rr, 0.013, P.stone, [x0, ry, front + 0.012]), cyl(0.018, 0.018, 0.03, P.roofRose, [x0, ry - 0.015, front + 0.008], { sides: 8, rot: [HALF, 0, 0] }));
  for (let i = 0; i < 3; i++) g.add(part(new THREE.BoxGeometry(rr * 2, 0.009, 0.012), P.stone, [x0, ry, front + 0.014], { rot: [0, 0, i * PI / 3] }));

  // back: a tall window under a small round one
  g.add(archWindow(0.12, h * 0.75, [x0, base + h * 0.2, back], PI), cyl(0.04, 0.04, 0.024, glow, [x0, eave + 0.068, back], { sides: 12, rot: [HALF, 0, 0] }), ring(0.042, 0.01, P.stone, [x0, eave + 0.08, back - 0.01]));

  // side windows and buttresses, on whichever wall is outermost
  const aisleW = 0.12, rightAisle = L >= 3, leftAisle = L >= 4, towerW = 0.23, tz = front - 0.095, towerBack = tz - towerW / 2;
  const bays = L >= 6 ? 4 : L >= 2 ? 3 : 2, tallWindow = h * 0.55;
  const aisleH = h * 0.62;
  const wall = (side, from, to, wide) => {
    const x = wide ? (side > 0 ? right + aisleW : left - aisleW) : (side > 0 ? right : left), hh = wide ? aisleH : h;
    const step = (from - to) / bays;
    for (let i = 0; i < bays; i++) g.add(archWindow(0.055, wide ? aisleH * 0.6 : tallWindow, [x, base + hh * 0.2, from - step * (i + 0.5)], side * HALF));
    if (L >= 2) for (let i = 1; i <= bays; i++) g.add(taper(0.05, hh * 0.85, 0.035, 0.02, 0.035, P.stone, [x + side * 0.012, 0, from - step * i + (i === bays ? 0.02 : 0)]));
  };
  for (const [side, on, from] of [[1, rightAisle, L >= 5 ? front - 0.15 : front - 0.02], [-1, leftAisle, towerBack]]) {
    if (on) {
      const len = from - back, xi = side > 0 ? right : left, mid = (from + back) / 2;
      g.add(box(aisleW + 0.02, base, len, P.stone, [xi + side * aisleW / 2, 0, mid]), box(aisleW, aisleH, len, WALL, [xi + side * aisleW / 2, base, mid]));
      const lean = [[0, 0], [side * (aisleW + 0.03), 0], [side * (aisleW + 0.03), 0.02], [0, 0.13]];
      g.add(prism(lean, len + 0.02, roof, [xi, base + aisleH - 0.005, mid]));
    }
    wall(side, from, back, on);
  }

  // transept
  if (L >= 6) {
    const tw = 0.2, z = back + 0.24, span = 0.86, cx = 0.045, th = h * 0.94, end = cx + span / 2;
    g.add(box(span, th, tw, WALL, [cx, base, z]), box(span + 0.02, base, tw + 0.03, P.stone, [cx, 0, z]), gable(tw, 0.19, span, WALL, [cx, base + th, z], { rot: [0, HALF, 0] }));
    g.add(slopes(tw + 0.07, 0.24, span + 0.03, 0.04, roof, [cx, base + th - 0.03, z], { rot: [0, HALF, 0] }));
    g.add(archWindow(0.09, th * 0.68, [end, base + 0.08, z], HALF), archWindow(0.09, th * 0.68, [cx - span / 2, base + 0.08, z], -HALF));
  }

  // bell tower
  const tx = left - towerW / 2 + 0.012, th = grow(0.32, 0.98, L), top = base + th, bell = 0.17, sh = grow(0.28, 0.58, L), half = towerW / 2;
  g.add(box(towerW + 0.05, base + 0.02, towerW + 0.05, P.stone, [tx, 0, tz]), box(towerW, th, towerW, WALL, [tx, base, tz]), box(towerW + 0.03, 0.028, towerW + 0.03, P.stone, [tx, top - 0.01, tz]));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.045, bell, 0.045, WALL, [tx + sx * (half - 0.0225), top, tz + sz * (half - 0.0225)]));
  g.add(box(towerW * 0.45, bell, towerW * 0.45, '#5b4048', [tx, top - bell * 0.75, tz]));
  const cap = top + bell;
  g.add(box(towerW + 0.035, 0.03, towerW + 0.035, P.stone, [tx, cap, tz]), taper(towerW + 0.06, 0.07, towerW + 0.06, towerW * 0.68, towerW * 0.68, roof, [tx, cap + 0.03, tz]), taper(towerW * 0.68, sh - 0.07, towerW * 0.68, 0.012, 0.012, L >= 8 ? metal : roof, [tx, cap + 0.1, tz]));
  const tip = cap + 0.03 + sh;
  g.add(ball(0.02, metal, [tx, tip, tz]), puffyHeart(grow(0.13, 0.17, L), 0.06, metal, [tx, tip + grow(0.075, 0.095, L), tz]));
  g.add(archWindow(0.06, 0.15, [tx, base + th * 0.56, tz + half]), archWindow(0.06, 0.15, [tx - half, base + th * 0.56, tz], -HALF));
  if (L >= 3) g.add(archWindow(0.055, 0.12, [tx, base + th * 0.2, tz + half]), box(towerW + 0.02, 0.018, towerW + 0.02, TRIM, [tx, base + th * 0.47, tz]));
  if (L >= 7) for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.04, 0.05, 0.04, P.stone, [tx + sx * half, cap + 0.02, tz + sz * half]), cone(0.03, 0.1, L >= 8 ? metal : roof, [tx + sx * half, cap + 0.07, tz + sz * half], { sides: 4, rot: [0, PI / 4, 0] }));

  if (L >= 4) { // a little spire on the ridge
    const z = back + 0.24, y = eave + rise - 0.03;
    g.add(box(0.07, 0.1, 0.07, WALL, [x0, y, z]), box(0.09, 0.016, 0.09, P.stone, [x0, y + 0.1, z]), taper(0.095, 0.2, 0.095, 0.01, 0.01, L >= 8 ? metal : roof, [x0, y + 0.115, z]), ball(0.016, metal, [x0, y + 0.325, z], { detail: 0 }));
  }

  // second turret
  if (L >= 5) {
    const r = 0.078, x = right + 0.055, z = front - 0.07, hh = grow(0.42, 0.72, L);
    g.add(cyl(r + 0.02, r + 0.025, base + 0.02, P.stone, [x, 0, z], { sides: 8 }), cyl(r, r, hh, WALL, [x, base, z], { sides: 8 }), cyl(r + 0.018, r + 0.012, 0.028, P.stone, [x, base + hh, z], { sides: 8 }), cone(r + 0.03, 0.27, roof, [x, base + hh + 0.028, z]), ball(0.02, metal, [x, base + hh + 0.3, z]));
    g.add(archWindow(0.045, 0.12, [x, base + hh * 0.62, z + r * 0.93]), archWindow(0.045, 0.12, [x, base + hh * 0.2, z + r * 0.93]));
  }
  // garden
  g.add(bush(x0 + 0.17, front + 0.06, 0.04), flowers(x0 + 0.15, front + 0.105, rng));
  if (L >= 2) g.add(flowers(tx + 0.06, front + 0.075, rng), flowers(tx - 0.05, front + 0.07, rng));
  if (L >= 4) g.add(bush(tx - 0.13, front - 0.02, 0.04, P.pine));
  if (L >= 7) g.add(lantern(x0 - 0.14, front + 0.1), lantern(x0 + 0.21, front + 0.1));

  const swing = live(cyl(0.018, 0.034, 0.045, metal, [0, -0.07, 0], { sides: 10 }), cyl(0.034, 0.05, 0.022, metal, [0, -0.092, 0], { sides: 10 }), box(0.012, 0.03, 0.012, metal, [0, -0.028, 0]), ball(0.014, metal, [0, -0.1, 0], { detail: 0 }));
  swing.position.set(tx, cap - 0.012, tz + half * 0.55); g.add(swing);
  const phase = rng() * 6; bake(g);
  g.userData.tick = t => { swing.rotation.z = sin(t * 2.4 + phase) * 0.38 * (0.55 + 0.45 * sin(t * 0.35 + phase)); };
  return g;
}

// ---------- library ----------

/** Open book, about s wide, facing +z. */
function book(s, pos, tilt = 0) {
  const g = new THREE.Group();
  for (const side of [-1, 1]) {
    const half = new THREE.Group(); half.rotation.y = -side * 0.3;
    half.add(box(s * 0.53, s * 0.66, 0.016, P.roofRed, [side * s * 0.265, -s * 0.33, -0.012]), box(s * 0.47, s * 0.58, 0.024, '#fffaf0', [side * s * 0.235, -s * 0.29, 0.004]));
    for (let i = 0; i < 3; i++) half.add(box(s * 0.32, s * 0.05, 0.004, P.stoneDark, [side * s * 0.25, s * (0.12 - i * 0.15), 0.017]));
    g.add(half);
  }
  g.position.set(...pos); g.rotation.x = tilt; return g;
}
function statue(x, z) {
  return group(box(0.085, 0.05, 0.085, P.stone, [x, 0, z]), box(0.065, 0.035, 0.065, P.stoneLight, [x, 0.05, z]), cyl(0.016, 0.032, 0.09, TRIM, [x, 0.085, z], { sides: 7 }), ball(0.02, TRIM, [x, 0.192, z]), puffyHeart(0.05, 0.022, metal, [x, 0.145, z + 0.034]));
}
function banner(x, y, z, h) {
  const w = 0.062;
  return group(box(w + 0.018, 0.012, 0.016, metal, [x, y, z]), prism([[-w / 2, 0], [-w / 2, -h], [0, -h + 0.03], [w / 2, -h], [w / 2, 0]], 0.012, P.roofRed, [x, y, z]), plaque(0.045, 0.02, metal, [x, y - h * 0.42, z]));
}
function Library(level, seed) {
  const rng = rngFrom(seed), g = new THREE.Group(), L = level;
  const roof = P.roofTeal, stone = '#f0dcb4', trim = P.stoneLight;
  const w = 0.5, h = grow(0.27, 0.46, L), base = 0.06, zf = 0.17, zb = -0.4, d = zf - zb, zc = (zf + zb) / 2, eave = base + h;

  // main hall
  g.add(box(w + 0.06, base, d + 0.06, P.stone, [0, 0, zc]), box(w, h, d, stone, [0, base, zc]), box(w + 0.05, 0.035, d + 0.05, trim, [0, eave, zc]));
  g.add(taper(w + 0.07, 0.17, d + 0.07, 0.2, 0.24, roof, [0, eave + 0.035, zc]));
  // portico
  const ph = h - 0.03, pz = zf + 0.105, capY = base + ph;
  g.add(box(w + 0.04, base, 0.17, P.stoneLight, [0, 0, zf + 0.075]));
  for (let i = 0; i < 3; i++) g.add(box(w - 0.06 + i * 0.03, base * (1 - (i + 1) / 4), 0.035, i % 2 ? P.stone : P.stoneLight, [0, 0, zf + 0.175 + i * 0.033]));
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.145;
    g.add(cyl(0.022, 0.027, ph - 0.03, '#fff6e2', [x, base + 0.015, pz], { sides: 9 }), box(0.066, 0.018, 0.066, trim, [x, base, pz]), box(0.066, 0.02, 0.066, trim, [x, capY - 0.02, pz]));
  }
  g.add(box(w + 0.03, 0.045, 0.2, trim, [0, capY, zf + 0.055]), gable(w, 0.2, 0.17, stone, [0, capY + 0.045, zf + 0.045]), slopes(w + 0.04, 0.24, 0.21, 0.035, roof, [0, capY + 0.03, zf + 0.05]));
  g.add(book(0.2, [0, capY + 0.135, zf + 0.165], -0.22));
  // door and tall windows
  g.add(archWindow(0.095, 0.21, [0, base, zf], 0, P.woodDark, P.stone));
  for (const s of [-1, 1]) g.add(archWindow(0.075, h * 0.62, [s * 0.155, base + 0.06, zf]), archWindow(0.08, h * 0.62, [s * 0.14, base + h * 0.18, zb], PI));

  // wings
  const wings = L >= 3, wx = 0.35, ww = 0.2, wh = L >= 5 ? h * 0.86 : h * 0.6, wd = L >= 5 ? 0.5 : 0.4, wz = -0.11, wf = wz + wd / 2;
  if (wings) for (const s of [-1, 1]) {
    g.add(box(ww + 0.03, base, wd + 0.04, P.stone, [s * wx, 0, wz]), box(ww, wh, wd, stone, [s * wx, base, wz]), box(ww + 0.035, 0.026, wd + 0.035, trim, [s * wx, base + wh, wz]));
    g.add(taper(ww + 0.05, 0.11, wd + 0.05, 0.03, wd - 0.18, roof, [s * wx, base + wh + 0.026, wz]));
    g.add(archWindow(0.085, wh * 0.64, [s * (L >= 6 ? wx - 0.03 : wx), base + wh * 0.16, wf]));
    for (let i = 0; i < 3; i++) g.add(archWindow(0.07, wh * 0.64, [s * (wx + ww / 2), base + wh * 0.16, wz + (i - 1) * wd * 0.31], s * HALF));
    if (L >= 8) {
      const y = base + wh + 0.115;
      g.add(cyl(0.05, 0.055, 0.06, trim, [s * wx, y, wz + 0.05], { sides: 8 }), cyl(0.042, 0.042, 0.04, glow, [s * wx, y + 0.05, wz + 0.05], { sides: 8 }), dome(0.06, roof, [s * wx, y + 0.09, wz + 0.05], 1.1), ball(0.016, metal, [s * wx, y + 0.165, wz + 0.05]));
    }
  } else for (const s of [-1, 1]) for (let i = 0; i < 3; i++) g.add(archWindow(0.08, h * 0.62, [s * w / 2, base + h * 0.18, zc + (i - 1) * 0.18], s * HALF));

  if (wings) for (const s of [-1, 1]) g.add(archWindow(0.08, wh * 0.64, [s * wx, base + wh * 0.16, wz - wd / 2], PI));

  // crown: finial, then dome
  const attic = L >= 5 ? 0.15 : 0, ry = eave + 0.205 + attic;
  if (attic) { // an upper reading room under the dome
    g.add(box(0.36, attic + 0.12, 0.38, stone, [0, eave + 0.09, zc]), box(0.4, 0.028, 0.42, trim, [0, ry - 0.03, zc]), box(0.39, 0.02, 0.41, roof, [0, ry - 0.008, zc]));
    if (L >= 6) for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(cone(0.026, 0.09, P.gold, [sx * 0.18, ry, zc + sz * 0.19], { sides: 6 }));
    for (const x of [-0.105, 0, 0.105]) g.add(archWindow(0.055, 0.095, [x, ry - 0.145, zc + 0.19]), archWindow(0.055, 0.095, [0.18, ry - 0.145, zc + x], HALF), archWindow(0.055, 0.095, [-0.18, ry - 0.145, zc + x], -HALF));
  }
  if (L >= 4) {
    const r = L >= 7 ? 0.19 : L === 6 ? 0.172 : 0.145, dh = L >= 6 ? 0.13 : 0.09, y = ry - 0.038;
    g.add(cyl(r + 0.02, r + 0.03, 0.09, trim, [0, ry - 0.085, zc], { sides: 16 }), cyl(r, r, dh + 0.03, stone, [0, y, zc], { sides: 8 }));
    for (let i = 0; i < 8; i++) { const a = (i + 0.5) * PI / 4; g.add(archWindow(0.042, dh * 0.72, [sin(a) * r * 0.924, y + 0.045, zc + cos(a) * r * 0.924], a)); }
    g.add(cyl(r + 0.018, r + 0.012, 0.026, trim, [0, y + dh + 0.03, zc], { sides: 16 }), dome(r, L >= 8 ? metal : roof, [0, y + dh + 0.056, zc], 0.95));
    const ty = y + dh + 0.05 + r * 0.95;
    if (L >= 7) g.add(cyl(0.04, 0.045, 0.055, glow, [0, ty - 0.005, zc], { sides: 8 }), cone(0.06, 0.06, roof, [0, ty + 0.05, zc]), puffyHeart(0.09, 0.04, metal, [0, ty + 0.15, zc]));
    else g.add(cyl(0.012, 0.03, 0.05, metal, [0, ty - 0.005, zc], { sides: 8 }), ball(0.024, metal, [0, ty + 0.055, zc]));
  } else if (L === 1) g.add(box(0.21, 0.02, 0.25, trim, [0, ry - 0.004, zc]));
  else g.add(box(0.21, 0.02, 0.25, trim, [0, ry - 0.004, zc]), cyl(0.05, 0.055, 0.05, glow, [0, ry + 0.012, zc], { sides: 8 }), cone(0.08, 0.08, roof, [0, ry + 0.06, zc]), ball(0.02, metal, [0, ry + 0.15, zc]));

  // grounds
  g.add(flowers(-0.31, 0.35, rng), flowers(0.31, 0.35, rng));
  if (!wings) g.add(bush(-0.34, 0.1, 0.05), bush(0.34, 0.1, 0.05), bush(0.35, -0.2, 0.042, P.pine));
  if (L >= 2) g.add(lantern(-0.3, 0.42), lantern(0.3, 0.42));
  if (L >= 6) for (const s of [-1, 1]) g.add(banner(s * 0.405, base + wh * 0.93, wf + 0.018, wh * 0.62));
  if (L >= 6) g.add(statue(0.405, 0.28));
  if (L >= 8) g.add(statue(-0.405, 0.28)); else if (L >= 3) g.add(bush(-0.4, 0.26, 0.045));
  return bake(g);
}

// ---------- monument ----------

function Monument(level, seed) {
  const rng = rngFrom(seed), g = new THREE.Group();
  // three round steps with darker lips
  let y = 0;
  for (const [r, h, c] of [[0.47, 0.06, P.stone], [0.37, 0.065, P.stoneLight], [0.27, 0.06, P.stone]]) {
    g.add(cyl(r, r + 0.01, h, c, [0, y, 0], { sides: 24 })); y += h;
  }
  // planted ring on the first step, with four stairs left open
  const low = 0.06, mid = 0.125;
  for (let i = 0; i < 20; i++) {
    const a = i / 20 * PI * 2; if (i % 5 === 0) continue;
    g.add(flowers(sin(a) * 0.42, cos(a) * 0.42, rng, low - 0.004, 1.15));
  }
  for (let i = 0; i < 4; i++) {
    const a = i * HALF, s = new THREE.Group(); s.rotation.y = a;
    s.add(box(0.15, 0.032, 0.1, P.stoneLight, [0, low, 0.4]), box(0.13, 0.032, 0.07, P.stoneLight, [0, mid, 0.29]));
    g.add(s);
    const b = a + PI / 4, x = sin(b) * 0.315, z = cos(b) * 0.315;
    g.add(cyl(0.022, 0.03, 0.07, P.stone, [x, mid, z], { sides: 6 }), ball(0.027, glow, [x, mid + 0.09, z]), ring(0.022, 0.006, metal, [x, mid + 0.072, z], { rot: [HALF, 0, 0] }));
  }
  // flared pedestal with a cup that seems to hold the heart up
  g.add(cyl(0.12, 0.19, 0.06, P.stoneLight, [0, y, 0], { sides: 12 }), cyl(0.075, 0.105, 0.22, WALL, [0, y + 0.06, 0], { sides: 12 }), cyl(0.16, 0.075, 0.07, P.stoneLight, [0, y + 0.28, 0], { sides: 12 }), ring(0.155, 0.017, metal, [0, y + 0.352, 0], { rot: [HALF, 0, 0] }), ring(0.1, 0.012, metal, [0, y + 0.07, 0], { rot: [HALF, 0, 0] }), cyl(0.135, 0.135, 0.01, P.roofRose, [0, y + 0.348, 0], { sides: 12 }));
  for (let i = 0; i < 4; i++) { const a = i * HALF; g.add(plaque(0.09, 0.025, metal, [sin(a) * 0.092, y + 0.18, cos(a) * 0.092], { rot: [0, a, 0] })); }

  const heart = live(puffyHeart(0.68, 0.33, ruby, [0, 0, 0])), hy = y + 0.77;
  heart.position.y = hy;
  const orbit = live(...[0, 1, 2].map(i => { const a = i * PI * 2 / 3; return puffyHeart(0.085, 0.045, metal, [sin(a) * 0.4, sin(i * 2) * 0.05, cos(a) * 0.4], { rot: [0, a, 0] }); }));
  orbit.position.y = y + 0.52;
  g.add(heart, orbit); bake(g);
  g.userData.tick = t => {
    const a = t * 0.45;
    heart.rotation.y = a - 0.34 * sin(2 * a); // lingers face-on, hurries past its thin side
    heart.position.y = hy + sin(t * 1.5) * 0.03;
    const beat = 1 + 0.03 * Math.max(0, sin(t * 3)) ** 6; heart.scale.setScalar(beat);
    orbit.rotation.y = -t * 0.6; orbit.position.y = y + 0.52 + sin(t * 1.5 + 1) * 0.02;
  };
  return g;
}

// ---------- pond ----------
/** Neighbour bits and the angle they lie at, from +z towards +x. */
const SIDES = [[1, -HALF], [2, PI], [4, HALF], [8, 0]];

function duck(s, body, head) {
  const detail = s > 1 ? 2 : 1;
  return live(ball(0.05 * s, body, [0, 0.022 * s, 0], { scale: [0.8, 0.62, 1.2], detail, smooth: true }), cone(0.024 * s, 0.05 * s, body, [0, 0.03 * s, -0.055 * s], { sides: 5, rot: [-0.9, 0, 0] }),
    ball(0.029 * s, head, [0, 0.075 * s, 0.045 * s], { detail, smooth: true }), cone(0.013 * s, 0.032 * s, '#f28c28', [0, 0.056 * s, 0.083 * s], { sides: 5, rot: [HALF, 0, 0] }),
    ball(0.028 * s, body === '#fffaf0' ? P.stoneLight : body, [0.032 * s, 0.03 * s, -0.008 * s], { detail: detail - 1, scale: [0.4, 0.6, 1.1] }), ball(0.028 * s, body === '#fffaf0' ? P.stoneLight : body, [-0.032 * s, 0.03 * s, -0.008 * s], { detail: detail - 1, scale: [0.4, 0.6, 1.1] }));
}
/** canals: like roadMask; the sides where a canal arrives get a spillway to it. */
function Pond(level, seed, canals = 0) {
  const rng = rngFrom(seed), g = new THREE.Group(), L = level;
  const R = grow(0.29, 0.42, L), p1 = rng() * 6, p2 = rng() * 6, N = 40, surface = 0.036;
  const shore = a => R * (1 + 0.055 * sin(2 * a + p1) + 0.045 * sin(3 * a + p2)) - 0.01;
  const at = (a, k) => [sin(a) * shore(a) * k, cos(a) * shore(a) * k];
  /** Closed band between two shoreline offsets [distance, y]. */
  const band = ([d0, y0], [d1, y1], color) => {
    const v = [], index = [];
    for (let i = 0; i <= N; i++) { const a = i / N * PI * 2, r = shore(a); v.push(sin(a) * (r + d0), y0, cos(a) * (r + d0), sin(a) * (r + d1), y1, cos(a) * (r + d1)); }
    for (let i = 0; i < N; i++) { const a = i * 2; index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); b.setIndex(index); b.computeVertexNormals();
    return part(b, color);
  };
  g.add(band([0.045, 0], [0.03, 0.042], P.sand), band([0.03, 0.042], [-0.012, 0.05], P.sand), band([-0.012, 0.05], [-0.05, 0.02], '#cfae78'), band([-0.05, 0.02], [-0.12, 0.008], '#2c7f8c'));
  const disc = (k, y, color) => { const f = band([0, 0], [0, 0], color), a = f.geometry.attributes.position; for (let i = 0; i <= N; i++) { const t = i / N * PI * 2, r = shore(t) + k; a.setXYZ(i * 2, sin(t) * r, y, cos(t) * r); a.setXYZ(i * 2 + 1, 0, y, 0); } f.geometry.computeVertexNormals(); return f; };
  g.add(disc(-0.115, 0.008, '#256f80'), disc(-0.022, surface, water));

  // rim stones, some gaps so the sand shows
  const stones = 15 + L;
  for (let i = 0; i < stones; i++) {
    const a = (i + rng() * 0.5) / stones * PI * 2, r = 0.028 + rng() * 0.02; if (rng() < 0.18 || SIDES.some(([b, s]) => canals & b && cos(a - s) > 0.8)) continue;
    const q = shore(a) + 0.008;
    g.add(ball(r, [P.stone, P.stoneLight, P.stoneDark, P.stone][Math.floor(rng() * 4)], [Math.max(-0.45, Math.min(0.45, sin(a) * q)), 0.04, Math.max(-0.45, Math.min(0.45, cos(a) * q))], { detail: 0, scale: [1.2, 0.75, 1], rot: [0, rng() * 3, 0] }));
  }
  for (const [b, a] of SIDES) if (canals & b) {
    const near = shore(a), arm = new THREE.Group(), len = 0.57 - near; arm.rotation.y = a - HALF;
    for (const s of [-1, 1]) arm.add(box(0.5 - near + 0.02, 0.062, 0.055, s > 0 ? P.stoneLight : P.stone, [(0.5 + near - 0.02) / 2, 0, s * 0.1725]));
    arm.add(box(0.5 - near, 0.012, 0.3, '#256f80', [(0.5 + near) / 2, 0, 0]), part(new THREE.BoxGeometry(len, 0.004, 0.29), water, [0.5 - len / 2, 0.047, 0], { rot: [0, 0, -0.028 / len] }));
    g.add(arm);
  }
  // lily pads hug the shore, clear of the duck's round
  const pads = 2 + Math.ceil(L * 0.7);
  for (let i = 0; i < pads; i++) {
    const a = 0.7 + i * 2.4 + rng() * 0.3; if (L >= 6 && cos(a - 0.95) > 0.85) continue; // the jetty stands there
    const r = 0.034 + rng() * 0.016, [x, z] = at(a, 0.76 - rng() * 0.05);
    g.add(part(new THREE.CylinderGeometry(r, r, 0.007, 10, 1, false, 0.35, PI * 2 - 0.7), i % 2 ? P.leaf : P.leafLight, [x, surface + 0.005, z], { rot: [0, rng() * 6, 0] }));
    if (i % 2 === 0) g.add(cone(0.02, 0.03, '#ff9fb5', [x, surface + 0.038, z], { sides: 6, rot: [PI, 0, 0] }), ball(0.009, P.gold, [x, surface + 0.036, z], { detail: 0 }));
  }
  // reeds and cattails at the back
  const clumps = L >= 5 ? 3 : L >= 2 ? 2 : 1;
  for (let c = 0; c < clumps; c++) {
    const [cx, cz] = at([2.5, 3.9, 1.7][c], 0.98);
    for (let i = 0; i < 5; i++) {
      const x = cx + (rng() - 0.5) * 0.08, z = cz + (rng() - 0.5) * 0.06, h = 0.13 + rng() * 0.1 + L * 0.006, lean = (rng() - 0.5) * 0.25;
      if (i % 2) g.add(cone(0.012, h, P.leafDark, [x, 0.03, z], { sides: 4, rot: [0, 0, lean] }));
      else g.add(cyl(0.005, 0.006, h, P.leaf, [x, 0.03, z], { sides: 4 }), cyl(0.013, 0.013, 0.05, P.woodDark, [x, 0.02 + h, z], { sides: 6 }));
    }
  }
  if (L >= 3) { const [x, z] = at(4.7, 0.95); g.add(ball(0.075, P.stone, [x, 0.05, z], { detail: 0, scale: [1, 0.9, 1.1] }), ball(0.045, P.stoneLight, [x + 0.05, 0.045, z + 0.055], { detail: 0 }), ball(0.045, P.leaf, [x - 0.005, 0.1, z], { detail: 0, scale: [1.1, 0.4, 1.1] })); }
  // a willow leans over the water, and a spring falls from the rocks
  if (L >= 4) {
    const x = 0.36, z = -0.35, top = 0.44 + L * 0.03;
    g.add(cyl(0.02, 0.036, top * 0.8, P.trunk, [x, 0, z], { sides: 6, rot: [0.12, 0, 0.12] }), ball(0.17, '#8dbb4f', [x - 0.07, top, z + 0.07], { scale: [1.05, 0.72, 1.05] }));
    for (let i = 0; i < 13; i++) { const a = i / 13 * PI * 2, q = 0.15; g.add(cone(0.05, -(0.26 + (i * 5 % 4) * 0.035), ['#7fb04a', P.leafLight, '#8dbb4f'][i % 3], [Math.min(0.45, x - 0.07 + sin(a) * q), top + 0.03, Math.max(-0.45, z + 0.07 + cos(a) * q)], { sides: 4 })); }
  }
  if (L >= 5) {
    const x = -0.34, z = -0.34;
    g.add(ball(0.12, P.stoneDark, [x - 0.02, 0.08, z], { detail: 0 }), ball(0.1, P.stone, [x + 0.05, 0.17, z - 0.04], { detail: 0, scale: [1.1, 0.9, 0.8] }), ball(0.08, P.stoneLight, [x - 0.05, 0.22, z - 0.03], { detail: 0 }), ball(0.05, P.leaf, [x + 0.02, 0.27, z - 0.05], { detail: 0, scale: [1.3, 0.5, 1] }));
    g.add(box(0.06, 0.2, 0.012, '#8fd9e2', [x + 0.075, 0.03, z + 0.075], { rot: [-0.35, PI / 4, 0] }), box(0.02, 0.2, 0.016, '#d9f6fa', [x + 0.078, 0.032, z + 0.078], { rot: [-0.35, PI / 4, 0] }));
  }
  // the heart of the richest pond is a gilded fountain
  if (L >= 8) g.add(cyl(0.05, 0.065, 0.06, P.stoneLight, [0, 0.02, 0], { sides: 8 }), cyl(0.016, 0.026, 0.15, P.stoneLight, [0, 0.07, 0], { sides: 6 }), cyl(0.085, 0.03, 0.04, P.stoneLight, [0, 0.2, 0]), cyl(0.074, 0.074, 0.006, '#8fd9e2', [0, 0.238, 0]), plaque(0.15, 0.045, P.gold, [0, 0.33, 0]));
  // little jetty
  if (L >= 6) {
    const a = 0.95, dock = new THREE.Group(), [x, z] = at(a, 0.84);
    for (let i = 0; i < 6; i++) dock.add(box(0.13, 0.014, 0.034, i % 2 ? P.woodLight : P.wood, [0, 0.075, (i - 2.5) * 0.038]));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) dock.add(cyl(0.011, 0.011, 0.105, P.woodDark, [sx * 0.062, 0, sz * 0.095], { sides: 6 }));
    dock.position.set(x, 0, z); dock.rotation.y = a; g.add(dock);
  }
  if (L >= 4) for (const a of [0.2, 5.6]) { const [x, z] = at(a, 1.07); g.add(flowers(Math.max(-0.44, Math.min(0.44, x)), Math.min(0.44, z), rng, 0.02)); }
  if (L >= 7) for (const a of [-0.55, 2.1]) { const [x, z] = at(a, 1.04); g.add(lantern(Math.max(-0.44, Math.min(0.44, x)), Math.max(-0.44, Math.min(0.44, z)), 0.19)); }

  const flock = [duck(1.25, '#fffaf0', '#fffaf0')];
  if (L >= 5) flock.push(duck(0.7, '#ffd85e', '#ffd85e'));
  if (L >= 8) flock.push(duck(0.7, '#ffd85e', '#ffd85e'));
  g.add(...flock);
  const phase = rng() * 6; bake(g);
  g.userData.tick = t => flock.forEach((o, i) => {
    const a = t * 0.32 + phase - i * 0.62, r = R * (L >= 8 ? 0.45 : 0.36);
    o.position.set(sin(a) * r, surface - 0.004 + sin(t * 2 + i) * 0.003, cos(a) * r * 0.9);
    o.rotation.set(0, a + HALF + sin(t * 0.9 + i) * 0.12, sin(t * 2.2 + i) * 0.05);
  });
  g.userData.tick(0, 0);
  return g;
}

// ---------- road ----------

/** Outline of the paved area for a mask: arms of half width h, round centre of radius R, soft inner corners. */
function roadOutline(mask, h, R, fillet) {
  if (!mask) return Array.from({ length: 28 }, (_, i) => [cos(i / 28 * PI * 2) * R, sin(i / 28 * PI * 2) * R]);
  // angles in (x, z): +x 0, +z 90, -x 180, -z 270
  const arms = [[4, 0], [8, 1], [1, 2], [2, 3]].filter(([bit]) => mask & bit).map(([, q]) => q), out = [], alpha = Math.asin(Math.min(1, h / R));
  const put = (q, x, z) => { const [c, s] = [[1, 0], [0, 1], [-1, 0], [0, -1]][q]; out.push([x * c - z * s, x * s + z * c]); };
  arms.forEach((q, i) => {
    put(q, 0.5, -h); put(q, 0.5, h);
    const next = arms[(i + 1) % arms.length], turn = (next - q + 4) % 4 || 4;
    if (turn === 1) for (let k = 0; k <= 5; k++) { const u = k / 5; put(q, h + fillet * (1 - u) ** 2, h + fillet * u ** 2); }
    else {
      const from = alpha, span = turn * HALF - 2 * alpha, steps = Math.max(1, Math.round(span / 0.22));
      for (let k = 0; k <= (span < 0.01 ? 0 : steps); k++) { const a = from + span * k / steps; put(q, cos(a) * R, sin(a) * R); }
    }
  });
  return out;
}
/** Horizontal slab from an (x, z) outline, from the ground up to y. */
function slab(outline, y, color) {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, -z))), { depth: y, bevelEnabled: false });
  g.rotateX(-HALF); return part(g, color);
}
/** Flat stones, each a list of [x, z] corners. Only their tops are built: the sides are too low to be seen. */
function tops(stones, y, color) {
  const v = [];
  for (const s of stones) for (let i = 1; i < s.length - 1; i++) for (const [x, z] of [s[0], s[i + 1], s[i]]) v.push(x, y, z);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
  return part(g, color);
}
/** What tells the better roads apart from far away: width, colour, and the wheel tracks of the cart road.
 *  The stones lie in a grid of n to a tile, so they meet those of the next tile and of the arms at a crossing. */
const LAID = {
  2: { inner: 0.25, kerb: 0.04, n: 8, gap: 0.007, cut: 0, edge: '#968e84', joint: '#b3ab9d', stones: ['#ddd6c8', '#d3cbbb', '#e6dfd1'], extras: 0.385 },
  3: { inner: 1 / 3, kerb: 0.042, n: 12, gap: 0.005, cut: 0.02, edge: '#cfc7b9', joint: '#4b4748', stones: ['#6d6767', '#7b7473', '#625c5e'], extras: 0.435 },
};
const TRACK = '#b9ab97', GAUGE = 0.11, TREAD = 0.034;
/** The two wheel tracks of the cart road. They run on into every arm and bend with the road. */
function tracks(mask) {
  const arms = [[4, 0], [8, 1], [1, 2], [2, 3]].filter(([bit]) => mask & bit).map(([, q]) => q), out = [];
  const turn = (q, x, z) => { const [c, s] = [[1, 0], [0, 1], [-1, 0], [0, -1]][q]; return [x * c - z * s, x * s + z * c]; };
  // Part of a ring around (x, z), from angle a over span, as a row of quads.
  const curve = (q, x, z, r, a, span) => { const n = Math.ceil(span * 4), p = (k, e) => turn(q, x + cos(a + span * k / n) * (r + e), z + sin(a + span * k / n) * (r + e));
    for (let k = 0; k < n; k++) out.push([p(k, -TREAD), p(k, TREAD), p(k + 1, TREAD), p(k + 1, -TREAD)]); };
  const line = (q, from, side) => out.push([turn(q, from, side - TREAD), turn(q, 0.5, side - TREAD), turn(q, 0.5, side + TREAD), turn(q, from, side + TREAD)]);
  if (!arms.length) curve(0, 0, 0, 0.17, 0, PI * 2);
  else if (arms.length === 1) { for (const s of [-1, 1]) line(arms[0], 0, s * GAUGE); curve(arms[0], 0, 0, GAUGE, HALF, PI); }
  else if (arms.length === 2 && (arms[1] - arms[0]) % 2) { const q = arms[1] - arms[0] === 1 ? arms[0] : arms[1]; for (const s of [-1, 1]) curve(q, 0.5, 0.5, 0.5 + s * GAUGE, PI, HALF); }
  else for (const q of arms) for (const s of [-1, 1]) line(q, arms.includes((q + 2) % 4) ? 0 : -GAUGE - TREAD, s * GAUGE);
  return out;
}
function buildLaidRoad(mask, seed, level) {
  const rng = rngFrom(seed), g = new THREE.Group(), { inner, kerb, n, gap, cut, edge, joint, stones, extras } = LAID[level], R = mask ? inner : 0.36;
  g.add(slab(roadOutline(mask, inner + kerb, R + kerb, 0.03), 0.026, edge), slab(roadOutline(mask, inner, R, 0.02), 0.031, joint));
  const beds = stones.map(() => []), e = 0.5 / n - gap / 2;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x = (i + 0.5) / n - 0.5, z = (j + 0.5) / n - 0.5, midX = Math.abs(x) < inner, midZ = Math.abs(z) < inner;
    const armX = midZ && mask & (x < 0 ? 1 : 4), armZ = midX && mask & (z < 0 ? 2 : 8);
    if (!armX && !armZ && !(mask ? midX && midZ : Math.hypot(x, z) < R)) continue;
    const c = cut, ring = c ? [[-e, -e + c], [-e, e - c], [-e + c, e], [e - c, e], [e, e - c], [e, -e + c], [e - c, -e], [-e + c, -e]] : [[-e, -e], [-e, e], [e, e], [e, -e]];
    // Where the road ends in a curve, the outer stones are cut along it.
    beds[Math.floor(rng() * beds.length)].push(ring.map(([a, b]) => { const px = x + a, pz = z + b, k = armX || armZ ? 1 : Math.min(1, (R - gap) / Math.hypot(px, pz)); return [px * k, pz * k]; }).reverse());
  }
  beds.forEach((b, i) => b.length && g.add(tops(b, 0.036, stones[i])));
  if (level === 3) g.add(tops(tracks(mask), 0.041, TRACK));
  if (!mask) g.add(plaque(0.17, 0.014, P.roofRose, [0, 0.042, 0], { rot: [-HALF, 0, 0] }));
  // A lantern or a little grass, in a corner that is left beside the road.
  const cx = (rng() < 0.5 ? -1 : 1) * extras, cz = (rng() < 0.5 ? -1 : 1) * extras, roll = rng();
  if (roll < 0.2) g.add(lantern(cx, cz, 0.24), cyl(0.024, 0.03, 0.02, P.stone, [cx, 0, cz], { sides: 6 }));
  else if (roll < 0.5) for (let i = 0; i < 4; i++) g.add(cone(0.011, 0.05 + rng() * 0.03, i % 2 ? P.leaf : P.leafDark, [cx + (rng() - 0.5) * 0.05, 0, cz + (rng() - 0.5) * 0.05], { sides: 4 }));
  return bake(g);
}
/** Level 1 a path, 2 a paved road, 3 a cart road. */
export function buildRoad(mask, seed, level = 1) {
  if (level > 1) return buildLaidRoad(mask, seed, level);
  const rng = rngFrom(seed), g = new THREE.Group(), arms = [1, 2, 4, 8].filter(b => mask & b).length;
  const half = 0.19, lip = 0.03, R = arms === 0 ? 0.33 : arms === 1 ? 0.23 : half, inner = half - lip;
  g.add(slab(roadOutline(mask, half, R, 0.09), 0.021, '#b7956a'), slab(roadOutline(mask, inner, R - lip, 0.09), 0.029, P.path));
  // flat stones, laid where they fit
  const laid = [], fits = (x, z, r) => {
    const m = r + 0.008, c = inner - m;
    const inside = Math.hypot(x, z) < R - lip - m || (Math.abs(z) < c && ((mask & 1 && x < 0) || (mask & 4 && x > 0))) || (Math.abs(x) < c && ((mask & 2 && z < 0) || (mask & 8 && z > 0)));
    return inside && Math.abs(x) < 0.497 - r && Math.abs(z) < 0.497 - r && laid.every(o => Math.hypot(o[0] - x, o[1] - z) > o[2] + r + 0.008);
  };
  for (let i = 0; i < 260 && laid.length < 34; i++) {
    const r = i < 90 ? 0.036 + rng() * 0.016 : 0.018 + rng() * 0.014, x = (rng() - 0.5) * 0.98, z = (rng() - 0.5) * 0.98;
    if (!fits(x, z, r)) continue;
    laid.push([x, z, r]);
    g.add(cyl(r * 0.88, r, 0.012, [P.stoneLight, P.stone, '#e9d3ac', '#cbb692'][Math.floor(rng() * 4)], [x, 0.026, z], { sides: 5 + Math.floor(rng() * 3), rot: [0, rng() * 6, 0] }));
  }
  if (!mask) g.add(plaque(0.17, 0.014, P.roofRose, [0, 0.036, 0], { rot: [-HALF, 0, 0] }));
  // the four tile corners never lie on an arm, so extras go there
  const corner = () => [rng() < 0.5 ? -1 : 1, rng() < 0.5 ? -1 : 1], roll = rng();
  const [cx, cz] = corner(), reach = arms ? 0.31 : 0.36;
  if (roll < 0.16) g.add(lantern(cx * reach, cz * reach, 0.24), cyl(0.024, 0.03, 0.02, P.stone, [cx * reach, 0, cz * reach], { sides: 6 }));
  else if (roll < 0.42) g.add(flowers(cx * (reach + 0.03), cz * (reach + 0.02), rng, 0, 1.1));
  else if (roll < 0.6) for (let i = 0; i < 4; i++) g.add(cone(0.011, 0.05 + rng() * 0.03, i % 2 ? P.leaf : P.leafDark, [cx * reach + (rng() - 0.5) * 0.05, 0, cz * reach + (rng() - 0.5) * 0.05], { sides: 4, rot: [(rng() - 0.5) * 0.5, 0, (rng() - 0.5) * 0.5] }));
  return bake(g);
}

export const models = { Church, Library, Monument, Pond, Road: (level, seed) => buildRoad(15, seed) };

// Shared with models/realm.js
export { taper, dome, ring, arch, archWindow, puffyHeart, lantern as streetLamp };
