// House, Sawmill, Mill, Granary and Well. Each level adds something you can point at.
import * as THREE from 'three';
import { PALETTE as P, glow, metal, water, rngFrom, part, box, cyl, cone, ball, prism, heartShape, bake } from '../kit.js';

const STEEL = '#cdd6dd', STEEL_DARK = '#7f8a96', CUT = '#efd09a', SACK = '#e3c793', STRAW_DARK = '#b9853a';
const FLOWERS = [P.heart, '#ffd15c', '#fff3e0', P.roofRose, '#b98be0'];

// ---------- shared pieces ----------
const mix = (a, b, k) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();
const dark = (c, k = 0.2) => mix(c, '#2b1a22', k);
const group = (...c) => { const g = new THREE.Group(); c.length && g.add(...c); return g; };
/** Group placed at pos, turned by ry around y. */
const at = (pos, ry, ...children) => { const g = group(...children); g.position.set(...pos); g.rotation.y = ry; return g; };
const live = (pos, ...children) => { const g = at(pos, 0, ...children); g.userData.live = true; return g; };

/** Two slopes of overlapping shingle rows, ridge along z. w = eave to eave, h = rise, base centre at the origin. */
function shingles(w, h, d, color, { rows = 3, t = 0.03, ridge = dark(color, 0.3) } = {}) {
  const g = group(), a = Math.atan2(h, w / 2), len = Math.hypot(w / 2, h) / rows;
  for (const s of [-1, 1]) for (let i = 0; i < rows; i++) {
    const f = (i + 0.5) / rows, up = t * 0.5 + 0.004;
    g.add(part(new THREE.BoxGeometry(len * 1.2, t, d - (i % 2) * 0.012), i % 2 ? dark(color, 0.1) : color,
      [s * (w / 2 * (1 - f) + Math.sin(a) * up), h * f + Math.cos(a) * up, 0], { rot: [0, 0, -s * (a - 0.1)] }));
  }
  g.add(part(new THREE.BoxGeometry(0.05, 0.035, d + 0.02), ridge, [0, h + t + 0.006, 0]));
  return g;
}

/** Walls with gable ends and a shingle roof; ridge along z, centred on the ground. */
function cabin(w, wall, rise, d, wallColor, roofColor, { over = 0.045, rows = 3 } = {}) {
  const k = rise / (w / 2), roof = shingles(w + over * 2, rise + over * k, d + over * 2, roofColor, { rows });
  roof.position.y = wall - over * k;
  return group(prism([[-w / 2, 0], [w / 2, 0], [w / 2, wall], [0, wall + rise], [-w / 2, wall]], d, wallColor), roof);
}

/** Lit window facing +z, centred on pos. */
function pane(pos, w = 0.1, h = 0.11, { frame = P.woodDark, shutters, flowers } = {}) {
  const g = at(pos, 0, part(new THREE.BoxGeometry(w + 0.026, h + 0.026, 0.02), frame), part(new THREE.BoxGeometry(w, h, 0.02), glow, [0, 0, 0.005]),
    part(new THREE.BoxGeometry(0.01, h - 0.004, 0.02), frame, [0, 0, 0.009]), part(new THREE.BoxGeometry(w - 0.004, 0.01, 0.02), frame, [0, 0, 0.009]));
  if (shutters) for (const s of [-1, 1]) g.add(part(new THREE.BoxGeometry(w * 0.42, h + 0.02, 0.016), shutters, [s * (w * 0.72 + 0.014), 0, 0.006]));
  if (flowers) {
    g.add(part(new THREE.BoxGeometry(w + 0.05, 0.032, 0.045), P.wood, [0, -h / 2 - 0.024, 0.03]), part(new THREE.BoxGeometry(w + 0.04, 0.02, 0.04), P.leafDark, [0, -h / 2, 0.03]));
    for (let i = 0; i < 4; i++) g.add(ball(0.017, flowers[i % flowers.length], [(i / 3 - 0.5) * w * 1.15, -h / 2 + 0.018, 0.036 + (i % 2) * 0.012], { detail: 0 }));
  }
  return g;
}

/** Plank door facing +z with a stone step; pos = bottom centre on the wall. */
const door = (pos, w, h, color) => at(pos, 0, box(w + 0.034, h + 0.02, 0.022, P.woodDark), box(w, h, 0.03, color, [0, 0, 0.003]),
  box(0.007, h - 0.02, 0.034, dark(color, 0.25), [-w / 6, 0.01, 0.003]), box(0.007, h - 0.02, 0.034, dark(color, 0.25), [w / 6, 0.01, 0.003]),
  ball(0.009, metal, [w * 0.33, h * 0.48, 0.022], { detail: 0 }));

/** A spot smoke leaves from: see figures.vents(). */
const vent = pos => { const o = new THREE.Object3D(); o.position.set(...pos); o.userData.vent = true; return o; };
function chimney(pos, h, w = 0.075) {
  return at(pos, 0, box(w, h, w, P.stone), box(w + 0.006, 0.03, w + 0.006, P.stoneDark, [0, h * 0.62, 0]), box(w + 0.026, 0.025, w + 0.026, P.stoneLight, [0, h, 0]),
    cyl(0.018, 0.022, 0.04, P.roofRed, [0, h + 0.025, 0], { sides: 6 }), vent([0, h + 0.07, 0]));
}

const bush = (pos, r, bloom) => { const g = at(pos, 0, ball(r, P.leaf, [0, r * 0.7, 0], { scale: [1, 0.85, 1] }));
  if (bloom) for (let i = 0; i < 4; i++) g.add(ball(r * 0.24, bloom, [Math.cos(i * 1.7) * r * 0.65, r * (1.15 + (i % 2) * 0.25), Math.sin(i * 1.7) * r * 0.65], { detail: 0 })); return g; };
const flower = (pos, color, h = 0.055) => at(pos, 0, box(0.008, h, 0.008, P.leafDark), ball(0.02, color, [0, h, 0], { detail: 0 }));
const sack = (pos, s = 1, ry = 0) => at(pos, ry, ball(0.06 * s, SACK, [0, 0.055 * s, 0], { scale: [1, 1.05, 0.85] }),
  cyl(0.016 * s, 0.026 * s, 0.03 * s, dark(SACK, 0.12), [0, 0.108 * s, 0], { sides: 6 }), cone(0.03 * s, -0.03 * s, SACK, [0, 0.16 * s, 0], { sides: 6 }));
const lantern = pos => at(pos, 0, box(0.04, 0.045, 0.04, glow), box(0.052, 0.012, 0.052, P.iron, [0, 0.045, 0]), box(0.05, 0.01, 0.05, P.iron, [0, -0.01, 0]));
/** Log along z, pale cut ends. */
const log = (r, len, pos, bark = P.wood) => at(pos, 0, part(new THREE.CylinderGeometry(r, r, len, 8), bark, [0, 0, 0], { rot: [Math.PI / 2, 0, 0] }),
  part(new THREE.CylinderGeometry(r * 0.8, r * 0.8, len + 0.012, 8), CUT, [0, 0, 0], { rot: [Math.PI / 2, 0, 0] }),
  part(new THREE.CylinderGeometry(r * 0.35, r * 0.35, len + 0.018, 6), P.woodLight, [0, 0, 0], { rot: [Math.PI / 2, 0, 0] }));
const heart = (s, depth, color, pos) => { const g = new THREE.ExtrudeGeometry(heartShape(s), { depth, bevelEnabled: false, curveSegments: 4 }); g.translate(0, 0, -depth / 2); return part(g, color, pos); };
/** Beam between two points. */
function beam(a, b, t, color) {
  const u = new THREE.Vector3(...a), v = new THREE.Vector3(...b), m = part(new THREE.BoxGeometry(t, u.distanceTo(v), t), color, u.clone().lerp(v, 0.5).toArray());
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.sub(u).normalize()); return m;
}
/** Waving pennant with a small heart; the pole is static, the cloth is live. */
function flag(root, [x, y, z], h, color, ticks) {
  root.add(cyl(0.009, 0.011, h, P.woodDark, [x, y, z], { sides: 6 }), ball(0.02, P.gold, [x, y + h + 0.01, z]));
  const cloth = live([x, y + h - 0.075, z], prism([[0, -0.06], [0.2, -0.06], [0.16, 0], [0.2, 0.06], [0, 0.06]], 0.012, color, [0.005, 0, 0]), heart(0.07, 0.024, color === P.heart ? P.cream : P.heart, [0.08, 0, 0]));
  root.add(cloth); ticks.push(t => { cloth.rotation.y = Math.sin(t * 2.1 + x * 9) * 0.35; });
}
const finish = (root, ticks) => { const out = bake(root); if (ticks.length) out.userData.tick = (t, dt) => ticks.forEach(f => f(t, dt)); return out; };

// ---------- House ----------
/** From above a town is all roofs. These tell its houses apart and still say home; teal, slate and straw belong to other buildings. The last is the usual one. */
const ROOFS = [['#b9785a', '#cf946b'], ['#c65f42', '#dc7d55'], ['#9c5468', '#b56c7c'], [P.roofRed, P.roofRose]];
function House(level, seed) {
  const r = rngFrom(seed), pick = a => a[Math.floor(r() * a.length)], root = group(), ticks = [];
  const tiles = mix(...ROOFS[seed % ROOFS.length], r() * 0.9), roof = level === 1 ? P.thatch : tiles, wall = mix(P.cream, P.plaster, r() * 0.6), paint = pick([P.roofTeal, P.roofPlum, P.pine, P.roofSlate]);
  const blooms = [pick(FLOWERS), pick(FLOWERS)], wing = level >= 3, tall = level >= 4;
  const w = wing ? 0.54 : level === 1 ? 0.52 : 0.64, d = 0.44, x = wing ? -0.17 : 0, z = wing ? -0.16 : -0.06, h = level >= 6 ? 0.72 : tall ? 0.55 : level === 1 ? 0.29 : 0.34, rise = 0.25, front = z + d / 2;

  root.add(at([x, 0, z], 0, box(w + 0.03, 0.05, d + 0.03, P.stone)), at([x, 0, z], Math.PI / 2, cabin(d, h, rise, w, wall, roof, { rows: 4 })));
  for (const s of [-1, 1]) root.add(box(0.032, h - 0.04, 0.032, P.wood, [x + s * (w / 2 - 0.008), 0.04, front - 0.008]));
  root.add(box(w + 0.012, 0.028, 0.026, P.wood, [x, h - 0.04, front - 0.002]));
  // timber on the gable end that faces the usual camera
  for (const s of [-1, 1]) root.add(box(0.024, 0.026, d + 0.01, P.wood, [x + s * (w / 2 - 0.004), h - 0.02, z]), box(0.024, rise - 0.05, 0.026, P.wood, [x + s * (w / 2 - 0.004), h, z]));

  // the back is seen too once the camera orbits
  const back = z - d / 2;
  for (const s of [-1, 1]) root.add(box(0.032, h - 0.04, 0.032, P.wood, [x + s * (w / 2 - 0.008), 0.04, back + 0.008]), at([x + s * w * 0.22, 0.18, back], Math.PI, pane([0, 0, 0], 0.1, 0.11, { shutters: paint })));
  root.add(box(w + 0.012, 0.028, 0.026, P.wood, [x, h - 0.04, back + 0.002]));
  if (tall) for (const s of [-1, 1]) root.add(at([x + s * w * 0.22, 0.42, back], Math.PI, pane([0, 0, 0], 0.09, 0.1)));
  if (tall) root.add(box(w + 0.012, 0.03, 0.028, P.wood, [x, 0.295, back + 0.002]));

  const dx = x - w * 0.22;
  root.add(door([dx, 0.05, front], 0.11, 0.19, paint), box(0.17, 0.03, 0.08, P.stoneLight, [dx, 0, front + 0.05]), pane([x + w * (wing ? 0.15 : 0.2), 0.18, front], 0.11, 0.11, { shutters: paint, flowers: blooms }));
  if (!wing) root.add(at([x + w / 2, 0.18, z], Math.PI / 2, pane([0, 0, 0], 0.1, 0.1)));
  root.add(bush([x - w / 2 + 0.03, 0, front + 0.06], 0.05, level > 1 && blooms[0]));
  if (level === 1) root.add(vent([x - w * 0.2, h + rise + 0.02, z])); // through the thatch
  if (level >= 2) root.add(chimney([x - w * 0.27, h + 0.08, z - 0.09], 0.29, 0.085), box(0.2, 0.016, 0.1, P.path, [dx, 0, front + 0.13]));

  if (tall) {
    root.add(box(w + 0.012, 0.03, 0.028, P.wood, [x, 0.295, front - 0.002]), box(0.024, 0.03, d + 0.01, P.wood, [x - w / 2 + 0.004, 0.295, z]));
    for (const s of [-1, 1]) root.add(pane([x + s * w * 0.24, 0.42, front], 0.09, 0.1, { flowers: s > 0 && level >= 6 ? blooms : null }), beam([x + s * w * 0.44, 0.33, front + 0.002], [x + s * w * 0.4, 0.5, front + 0.002], 0.018, P.wood));
  }
  if (level >= 6) for (const s of [-1, 1]) root.add(box(w + 0.012, 0.028, 0.028, P.wood, [x, 0.505, z + s * (d / 2 - 0.002)]), pane([x + s * w * 0.24, 0.6, front], 0.09, 0.09), at([x + s * w * 0.22, 0.6, back], Math.PI, pane([0, 0, 0], 0.09, 0.09)));
  if (wing) {
    const big = level >= 6, ww = 0.31, wh = big ? 0.47 : 0.25, wd = 0.48, wx = 0.265, wz = -0.06, wf = wz + wd / 2;
    root.add(box(ww + 0.03, 0.05, wd + 0.03, P.stone, [wx, 0, wz]), at([wx, 0, wz], 0, cabin(ww, wh, 0.21, wd, wall, dark(roof, 0.08), { over: 0.035 })));
    root.add(box(ww + 0.01, 0.026, 0.024, P.wood, [wx, wh - 0.015, wf - 0.002]), box(0.024, 0.15, 0.022, P.wood, [wx, wh, wf - 0.002]));
    for (const s of [-1, 1]) root.add(box(0.028, wh - 0.05, 0.028, P.wood, [wx + s * (ww / 2 - 0.007), 0.05, wf - 0.007]));
    root.add(pane([wx, 0.155, wf], 0.13, 0.1, { flowers: blooms }), at([wx + ww / 2, 0.16, wz], Math.PI / 2, pane([0, 0, 0], 0.09, 0.09)));
    if (big) root.add(pane([wx, 0.355, wf], 0.1, 0.11, { shutters: paint }), at([wx + ww / 2, 0.36, wz], Math.PI / 2, pane([0, 0, 0], 0.09, 0.09)), box(ww + 0.01, 0.024, 0.024, P.wood, [wx, 0.255, wf - 0.002]));
  }
  if (level >= 5) {
    root.add(at([x, h + 0.015, front - 0.1], 0, cabin(0.17, 0.12, 0.1, 0.17, wall, roof, { over: 0.025, rows: 2 })), pane([x, h + 0.085, front - 0.014], 0.075, 0.075));
    for (let i = 0; i < 5; i++) root.add(box(0.022, 0.085, 0.018, P.cream, [-0.45 + i * 0.05, 0, 0.43]), box(0.022, 0.085, 0.018, P.cream, [0.12 + i * 0.075, 0, 0.43]));
    root.add(box(0.23, 0.016, 0.012, P.cream, [-0.35, 0.045, 0.43]), box(0.33, 0.016, 0.012, P.cream, [0.27, 0.045, 0.43]));
    for (let i = 0; i < 6; i++) root.add(flower([0.12 + i * 0.062, 0, 0.32 + r() * 0.05], pick(FLOWERS)));
  }
  if (level >= 6) root.add(bush([-0.41, 0, 0.32], 0.055, blooms[1]),
    box(0.02, 0.24, 0.02, P.wood, [-0.215, 0, 0.43]), box(0.02, 0.24, 0.02, P.wood, [-0.045, 0, 0.43]), ...[-1, 0, 1].map(i => ball(0.05, i ? P.leaf : P.leafLight, [-0.13 + i * 0.065, 0.25 - Math.abs(i) * 0.012, 0.43], { scale: [1, 0.6, 0.8] })),
    ...[-1, 0, 1].map(i => ball(0.018, blooms[0], [-0.13 + i * 0.06, 0.275, 0.455], { detail: 0 })));
  if (level === 6) root.add(chimney([0.36, 0.5, -0.2], 0.28, 0.07));
  if (level >= 7) {
    // a manor now: round tower behind the wing, gilded ridge
    const tx = 0.29, tz = -0.29, th = 0.98;
    root.add(cyl(0.13, 0.13, th, wall, [tx, 0, tz]), cyl(0.145, 0.145, 0.06, P.stone, [tx, 0, tz]), cyl(0.15, 0.135, 0.035, P.wood, [tx, th - 0.03, tz]), cone(0.185, 0.32, P.roofTeal, [tx, th, tz], { sides: 10 }), ball(0.028, metal, [tx, th + 0.33, tz]));
    for (const a of [0.15, -0.9, 1.6]) root.add(at([tx, th - 0.14, tz], a, pane([0, 0, 0.128], 0.06, 0.1)));
    flag(root, [tx, th + 0.33, tz], 0.24, P.heart, ticks);
    root.add(box(w + 0.1, 0.03, 0.055, P.gold, [x, h + rise + 0.03, z]), heart(0.1, 0.03, P.heart, [0.265, 0.56, 0.195]));
  }
  return finish(root, ticks);
}

// ---------- Sawmill ----------
/** Toothed blade in the xy plane, centred on the origin. */
function sawBlade(r) {
  const n = 16, pts = [];
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, b = (i + 0.75) / n * Math.PI * 2; pts.push([Math.cos(a) * r * 0.84, Math.sin(a) * r * 0.84], [Math.cos(b) * r, Math.sin(b) * r]); }
  const slots = [0, 1, 2, 3, 4].map(i => { const a = i / 5 * Math.PI * 2; return part(new THREE.CylinderGeometry(r * 0.1, r * 0.1, 0.024, 6), STEEL_DARK, [Math.cos(a) * r * 0.58, Math.sin(a) * r * 0.58, 0], { rot: [Math.PI / 2, 0, 0] }); });
  return group(prism(pts, 0.016, STEEL), ...slots, part(new THREE.CylinderGeometry(r * 0.28, r * 0.28, 0.034, 8), P.roofRed, [0, 0, 0], { rot: [Math.PI / 2, 0, 0] }), part(new THREE.CylinderGeometry(r * 0.12, r * 0.12, 0.05, 6), P.iron, [0, 0, 0], { rot: [Math.PI / 2, 0, 0] }));
}
/** Open shed: posts, plank back wall, gable roof with its ridge along z. */
function shed(w, wall, rise, d, roofColor, over = 0.04) {
  const g = group(), k = rise / (w / 2), roof = shingles(w + over * 2, rise + over * k, d + over * 2, roofColor, { rows: 3 });
  roof.position.y = wall - over * k; g.add(roof);
  for (const s of [-1, 1]) { for (const e of [-1, 1]) g.add(box(0.036, wall, 0.036, P.woodDark, [s * (w / 2 - 0.02), 0, e * (d / 2 - 0.02)])); g.add(box(0.034, 0.034, d, P.wood, [s * (w / 2 - 0.02), wall - 0.034, 0])); }
  for (const e of [-1, 1]) g.add(prism([[-w / 2, 0], [w / 2, 0], [0, rise]], 0.025, P.woodLight, [0, wall, e * (d / 2 - 0.02)]), box(w, 0.032, 0.036, P.wood, [0, wall - 0.03, e * (d / 2 - 0.02)]));
  return g;
}
function Sawmill(level, seed) {
  const r = rngFrom(seed), root = group(), ticks = [], roof = level === 1 ? P.woodLight : level >= 8 ? P.roofRed : mix(P.roofSlate, P.roofTeal, r() * 0.45), bay = level >= 4;
  root.add(box(0.92, 0.014, 0.9, '#d8b27a', [0, 0, 0]));
  // main shed, ridge along x, open to the front
  root.add(at([-0.16, 0, -0.21], Math.PI / 2, shed(0.42, 0.42, 0.18, 0.56, roof)));
  for (let i = 0; i < 6; i++) root.add(box(0.088, 0.4, 0.02, i % 2 ? P.wood : P.woodLight, [-0.395 + i * 0.094, 0, -0.4]));
  root.add(box(0.3, 0.12, 0.12, P.wood, [-0.2, 0, -0.27]), box(0.33, 0.02, 0.15, P.woodLight, [-0.2, 0.12, -0.27]));

  // saw bench with the blade standing proud of it
  const bx = -0.21, bz = 0.2, by = 0.25;
  root.add(box(0.5, 0.03, 0.09, P.woodLight, [-0.2, 0.12, bz + 0.065]), box(0.5, 0.03, 0.09, P.woodLight, [-0.2, 0.12, bz - 0.065]));
  for (const s of [-1, 1]) for (const e of [-1, 1]) root.add(box(0.035, 0.12, 0.035, P.woodDark, [-0.2 + s * 0.22, 0, bz + e * 0.085]));
  root.add(box(0.05, by + 0.02, 0.03, P.iron, [bx, 0, bz - 0.06]), part(new THREE.CylinderGeometry(0.014, 0.014, 0.16, 6), P.iron, [bx, by, bz - 0.04], { rot: [Math.PI / 2, 0, 0] }));
  const blade = live([bx, by, bz], sawBlade([0.13, 0.15, 0.17, 0.185, 0.19, 0.195, 0.2, 0.2][level - 1])); root.add(blade);
  const trunk = live([0, 0.205, bz], at([0, 0, 0], Math.PI / 2, log(0.058, 0.34, [0, 0, 0]))); root.add(trunk);
  const phase = r() * 6; ticks.push(t => { blade.rotation.z = -t * 7 - phase; trunk.position.x = 0.06 + Math.sin(t * 0.8 + phase) * 0.045; });
  root.add(cone(level >= 5 ? 0.09 : 0.06, level >= 5 ? 0.08 : 0.05, CUT, [-0.4, 0.01, 0.35], { sides: 7 }));

  // log stack: pale ends to the front
  const rows = level >= 7 ? 4 : level >= 3 ? 3 : 2, R = rows > 3 ? 0.034 : bay ? 0.043 : rows > 2 ? 0.05 : 0.06, lz = bay ? -0.12 : -0.18;
  for (let j = 0; j < rows; j++) for (let i = 0; i < rows - j; i++) root.add(log(R, 0.46 + r() * 0.04, [0.3 + (i - (rows - j - 1) / 2) * R * 2, 0.014 + R + j * R * 1.74, lz + r() * 0.03], (i + j) % 2 ? P.trunk : P.wood));
  // plank pile
  if (level >= 2) for (let j = 0; j < Math.min(7, level * 2); j++) for (let i = 0; i < 2; i++) root.add(box(0.27, 0.02, 0.062, (i + j) % 2 ? CUT : P.woodLight, [0.3 + (r() - 0.5) * 0.02, 0.014 + j * 0.024, 0.3 + i * 0.07]));
  if (level === 3 || level === 4) root.add(cyl(0.032, 0.036, 0.4, P.iron, [-0.33, 0.42, -0.31], { sides: 8 }), cone(0.06, 0.05, STEEL_DARK, [-0.33, 0.84, -0.31]), cyl(0.043, 0.043, 0.03, P.roofRed, [-0.33, 0.7, -0.31], { sides: 8 }));
  if (bay) root.add(at([0.3, 0, -0.23], 0, shed(0.28, 0.5, 0.2, 0.42, mix(roof, P.roofTeal, 0.45), 0.022)));
  if (level >= 5) root.add(box(0.13, 0.98, 0.13, '#b5634a', [-0.36, 0, -0.36]), box(0.15, 0.03, 0.15, P.stoneLight, [-0.36, 0.72, -0.36]), box(0.17, 0.04, 0.17, P.stoneDark, [-0.36, 0.98, -0.36]), cyl(0.035, 0.042, 0.06, P.iron, [-0.36, 1.02, -0.36], { sides: 8 }));
  if (level >= 6) {
    root.add(box(0.045, 1.0, 0.045, P.woodDark, [0.125, 0, 0.05]), box(0.09, 0.05, 0.09, P.stoneDark, [0.125, 0, 0.05]));
    const jib = live([0.125, 0.98, 0.05], box(0.036, 0.036, 0.5, P.wood, [0, 0, 0.1]), box(0.07, 0.07, 0.07, P.stoneDark, [0, -0.04, -0.13]), beam([0, 0.14, 0], [0, 0.03, 0.32], 0.014, P.iron), box(0.036, 0.15, 0.036, P.woodDark),
      box(0.009, 0.2, 0.009, P.cream, [0, -0.2, 0.31]), at([0, -0.25, 0.31], Math.PI / 2, log(0.045, 0.24, [0, 0, 0])), box(0.012, 0.1, 0.1, P.cream, [0, -0.3, 0.31]));
    root.add(jib); ticks.push(t => { jib.rotation.y = 0.15 + Math.sin(t * 0.35 + phase) * 0.5; });
  }
  if (level >= 7) root.add(at([-0.14, 0.44, -0.14], 0, cabin(0.3, 0.2, 0.15, 0.34, P.woodLight, level >= 8 ? P.roofRed : P.roofTeal, { over: 0.03 })), pane([-0.2, 0.55, 0.032], 0.08, 0.08), pane([-0.08, 0.55, 0.032], 0.08, 0.08));
  if (level >= 8) {
    flag(root, [0.3, 0.72, -0.05], 0.24, P.heart, ticks);
    root.add(lantern([-0.41, 0.32, 0.03]), lantern([0.09, 0.32, 0.02]), box(0.06, 0.03, 0.42, P.gold, [-0.14, 0.822, -0.14]), heart(0.09, 0.03, P.gold, [-0.14, 0.68, 0.035]));
  }
  return finish(root, ticks);
}

// ---------- Mill ----------
function Mill(level, seed) {
  const r = rngFrom(seed), root = group(), ticks = [], z = -0.13, h = 0.52 + level * 0.07, rb = 0.25, rt = 0.165, S = 0.46, sailZ = 0.24;
  const cap = level === 1 ? P.thatch : mix(P.roofTeal, P.roofSlate, r() * 0.4), at8 = Math.PI / 8, rad = y => rb + (rt - rb) * y / h;
  // tapered eight-sided tower, flat side to the front
  const ring = (y0, y1, extra, color) => cyl(rad(y1) + extra, rad(y0) + extra, y1 - y0, color, [0, y0, z], { sides: 8, rot: [0, at8, 0] });
  root.add(ring(0, h, 0, level === 1 ? P.woodLight : P.cream), ring(0, level >= 7 ? 0.3 : 0.13, level >= 7 ? 0.012 : 0.02, P.stone), ring(0.13, 0.155, 0.026, P.stoneLight), ring(h - 0.05, h, 0.014, P.wood));
  root.add(at([0, 0, z], Math.PI, pane([0, h * 0.68, rad(h * 0.68) * Math.cos(at8) - 0.003], 0.07, 0.09)));
  if (level >= 2) root.add(ring(h * 0.55, h * 0.55 + 0.03, 0.008, P.wood));
  const face = y => z + rad(y) * Math.cos(at8);
  root.add(door([0, 0.02, face(0.1) + 0.016], 0.12, 0.2, P.roofRed), box(0.18, 0.03, 0.08, P.stoneLight, [0, 0, face(0) + 0.05]));
  for (const s of [-1, 1]) root.add(at([0, 0, z], s * Math.PI / 4, pane([0, h * 0.5, rad(h * 0.5) * Math.cos(at8) - 0.003], 0.07, 0.09)));

  // cap, from a plain hood to a domed one with gold
  const capR = rt + 0.045;
  if (level < 4) root.add(cone(capR, 0.29, cap, [0, h, z], { sides: 8, rot: [0, at8, 0] }), cyl(capR + 0.012, capR + 0.012, 0.022, dark(cap), [0, h - 0.005, z], { sides: 8, rot: [0, at8, 0] }));
  else {
    const dome = new THREE.LatheGeometry([[capR + 0.02, 0], [capR + 0.012, 0.05], [capR * 0.86, 0.13], [capR * 0.5, 0.2], [0.03, 0.245], [0.012, 0.29], [0, 0.29]].map(p => new THREE.Vector2(...p)), 10);
    root.add(part(dome, level >= 8 ? metal : cap, [0, h, z]), cyl(capR + 0.026, capR + 0.026, 0.026, level === 8 ? P.roofRed : level >= 6 ? metal : dark(cap), [0, h - 0.008, z], { sides: 10 }), ball(0.024, metal, [0, h + 0.3, z]));
  }
  const hub = h + 0.045;
  root.add(part(new THREE.CylinderGeometry(0.026, 0.032, sailZ - z - 0.02, 8), P.woodDark, [0, hub, (sailZ + z) / 2], { rot: [Math.PI / 2, 0, 0] }), box(0.1, 0.1, 0.1, P.wood, [0, hub - 0.05, z + capR - 0.03]));

  // sails: spar, lattice and a canvas that gets richer
  const sails = live([0, hub, sailZ]), stripe = level >= 7 ? P.heart : level >= 4 ? P.roofRose : null;
  for (let k = 0; k < 4; k++) {
    const g = group(box(0.024, S, 0.022, P.woodDark)), wide = 0.125, y0 = 0.11, len = S - y0 - 0.008, bars = 5;
    const blade = group(box(wide - 0.022, len - 0.01, 0.007, P.cream, [wide / 2, y0 + 0.005, 0]), box(0.013, len, 0.018, P.wood, [wide - 0.006, y0, 0]));
    for (let i = 0; i <= bars; i++) blade.add(box(wide, 0.011, 0.018, P.wood, [wide / 2, y0 + (len - 0.011) * i / bars, 0]));
    if (stripe) for (const i of level >= 7 ? [0, 2, 4] : [4]) blade.add(box(wide - 0.03, len / bars - 0.014, 0.012, stripe, [wide / 2 - 0.002, y0 + len * i / bars + 0.008, 0]));
    blade.rotation.y = 0.16; g.add(blade); g.rotation.z = k * Math.PI / 2; sails.add(g);
  }
  sails.add(part(new THREE.CylinderGeometry(0.042, 0.05, 0.05, 8), level >= 3 ? metal : P.wood, [0, 0, 0.012], { rot: [Math.PI / 2, 0, 0] }));
  root.add(sails); const phase = r() * 6; ticks.push(t => { sails.rotation.z = -t * (0.7 + level * 0.05) - phase; });

  // sacks, gallery, fantail, garden
  const spots = [[0.3, 0.12, 1.15], [0.37, 0.25, 1], [0.25, 0.27, 0.9], [-0.33, 0.14, 1.1], [-0.27, 0.27, 0.95], [-0.4, 0.27, 0.9]];
  spots.slice(0, Math.min(6, level - 1)).forEach(([sx, sz, s]) => root.add(sack([sx, 0, sz], s, r() * 3)));
  if (level >= 3) {
    const gy = 0.33, gr = rad(gy) + 0.1;
    root.add(cyl(gr, gr - 0.02, 0.026, P.woodLight, [0, gy, z], { sides: 8, rot: [0, at8, 0] }), part(new THREE.TorusGeometry(gr - 0.012, 0.008, 4, 8), P.wood, [0, gy + 0.1, z], { rot: [Math.PI / 2, 0, at8] }));
    for (let i = 0; i < 8; i++) { const a = at8 + i * Math.PI / 4, cx = Math.cos(a), cz = Math.sin(a); root.add(box(0.016, 0.1, 0.016, P.wood, [cx * (gr - 0.012), gy + 0.02, z + cz * (gr - 0.012)]), beam([cx * rad(0.2), 0.2, z + cz * rad(0.2)], [cx * (gr - 0.03), gy, z + cz * (gr - 0.03)], 0.02, P.woodDark)); }
  }
  if (level >= 5) root.add(at([0.36, 0, -0.27], 0, box(0.2, 0.17, 0.26, P.plaster), at([0, 0.17, 0], 0, prism([[-0.12, 0], [0.12, 0], [-0.12, 0.13]], 0.31, cap)), pane([0, 0.09, 0.13], 0.08, 0.07)));
  if (level >= 6) for (let i = 0; i < 7; i++) root.add(flower([-0.44 + r() * 0.1, 0, -0.38 + i * 0.07], FLOWERS[i % 5]));
  if (level >= 7) {
    root.add(beam([0, hub + 0.02, z - 0.1], [0, hub + 0.1, -0.385], 0.02, P.wood));
    const fan = live([0, hub + 0.1, -0.385]); for (let k = 0; k < 6; k++) { const b = group(box(0.045, 0.09, 0.01, k % 2 ? P.cream : P.heart, [0, 0.015, 0])); b.rotation.z = k * Math.PI / 3; fan.add(b); }
    fan.rotation.order = 'YXZ'; fan.rotation.y = Math.PI / 2; root.add(fan); ticks.push(t => { fan.rotation.z = t * 3; });
  }
  if (level >= 8) root.add(lantern([-0.13, 0.17, face(0.17) + 0.05]), lantern([0.13, 0.17, face(0.17) + 0.05]), heart(0.12, 0.03, metal, [0, h * 0.8, face(h * 0.8) + 0.01]));
  return finish(root, ticks);
}

// ---------- Granary ----------
/** Layered straw cone. */
function thatch(r, h, pos, layers = 3, sides = 12, tiled = false) {
  const [one, two, hem] = tiled ? [P.roofRed, '#b93d4e', P.gold] : [P.thatch, mix(P.thatch, P.wheat, 0.55), STRAW_DARK];
  const g = at(pos, 0);
  for (let i = 0; i < layers; i++) {
    const f0 = i / layers, f1 = (i + 1) / layers, last = i === layers - 1;
    g.add(cyl(last ? 0.012 : r * (1 - f1) + 0.012, r * (1 - f0) + (i ? 0.034 : 0.014), h / layers, i % 2 ? two : one, [0, h * f0, 0], { sides }),
      cyl(r * (1 - f0) + (i ? 0.034 : 0.014), r * (1 - f0) - 0.012, 0.03, hem, [0, h * f0 - 0.028, 0], { sides }));
  }
  return g.add(cyl(0.022, 0.034, 0.05, tiled ? P.gold : P.roofRed, [0, h - 0.035, 0], { sides: 6 })) && g;
}
/** Round plank store standing on staddle stones. */
function store(r, h, lift, roofH, over, wood = P.woodLight, n = 12, tiled = false) {
  const g = group(), legs = n > 8 ? 5 : 3;
  for (let i = 0; i < legs; i++) { const a = i / legs * Math.PI * 2 + 0.3, x = Math.cos(a) * r * 0.75, z = Math.sin(a) * r * 0.75; g.add(cyl(0.024, 0.038, lift - 0.03, P.stone, [x, 0, z], { sides: 5 }), cyl(0.05, 0.05, 0.03, P.stoneLight, [x, lift - 0.03, z], { sides: 6 })); }
  g.add(cyl(r + 0.025, r + 0.025, 0.03, P.woodDark, [0, lift, 0], { sides: n }), cyl(r, r * 0.94, h, wood, [0, lift + 0.03, 0], { sides: n }));
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; g.add(at([0, 0, 0], a, box(0.02, h, 0.02, P.wood, [0, lift + 0.03, r * 0.975]))); }
  for (const f of [0.22, 0.78]) g.add(cyl(r + 0.013, r + 0.011, 0.028, P.roofRed, [0, lift + 0.03 + h * f, 0], { sides: n }));
  return g.add(thatch(r + over, roofH, [0, lift + 0.03 + h, 0], n > 8 ? 3 : 2, n, tiled)) && g;
}
function Granary(level, seed) {
  const r = rngFrom(seed), root = group(), ticks = [], two = level >= 4, x = two ? -0.14 : 0, z = two ? -0.13 : -0.08;
  const best = level >= 8, R = [0.19, 0.22, 0.25][level - 1] ?? 0.25, lift = 0.1, h = [0.24, 0.33, 0.42, 0.42, 0.44][level - 1] ?? 0.56, top = lift + 0.03 + h, f = z + R;
  root.add(at([x, 0, z], 0, store(R, h, lift, 0.26 + R * 0.4, 0.085, level >= 5 ? P.cream : P.woodLight, 12, best)));
  // hatch and ladder on the front
  const hy = lift + 0.03 + h * 0.5;
  root.add(part(new THREE.BoxGeometry(0.15, 0.17, 0.03), P.woodDark, [x, hy, f]), part(new THREE.BoxGeometry(0.115, 0.135, 0.036), P.roofRed, [x, hy, f + 0.004]), beam([x - 0.045, hy - 0.055, f + 0.024], [x + 0.045, hy + 0.055, f + 0.024], 0.014, P.cream), beam([x + 0.045, hy - 0.055, f + 0.024], [x - 0.045, hy + 0.055, f + 0.024], 0.014, P.cream));
  const foot = f + 0.19, head = f + 0.035, ly = hy - 0.07;
  for (const s of [-1, 1]) root.add(beam([x + s * 0.05, 0, foot], [x + s * 0.05, ly + 0.02, head], 0.017, P.woodDark));
  for (let i = 1; i < 6; i++) root.add(box(0.1, 0.014, 0.016, P.wood, [x, ly * i / 6, foot + (head - foot) * i / 6]));
  // sacks and wheat sheaves
  [[0.2, 0.3, 1.1], [0.32, 0.36, 0.95], [-0.24, 0.32, 1.05], [0.24, 0.4, 0.8], [-0.35, 0.36, 0.95], [-0.29, 0.42, 0.8]].slice(0, Math.min(level >= 7 ? 4 : 5, 1 + level)).forEach(([sx, sz, s]) => root.add(sack([sx, 0, sz], s, r() * 3)));
  if (level >= 3) {
    // hoist: beam out of the thatch with a sack going up and down
    const hx = x + (two ? -0.15 : 0.17), hz = z + 0.4;
    root.add(beam([hx, top + 0.07, z + 0.1], [hx, top + 0.07, hz + 0.03], 0.032, P.woodDark), beam([hx, top - 0.02, f - 0.06], [hx, top + 0.06, hz - 0.06], 0.02, P.wood), part(new THREE.CylinderGeometry(0.026, 0.026, 0.02, 8), P.iron, [hx, top + 0.045, hz], { rot: [0, 0, Math.PI / 2] }));
    const rope = live([hx, top + 0.04, hz], box(0.009, 1, 0.009, P.cream, [0, -1, 0])), load = live([hx, 0.2, hz], sack([0, 0, 0], 0.95));
    root.add(rope, load); const phase = r() * 6;
    ticks.push(t => { const y = 0.17 + (top - 0.33) * (0.5 + 0.5 * Math.sin(t * 0.7 + phase)); load.position.y = y; rope.scale.y = top + 0.04 - y - 0.13; });
  }
  if (two) root.add(at([0.31, 0, 0.1], 0, store(0.115, level >= 6 ? 0.42 : 0.32, 0.07, 0.22, 0.045, P.wheat, 8, best)));
  if (level >= 5) root.add(beam([x + 0.15, 0.4, z + 0.12], [0.24, 0.36, 0.06], 0.05, P.wood), at([-0.4, 0, 0.2], 0.4, cone(0.055, -0.1, P.wheat, [0, 0.19, 0], { sides: 7 }), cone(0.06, 0.12, P.wheatDark, [0, 0, 0], { sides: 7 }), cyl(0.032, 0.032, 0.02, P.roofRed, [0, 0.095, 0], { sides: 7 })));
  if (level >= 7) root.add(at([0.31, 0, -0.29], 0, store(0.125, 0.74, 0.07, 0.24, 0.045, P.woodLight, 8, best)));
  if (level >= 6) root.add(pane([x + 0.0, top + 0.09, z + 0.265], 0.07, 0.07), at([x, top + 0.02, z + 0.17], 0, cabin(0.14, 0.09, 0.08, 0.18, P.woodLight, P.roofRed, { over: 0.022, rows: 2 })));
  if (level >= 8) {
    flag(root, [x, top + 0.34, z], 0.2, P.heart, ticks);
    root.add(ball(0.03, metal, [0.31, 0.77, 0.1]), ball(0.03, metal, [0.31, 1.1, -0.29]), lantern([x - 0.1, hy + 0.02, f + 0.02]), lantern([x + 0.12, hy + 0.02, f + 0.015]));
  }
  return finish(root, ticks);
}

// ---------- Well ----------
function Well(level, seed) {
  const r = rngFrom(seed), root = group(), ticks = [], R = 0.225, n = 12, stones = [P.stone, P.stoneLight, mix(P.stone, P.stoneDark, 0.4)];
  // paving
  if (level >= 2) for (let k = 0; k < 2; k++) { const m = k ? 16 : 11; for (let i = 0; i < m; i++) { const a = (i + k * 0.5) / m * Math.PI * 2, q = 0.315 + k * 0.095;
    if (level === 2 && k) continue; root.add(at([Math.cos(a) * q, 0, Math.sin(a) * q], -a, box(0.082, 0.018 + r() * 0.01, 0.155, stones[Math.floor(r() * 3)]))); } }
  // ring of blocks with an open middle, so the water really sits inside
  for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) { const a = (i + j * 0.5) / n * Math.PI * 2; root.add(at([Math.cos(a) * R, j * 0.075, Math.sin(a) * R], -a, box(0.08 + r() * 0.012, 0.07, 0.122, stones[Math.floor(r() * 3)]))); }
  root.add(cyl(R - 0.01, R - 0.01, 0.13, '#35525c', [0, 0, 0], { sides: 16 }), cyl(R - 0.02, R - 0.02, 0.03, water, [0, 0.14, 0], { sides: 16 }));
  const rim = level >= 4 ? metal : P.stoneLight;
  root.add(part(new THREE.TorusGeometry(R, 0.024, 5, 20), rim, [0, 0.228, 0], { rot: [Math.PI / 2, 0, 0], scale: [1, 1, 0.8] }));
  // posts, roller, crank
  const px = 0.255, ph = 0.6 + (level >= 3 ? 0.05 : 0), ay = 0.46;
  for (const s of [-1, 1]) root.add(box(0.042, ph, 0.042, P.wood, [s * px, 0, 0]), box(0.07, 0.05, 0.07, P.stoneDark, [s * px, 0, 0]), beam([s * px, ph - 0.12, 0], [s * (px - 0.1), ph, 0], 0.024, P.woodDark));
  const crank = live([0, ay, 0], part(new THREE.CylinderGeometry(0.028, 0.028, 0.44, 8), P.woodDark, [0, 0, 0], { rot: [0, 0, Math.PI / 2] }), part(new THREE.CylinderGeometry(0.036, 0.036, 0.09, 8), P.cream, [0, 0, 0], { rot: [0, 0, Math.PI / 2] }),
    part(new THREE.CylinderGeometry(0.012, 0.012, 0.66, 6), P.iron, [0.02, 0, 0], { rot: [0, 0, Math.PI / 2] }), box(0.018, 0.12, 0.02, P.iron, [0.35, -0.01, 0]), part(new THREE.CylinderGeometry(0.015, 0.015, 0.08, 6), P.roofRed, [0.385, 0.1, 0], { rot: [0, 0, Math.PI / 2] }));
  const bucket = live([0, 0.24, 0.036], cyl(0.055, 0.042, 0.08, P.woodLight, [0, 0, 0], { sides: 9 }), cyl(0.057, 0.055, 0.014, level >= 4 ? P.gold : P.iron, [0, 0.06, 0], { sides: 9 }), cyl(0.046, 0.046, 0.004, '#58bccb', [0, 0.078, 0], { sides: 9 }),
    part(new THREE.TorusGeometry(0.048, 0.005, 4, 8, Math.PI), P.iron, [0, 0.078, 0]), box(0.01, ay - 0.36, 0.01, P.cream, [0, 0.125, 0]));
  root.add(crank, bucket); const phase = r() * 6;
  ticks.push(t => { const s = Math.sin(t * 0.6 + phase); bucket.position.y = 0.235 + s * 0.04; crank.rotation.x = -s * 1.6; });
  // roof
  const roofColor = level >= 2 ? mix(P.roofRed, P.roofRose, r() * 0.6) : P.thatch, rw = 0.33 + Math.min(level, 3) * 0.02, rh = 0.15 + level * 0.015;
  root.add(at([0, ph - 0.03, 0], Math.PI / 2, shingles(rw, rh, 0.64, roofColor, { rows: level >= 2 ? 3 : 2, t: 0.028, ridge: level >= 4 ? metal : undefined })));
  for (const s of [-1, 1]) root.add(at([s * 0.275, ph - 0.03, 0], Math.PI / 2, prism([[-rw / 2 + 0.03, 0], [rw / 2 - 0.03, 0], [0, rh - 0.01]], 0.025, P.woodLight)));
  if (level === 1) root.add(cyl(0.045, 0.036, 0.075, P.wood, [-0.33, 0, 0.27], { sides: 8 }), ...[0, 1, 2].map(i => ball(0.035, stones[i], [0.3 + i * 0.05, 0.015, 0.28 - i * 0.07], { detail: 0 })));
  if (level >= 3) for (const [bx, bz, i] of [[-0.38, 0.36, 0], [0.38, 0.36, 1], [-0.4, -0.36, 2], [0.4, -0.36, 3]]) root.add(bush([bx, 0, bz], 0.065, FLOWERS[(i + Math.floor(r() * 5)) % 5]));
  if (level >= 3) for (let i = 0; i < 6; i++) root.add(flower([-0.29 + i * 0.045 + (i > 2 ? 0.36 : 0), 0.015, 0.4 + (i % 2) * 0.04], FLOWERS[i % 5]));
  if (level >= 4) root.add(heart(0.15, 0.04, metal, [0, ph + rh + 0.1, 0]), ...[-1, 1].flatMap(s => [ball(0.026, metal, [s * 0.32, ph + rh + 0.02, 0]), lantern([s * 0.255, 0.34, 0.045])]));
  return finish(root, ticks);
}

export const models = { House, Sawmill, Mill, Granary, Well };

// Shared with models/isles.js
export { mix, dark, group, at, live, shingles, cabin, pane, door, vent, chimney, bush, flower, sack, lantern, log, heart, beam, flag, finish };
