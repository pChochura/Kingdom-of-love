// What people carry and carts bring, and the goods that lie ready beside a workplace.
import * as THREE from 'three';
import { PALETTE as P, bake, part, box, cyl, cone, ball, group } from '../kit.js';

export const STEEL = '#b9c3cc', SACK = '#e3c793', CUT = '#efd09a';

/** Eyes, buttons, berries: too small for more than eight triangles, and there are many of them. */
export const bead = (r, color, pos, o) => part(new THREE.OctahedronGeometry(r * 1.15), color, pos, o);
// pos: the middle, for a basket the middle of its bottom.
export const lying = (r, len, color, pos) => part(new THREE.CylinderGeometry(r, r, len, 7), color, pos, { rot: [Math.PI / 2, 0, 0] });
export const aLog = (pos, len = 0.2) => [lying(0.023, len, P.wood, pos), lying(0.018, len + 0.006, CUT, pos)];
export const aSack = ([x, y, z]) => [ball(0.047, SACK, [x, y, z], { scale: [1, 1.15, 0.85] }), cone(0.022, 0.03, SACK, [x - 0.008, y + 0.047, z + 0.016], { sides: 6 })];
const FRUIT = ['#e2563f', '#f2b632', P.leafLight, '#e2563f'];
export const aBasket = ([x, y, z], [a, b, c, d] = FRUIT) => [cyl(0.041, 0.03, 0.036, P.woodLight, [x, y, z], { sides: 8 }), cyl(0.044, 0.044, 0.008, P.wood, [x, y + 0.032, z], { sides: 8 }), ...[[a, 0.016, -0.013], [b, -0.018, -0.005], [c, 0.002, 0.019], [d, -0.012, 0.015]].map(([c, i, k]) => bead(0.017, c, [x + i, y + 0.042, z + k]))];

const aCrate = (...full) => ([x, y, z]) => [box(0.082, 0.056, 0.082, P.woodLight, [x, y, z]), box(0.09, 0.012, 0.09, P.wood, [x, y + 0.046, z]), ...[-1, 1].flatMap(i => [-1, 1].map(k => bead(0.017, full[(i + k + 2) / 2 % full.length], [x + i * 0.018, y + 0.062, z + k * 0.018])))];
const aRoll = color => ([x, y, z]) => [lying(0.03, 0.12, color, [x, y + 0.03, z]), lying(0.012, 0.126, P.cream, [x, y + 0.03, z])];
const aJar = ([x, y, z]) => [cyl(0.032, 0.036, 0.055, P.gold, [x, y, z], { sides: 8 }), cyl(0.034, 0.034, 0.014, P.cream, [x, y + 0.052, z], { sides: 8 })];
const aBarrel = ([x, y, z]) => [cyl(0.034, 0.034, 0.08, P.wood, [x, y, z], { sides: 8 }), cyl(0.04, 0.04, 0.022, P.woodDark, [x, y + 0.029, z], { sides: 8 })];
const aWheel = ([x, y, z]) => [cyl(0.043, 0.043, 0.03, '#f0c04a', [x, y, z], { sides: 9 })];
const aStone = color => ([x, y, z]) => [box(0.078, 0.052, 0.066, color, [x, y, z])];
const aChair = ([x, y, z]) => [box(0.062, 0.01, 0.062, P.woodLight, [x, y + 0.042, z]), box(0.062, 0.062, 0.01, P.wood, [x, y + 0.05, z - 0.027]), ...[-1, 1].flatMap(i => [-1, 1].map(k => box(0.01, 0.042, 0.01, P.woodDark, [x + i * 0.024, y, z + k * 0.024])))];
const fish = ['#8fb3c4', '#b9d3dc', '#7fa3b8', '#b9d3dc'];
/** Good -> [one of them, how high the next one lies on top; 0 when they only stand side by side]. */
const STACKS = {
  Timber: [([x, y, z]) => aLog([x, y + 0.024, z], 0.17), 0.042], Flour: [([x, y, z]) => aSack([x, y + 0.05, z]), 0.07], Honey: [aJar, 0.066], Fish: [p => aBasket(p, fish), 0], Wine: [aBarrel, 0], Stone: [aStone(P.stoneLight), 0.053], Iron: [aStone(P.iron), 0.053],
  Pearls: [p => aBasket(p, ['#fff6ee', '#f7d9e0', '#fff6ee', '#e8e4f0']), 0], Glass: [aCrate('#a8dfe6', '#d6f0ee'), 0.066], Tea: [p => aBasket(p, [P.leafDark, P.leaf, P.leafDark, P.leaf]), 0], Instruments: [aCrate('#b5502c', '#e3b23c'), 0.066],
  Cloth: [aRoll('#c94f5c'), 0.052], Cheese: [aWheel, 0.031], Furniture: [aChair, 0], Truffles: [p => aBasket(p, ['#4a3630', '#6a4a3a', '#4a3630', '#6a4a3a']), 0],
};
/** Where a tile has room at every level of its building: x, z and the height of the ground there. */
const YARDS = {
  Sawmill: [-0.37, 0.33], Mill: [-0.12, 0.38], Farm: [0.11, 0.38], Apiary: [-0.16, 0.38], Carpenter: [-0.15, 0.33], Weaver: [0.28, 0.03], ShepherdHut: [-0.1, 0.25], Fishery: [0.19, 0.25, 0.07], Vineyard: [0.16, 0.35],
  Quarry: [0.21, 0.05], Pearlery: [-0.27, 0.32, 0.07], Glassworks: [-0.15, 0.36], Forge: [-0.14, 0.18], TeaGarden: [-0.1, 0.36], InstrumentMaker: [0.14, 0.35],
};
const SPOTS = [[0.04, 0.025], [-0.055, 0.03], [0.0, -0.06]];
/** The goods ready beside a building of this type. size: 1 to 3, from one piece to a stack. */
export function buildPile(type, good, size) {
  const [one, step] = STACKS[good], [x, z, y = 0] = YARDS[type];
  const at = [...SPOTS.slice(0, size), ...(step ? [[-0.006, 0.026, step], [0.02, -0.02, step]].slice(0, size - 1) : [])];
  const pile = group(...at.flatMap(([i, k, up = 0]) => one([i, up, k]))); pile.position.set(x, y, z); pile.scale.setScalar(1.3);
  return bake(group(pile));
}
