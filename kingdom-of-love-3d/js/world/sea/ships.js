// The models of the boats and ships that move.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PALETTE as C, bake, box, cone, cyl, group, matte, prism } from '../kit.js';
import { flatten } from '../land/plants.js';

export function sailboat() {
  const hull = prism([[-0.3, 0.26], [-0.2, 0], [0.24, 0], [0.42, 0.28]], 0.24, C.wood);
  return bake(group(hull, box(0.6, 0.03, 0.28, C.woodLight, [0.02, 0.24, 0]), cyl(0.018, 0.022, 0.95, C.woodDark, [0.04, 0.2, 0], { sides: 6 }),
    prism([[0, 0], [-0.4, 0], [0, 0.72]], 0.014, C.cream, [0.02, 0.36, 0]), prism([[0, 0], [0.28, 0], [0, 0.56]], 0.014, C.roofRose, [0.07, 0.36, 0])));
}

/** The ship with colours of its own marked (aPaint: 1 sail and trim, 2 heart, 3 and 4 the arms of a warship, 4 in the colour of the sail). */
export function armed(root) {
  const arms = [];
  for (const side of [-1, 1]) for (let i = 0; i < 4; i++) arms.push(cyl(0.075, 0.075, 0.025, '#ffffff', [side * 0.2, 0.22, -0.3 + i * 0.19], { sides: 8, rot: [0, 0, Math.PI / 2] }), cyl(0.026, 0.026, 0.045, C.iron, [side * 0.21, 0.21, -0.3 + i * 0.19], { sides: 6, rot: [0, 0, Math.PI / 2] }));
  for (const [x, z] of [[-0.1, -0.2], [0.1, -0.24], [-0.11, 0.3], [0.09, 0.34]]) arms.push(cyl(0.009, 0.009, 0.5, C.woodDark, [x, 0.22, z], { sides: 5 }), cone(0.022, 0.08, C.stoneLight, [x, 0.72, z], { sides: 5 }));
  const hull = flatten(root).find(o => o.material === matte), kit = flatten(bake(group(...arms)))[0].geometry, colour = new THREE.Color();
  const same = (c, i, hex) => { colour.set(hex); return Math.abs(c.getX(i) - colour.r) + Math.abs(c.getY(i) - colour.g) + Math.abs(c.getZ(i) - colour.b) < 0.004; };
  const mark = (g, of) => g.setAttribute('aPaint', new THREE.BufferAttribute(Float32Array.from({ length: g.attributes.position.count }, (_, i) => of(g.attributes.color, i)), 1));
  mark(hull.geometry, (c, i) => same(c, i, '#fbf0da') ? 1 : same(c, i, C.heart) ? 2 : 0);
  mark(kit, (c, i) => same(c, i, '#ffffff') ? 4 : 3);
  hull.geometry = mergeGeometries([hull.geometry, kit]);
  return root;
}
