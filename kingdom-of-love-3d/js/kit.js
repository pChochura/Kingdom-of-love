// Shared modelling kit: every figure in the world is built from these primitives,
// then bake() folds it into one vertex-coloured mesh so a full board stays cheap to draw.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** A phone or tablet: it runs on a battery and has no fan, so it gets a lighter picture, drawn less often. */
export const HANDHELD = matchMedia('(hover: none) and (pointer: coarse)').matches;

export const PALETTE = {
  cream: '#f4e4c4', plaster: '#ecd3a8', stone: '#b9ad9c', stoneDark: '#8d8478', stoneLight: '#d9cfbd',
  wood: '#a06a3c', woodDark: '#6b4326', woodLight: '#c99659', thatch: '#d9a94e',
  roofRed: '#d1495b', roofRose: '#ee7a80', roofTeal: '#2f7f86', roofPlum: '#7a3b69', roofSlate: '#50607a',
  leaf: '#6fae4a', leafDark: '#3f7d3e', leafLight: '#a5cc58', pine: '#2f6b4f', pineLight: '#4c8c63', trunk: '#7a5233',
  wheat: '#edbd4a', wheatDark: '#c98f2c', soil: '#8a5a3a', sand: '#f0d6a0', path: '#dcbf93', gold: '#f2b632', heart: '#ff4b63', iron: '#4a4a55',
};

/** The one matte material all baked geometry shares. Colour lives in vertices. */
export const matte = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 });
/** Lit windows and lanterns. setNight() drives how bright they are. */
export const glow = new THREE.MeshStandardMaterial({ color: '#7c6a58', emissive: '#ffb54d', emissiveIntensity: 0.15, roughness: 0.4 });
export const metal = new THREE.MeshStandardMaterial({ color: PALETTE.gold, metalness: 0.75, roughness: 0.3, emissive: '#6b4300', emissiveIntensity: 0.35 });
export const water = new THREE.MeshStandardMaterial({ color: '#3fa7b5', roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.88 });
export function setNight(n) { glow.emissiveIntensity = 0.15 + n * 2.6; }

/** Small seeded random generator: rng() in [0,1). Same seed, same model. */
export function rngFrom(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** A mesh in a kit colour (string) or a special material. pos = its centre. smooth keeps rounded normals. */
export function part(geometry, color, pos = [0, 0, 0], { rot = [0, 0, 0], scale = [1, 1, 1], smooth = false } = {}) {
  const m = new THREE.Mesh(geometry, typeof color === 'string' ? matte : color);
  if (typeof color === 'string') m.userData.color = color;
  m.userData.smooth = smooth;
  m.position.set(...pos); m.rotation.set(...rot); m.scale.set(...(typeof scale === 'number' ? [scale, scale, scale] : scale));
  return m;
}
/** Box/cylinder/cone sit ON y: pos is the centre of the BASE. */
export const box = (w, h, d, color, [x, y, z] = [0, 0, 0], o) => part(new THREE.BoxGeometry(w, h, d), color, [x, y + h / 2, z], o);
export const cyl = (rTop, rBottom, h, color, [x, y, z] = [0, 0, 0], { sides = 10, ...o } = {}) => part(new THREE.CylinderGeometry(rTop, rBottom, h, sides), color, [x, y + h / 2, z], o);
export const cone = (r, h, color, pos, { sides = 8, ...o } = {}) => cyl(0, r, h, color, pos, { sides, ...o });
/** Centred on pos. Low detail reads faceted; use smooth for round. */
export const ball = (r, color, pos, { detail = 1, ...o } = {}) => part(new THREE.IcosahedronGeometry(r, detail), color, pos, o);
/** Extrude a 2D outline [[x,y],...] by depth along z, centred on z. */
export function prism(outline, depth, color, pos, o) {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(p => new THREE.Vector2(...p))), { depth, bevelEnabled: false });
  g.translate(0, 0, -depth / 2);
  return part(g, color, pos, o);
}
/** Solid gable roof: ridge runs along z, base centre at pos. */
export const gable = (w, h, d, color, pos, o) => prism([[-w / 2, 0], [w / 2, 0], [0, h]], d, color, pos, o);
export function heartShape(s = 1) {
  const h = new THREE.Shape();
  h.moveTo(0, -0.5 * s); h.bezierCurveTo(-0.75 * s, 0, -0.55 * s, 0.55 * s, -0.25 * s, 0.5 * s); h.bezierCurveTo(-0.08 * s, 0.48 * s, 0, 0.35 * s, 0, 0.25 * s);
  h.bezierCurveTo(0, 0.35 * s, 0.08 * s, 0.48 * s, 0.25 * s, 0.5 * s); h.bezierCurveTo(0.55 * s, 0.55 * s, 0.75 * s, 0, 0, -0.5 * s);
  return h;
}
export function group(...children) { const g = new THREE.Group(); g.add(...children); return g; }

// Two colours that lie in the same plane flicker whenever the view moves. So bake() looks at every part's flat faces
// and makes the part bigger or smaller by a hair until none of them is closer than GAP to a face of an earlier part.
const GAP = 0.0012, SWELLS = [0, 1, 2, 3, 4, 5, 6, -1, -2, -3, -4, -5, -6].map(k => k * GAP); // smaller only if need be: that can open cracks

/** Makes a part bigger by the same length along each of its sides. */
function swell(g, by) {
  g.computeBoundingBox();
  const { min, max } = g.boundingBox, grown = (a, b) => (b - a > 1e-6 ? Math.max(0.5, 1 + by / (b - a)) : 1);
  const x = (min.x + max.x) / 2, y = (min.y + max.y) / 2, z = (min.z + max.z) / 2;
  g.translate(-x, -y, -z).scale(grown(min.x, max.x), grown(min.y, max.y), grown(min.z, max.z)).translate(x, y, z);
}

/** The faces of a part worth looking at: direction n, distance d, how far they move for each unit of swell, and their box. */
function facesOf(g, matrix) {
  g.computeBoundingBox();
  const p = g.attributes.position, { min, max } = g.boundingBox, centre = min.clone().add(max).multiplyScalar(0.5), size = max.clone().sub(min), found = new Map();
  const v = [0, 1, 2].map(() => new THREE.Vector3()), mid = new THREE.Vector3(), n = new THREE.Vector3(), side = new THREE.Vector3(), turn = new THREE.Matrix3().setFromMatrix4(matrix);
  for (let i = 0; i < p.count; i += 3) {
    mid.set(0, 0, 0);
    v.forEach((q, j) => { q.fromBufferAttribute(p, i + j); mid.add(q); q.applyMatrix4(matrix); });
    n.subVectors(v[1], v[0]).cross(side.subVectors(v[2], v[0]));
    const area = n.length() / 2; if (area < 1e-7) continue;
    n.divideScalar(area * 2); if (n.y < -0.5) continue; // nobody looks from below
    mid.divideScalar(3).sub(centre); mid.set(size.x > 1e-6 ? mid.x / size.x : 0, size.y > 1e-6 ? mid.y / size.y : 0, size.z > 1e-6 ? mid.z / size.z : 0).applyMatrix3(turn);
    const d = n.dot(v[0]), key = `${Math.round(n.x * 100)},${Math.round(n.y * 100)},${Math.round(n.z * 100)},${Math.round(d * 5000)}`;
    let f = found.get(key); if (!f) found.set(key, f = { n: n.clone(), d, moves: n.dot(mid), area: 0, box: new THREE.Box3() });
    f.area += area; v.forEach(q => f.box.expandByPoint(q));
  }
  return [...found.values()].filter(f => f.area > 1e-4);
}

/** Do two boxes share more than an edge? */
function share(a, b) {
  let wide = 0;
  for (const k of ['x', 'y', 'z']) { const o = Math.min(a.max[k], b.max[k]) - Math.max(a.min[k], b.min[k]); if (o < -2 * GAP) return false; if (o > 0.003) wide++; }
  return wide > 1;
}

/** The smallest swell that keeps a part's faces clear of those already there. A face meant to lie in front stays in front. */
function clearance(faces, colour, placed) {
  const box = new THREE.Box3(); for (const f of faces) box.union(f.box);
  const near = [], spot = new THREE.Vector3();
  for (const p of placed) if (p.colour !== colour && p.box.intersectsBox(box)) for (const b of p.faces) for (const a of faces) {
    if (Math.abs(a.d - b.d) > 0.05 || a.n.dot(b.n) < 0.9995 || !share(a.box, b.box)) continue;
    // Measured in the middle of what they share, as they may be turned a little.
    for (const k of ['x', 'y', 'z']) spot[k] = (Math.max(a.box.min[k], b.box.min[k]) + Math.min(a.box.max[k], b.box.max[k])) / 2;
    const tilt = b.n.dot(spot) - a.n.dot(spot), apart = a.d - b.d + tilt; // before any swell
    if (Math.abs(apart) < 0.02) near.push({ from: a.d - b.at + tilt, moves: a.moves, front: Math.abs(apart) < 1e-5 ? 0 : Math.sign(apart), area: Math.min(a.area, b.area) });
  }
  let best = 0, least = Infinity;
  for (const by of near.length ? SWELLS : [0]) {
    let bad = 0;
    for (const c of near) { const gap = c.from + c.moves * by; if ((c.front ? gap * c.front : Math.abs(gap)) < GAP * 0.49) bad += c.area; }
    if (bad < least - 1e-9) { least = bad; best = by; }
    if (!bad) break;
  }
  for (const f of faces) f.at = f.d + f.moves * best;
  placed.push({ colour, faces, box: box.expandByScalar(2 * GAP) });
  return best;
}

/** Merge every static mesh under root into one mesh per material. Subtrees with userData.live = true
 *  stay separate Object3Ds so they can be animated (their own contents are baked too). */
export function bake(root) {
  root.updateMatrixWorld(true);
  const inverse = root.matrixWorld.clone().invert(), byMaterial = new Map(), live = [], dead = [], vents = [];
  const placed = [];
  const visit = o => {
    if (o !== root && o.userData.live) { live.push(o); return; }
    if (o.userData.vent) vents.push(Object.assign(new THREE.Vector3().setFromMatrixPosition(o.matrixWorld).applyMatrix4(inverse), { steam: o.userData.vent === 'steam' }));
    if (o.isMesh) {
      let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      const matrix = new THREE.Matrix4().multiplyMatrices(inverse, o.matrixWorld);
      swell(g, clearance(facesOf(g, matrix), o.material === matte ? o.userData.color : o.material, placed));
      g.applyMatrix4(matrix);
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
      if (!o.userData.smooth) g.computeVertexNormals();
      if (o.material === matte) {
        const c = new THREE.Color(o.userData.color), n = g.attributes.position.count, a = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) c.toArray(a, i * 3);
        g.setAttribute('color', new THREE.BufferAttribute(a, 3));
      }
      if (!byMaterial.has(o.material)) byMaterial.set(o.material, []);
      byMaterial.get(o.material).push(g); dead.push(o.geometry);
    }
    o.children.forEach(visit);
  };
  visit(root);
  const liveParents = live.map(o => { const m = new THREE.Matrix4().multiplyMatrices(inverse, o.parent.matrixWorld).multiply(o.matrix); return [o, m]; });
  const out = root.isMesh ? new THREE.Group() : root;
  out.clear();
  for (const [material, list] of byMaterial) {
    const m = new THREE.Mesh(mergeGeometries(list), material);
    m.castShadow = material !== glow && !material.userData.clear; m.receiveShadow = true;
    out.add(m); list.forEach(g => g.dispose());
  }
  for (const [o, m] of liveParents) { m.decompose(o.position, o.quaternion, o.scale); out.add(o); bake(o); }
  dead.forEach(g => g.dispose());
  if (vents.length) out.userData.vents = vents; // where smoke or steam comes out
  return out;
}
