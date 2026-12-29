// The bank: a small counting house; then steps and columns; then a second hall with a clock; then a dome with a golden heart. Four levels.
import * as THREE from 'three';
import { PALETTE as P, glow, part, box, cyl, cone, ball, prism } from '../kit.js';
import { mix, group, at, live, cabin, pane, door, bush, flag, heart, finish } from './buildings.js';

const WALL = '#f3ead6', COIN = P.gold;

/** A stack of coins, a little crooked. */
const coins = (pos, n) => at(pos, 0, ...Array.from({ length: n }, (_, i) => cyl(0.03, 0.03, 0.014, i % 2 ? mix(COIN, '#7a4a10', 0.18) : COIN, [(i % 3 - 1) * 0.004, i * 0.015, (i % 2) * 0.004], { sides: 10 })));
const column = (x, z, h) => group(box(0.075, 0.025, 0.075, P.stone, [x, 0.1, z]), cyl(0.024, 0.029, h, P.stoneLight, [x, 0.125, z], { sides: 10 }), box(0.07, 0.022, 0.07, P.stone, [x, 0.125 + h, z]));

function Bank(level, seed) {
  const root = group(), ticks = [], roof = seed % 2 ? P.roofSlate : P.roofTeal, trim = mix(WALL, P.stone, 0.5);
  root.add(box(0.94, 0.04, 0.9, P.stoneDark, [0, 0, 0]), box(0.88, 0.02, 0.84, P.path, [0, 0.04, 0]));
  if (level === 1) {
    root.add(at([0, 0.06, -0.08], 0, cabin(0.56, 0.3, 0.2, 0.46, WALL, roof, { rows: 3 })), door([0, 0.06, 0.152], 0.13, 0.2, P.woodDark));
    for (const s of [-1, 1]) root.add(pane([s * 0.18, 0.23, 0.152], 0.09, 0.12, { shutters: roof }), box(0.03, 0.3, 0.03, P.wood, [s * 0.27, 0.06, 0.145]));
    root.add(cyl(0.06, 0.06, 0.02, COIN, [0, 0.42, 0.17], { sides: 14, rot: [Math.PI / 2, 0, 0] }), coins([0.33, 0.06, 0.3], 4));
  } else {
    // A stone hall behind columns, with steps and a gable.
    const h = 0.36, big = level >= 3, w = 0.62, z = -0.1;
    root.add(box(w + 0.1, 0.04, 0.62, P.stoneLight, [0, 0.06, -0.02]), box(w - 0.1, 0.025, 0.1, P.stoneLight, [0, 0.06, 0.33]));
    root.add(box(w, h + 0.02, 0.4, WALL, [0, 0.1, z]), box(w + 0.02, 0.03, 0.42, trim, [0, 0.12, z]), door([0, 0.1, z + 0.202], 0.14, 0.24, P.woodDark));
    for (const s of [-1, 1]) root.add(pane([s * 0.2, 0.3, z + 0.202], 0.09, 0.16), at([s * w / 2, 0.3, z], s * Math.PI / 2, pane([0, 0, 0], 0.1, 0.15)), at([s * 0.17, 0.3, z - 0.202], Math.PI, pane([0, 0, 0], 0.1, 0.15)));
    for (const x of [-0.28, -0.1, 0.1, 0.28]) root.add(column(x, 0.2, h - 0.03));
    root.add(box(w + 0.08, 0.05, 0.6, trim, [0, 0.1 + h, -0.03]), at([0, 0.15 + h, -0.03], 0, prism([[-w / 2 - 0.05, 0], [w / 2 + 0.05, 0], [0, 0.17]], 0.58, WALL)));
    for (const s of [-1, 1]) root.add(part(new THREE.BoxGeometry(0.42, 0.03, 0.62), roof, [s * 0.18, 0.15 + h + 0.095, -0.03], { rot: [0, 0, -s * Math.atan2(0.17, w / 2 + 0.05)] }));
    root.add(cyl(0.05, 0.05, 0.02, COIN, [0, 0.2 + h, 0.265], { sides: 14, rot: [Math.PI / 2, 0, 0] }), coins([-0.38, 0.06, 0.33], 5), coins([-0.31, 0.06, 0.37], 3));
    if (big) for (const s of [-1, 1]) root.add(box(0.13, 0.26, 0.3, WALL, [s * 0.38, 0.06, -0.14]), box(0.15, 0.025, 0.32, roof, [s * 0.38, 0.32, -0.14]), pane([s * 0.38, 0.2, 0.012], 0.06, 0.11));
    if (level === 3) {
      // A little tower with a clock.
      const y = 0.15 + h + 0.13;
      root.add(box(0.17, 0.2, 0.17, WALL, [0, y, -0.12]), box(0.2, 0.025, 0.2, trim, [0, y + 0.2, -0.12]), cone(0.15, 0.16, roof, [0, y + 0.225, -0.12], { sides: 4, rot: [0, Math.PI / 4, 0] }), cyl(0.055, 0.055, 0.012, P.cream, [0, y + 0.115, -0.034], { sides: 14, rot: [Math.PI / 2, 0, 0] }));
      const hand = live([0, y + 0.115, -0.018], box(0.008, 0.045, 0.006, P.iron, [0, 0, 0])); ticks.push(t => { hand.rotation.z = -t * 0.25; }); root.add(hand);
      flag(root, [0, y + 0.37, -0.12], 0.16, P.heart, ticks);
    }
    if (level === 4) {
      const y = 0.15 + h + 0.11, R = 0.2;
      root.add(cyl(R, R, 0.12, WALL, [0, y, -0.1], { sides: 16 }), cyl(R + 0.02, R + 0.02, 0.022, trim, [0, y + 0.12, -0.1], { sides: 16 }));
      for (let i = 0; i < 8; i++) root.add(part(new THREE.BoxGeometry(0.045, 0.07, 0.012), glow, [Math.sin(i * Math.PI / 4) * R, y + 0.065, -0.1 + Math.cos(i * Math.PI / 4) * R], { rot: [0, i * Math.PI / 4, 0] }));
      root.add(part(new THREE.SphereGeometry(R, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), roof, [0, y + 0.142, -0.1]), cyl(0.012, 0.014, 0.07, COIN, [0, y + 0.33, -0.1], { sides: 6 }));
      const sign = live([0, y + 0.45, -0.1], heart(0.13, 0.035, COIN, [0, 0, 0])); ticks.push(t => { sign.rotation.y = t * 0.6; }); root.add(sign);
      flag(root, [-0.38, 0.34, -0.14], 0.2, P.heart, ticks); flag(root, [0.38, 0.34, -0.14], 0.2, P.gold, ticks);
    }
  }
  root.add(bush([-0.4, 0.04, 0.16], 0.055, P.roofRose), bush([0.4, 0.04, 0.16], 0.055, P.roofRose));
  return finish(root, ticks);
}

export const models = { Bank };
