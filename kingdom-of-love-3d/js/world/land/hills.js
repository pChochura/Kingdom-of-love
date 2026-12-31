// Hills in the haze, far away on the horizon.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { dress } from '../figures.js';
import { matte, rngFrom } from '../kit.js';
import { GEO } from './shape.js';
import { SEA, TAU, clamp } from '../measures.js';

/** Hills in the haze. Its userData.places tells where: { x, z, r }, r how far land has to keep away. */
export const tooClose = (l, { x, z, r }) => Math.hypot(x - l.cx, z - l.cz) < Math.max(l.hx, l.hz) + r;
export function farIslands() {
  const rng = rngFrom(12), sand = new THREE.Color('#e8d3a2'), leaf = new THREE.Color('#6da356'), dark = new THREE.Color('#4a8054'), c = new THREE.Color(), list = [], places = [];
  for (let i = 0; i < 11; i++) {
    const a = i / 11 * TAU + rng() * 0.45, w = 4 + rng() * 6, h = 1.8 + rng() * 4.2, twin = 0.4 + rng() * 0.5; let far = 44 + rng() * 38;
    const at = () => ({ x: Math.sin(a) * far, z: Math.cos(a) * far, r: w * 1.3 + 14 });
    while (GEO.some(l => tooClose(l, at()))) far += 4; // well away from every land and its ships
    places.push(at());
    const g = new THREE.IcosahedronGeometry(1, 7), p = g.attributes.position, colors = new Float32Array(p.count * 3);
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), y = p.getY(k), z = p.getZ(k), b = 1 + 0.2 * Math.sin(x * 5 + i) * Math.cos(z * 4 + i * 2) + 0.07 * Math.sin(x * 11 + z * 9);
      const peak = Math.max(0, y) ** 1.6 * b * (0.75 + twin * Math.max(0, Math.sin(x * 2.4 + i)));
      p.setXYZ(k, x * w * b, y < 0 ? y : peak * h, z * w * 0.7 * b);
    }
    for (let k = 0; k < p.count; k += 3) {
      const y = (p.getY(k) + p.getY(k + 1) + p.getY(k + 2)) / 3;
      c.copy(y < 0.22 ? sand : leaf); if (y >= 0.22) c.lerp(dark, clamp(y / h + (rng() - 0.5) * 0.3, 0, 1));
      for (let j = k; j < k + 3; j++) c.toArray(colors, j * 3);
    }
    g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(colors, 3)); g.computeVertexNormals();
    g.rotateY(rng() * TAU).translate(Math.sin(a) * far, SEA, Math.cos(a) * far); list.push(g);
  }
  const m = new THREE.Mesh(mergeGeometries(list), dress(matte.clone(), 'matte'));
  m.userData.places = places;
  return m;
}
