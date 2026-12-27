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

/** Makes a part bigger by a hair, by another amount than the parts before and after it. Parts that end at the same
 *  height would share a surface, and the two colours on it would flicker whenever the view moves. */
function swell(g, nth) {
  g.computeBoundingBox();
  const { min, max } = g.boundingBox, by = 0.0008 * (nth % 6), grown = (a, b) => (b - a > 1e-6 ? 1 + by / (b - a) : 1);
  const x = (min.x + max.x) / 2, y = (min.y + max.y) / 2, z = (min.z + max.z) / 2;
  g.translate(-x, -y, -z).scale(grown(min.x, max.x), grown(min.y, max.y), grown(min.z, max.z)).translate(x, y, z);
}

/** Merge every static mesh under root into one mesh per material. Subtrees with userData.live = true
 *  stay separate Object3Ds so they can be animated (their own contents are baked too). */
export function bake(root) {
  root.updateMatrixWorld(true);
  const inverse = root.matrixWorld.clone().invert(), byMaterial = new Map(), live = [], dead = [];
  let nth = 0;
  const visit = o => {
    if (o !== root && o.userData.live) { live.push(o); return; }
    if (o.isMesh) {
      let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      swell(g, nth++);
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, o.matrixWorld));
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
    m.castShadow = material !== glow; m.receiveShadow = true;
    out.add(m); list.forEach(g => g.dispose());
  }
  for (const [o, m] of liveParents) { m.decompose(o.position, o.quaternion, o.scale); out.add(o); bake(o); }
  dead.forEach(g => g.dispose());
  return out;
}
