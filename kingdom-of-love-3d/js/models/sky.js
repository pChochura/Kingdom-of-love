// The weather station: a hut with a mast, cups and a vane; then a rain gauge and a screen; then a tower with pennants; then a dome. Four levels.
import * as THREE from 'three';
import { PALETTE as P, glow, part, box, cyl, cone, ball } from '../kit.js';
import { mix, group, at, live, cabin, pane, door, bush, flag, finish } from './buildings.js';

const WHITE = '#f6f1e6', GLASS = '#a9d3e8';

/** Three cups on arms that turn in the wind. */
function cups(pos, r = 0.1) {
  const spin = live(pos, cyl(0.012, 0.012, 0.05, P.iron, [0, -0.02, 0], { sides: 6 }));
  for (let i = 0; i < 3; i++) {
    const a = i / 3 * Math.PI * 2;
    spin.add(box(r * 2 * 0.5, 0.012, 0.012, P.iron, [Math.cos(a) * r * 0.5, 0.012, Math.sin(a) * r * 0.5], { rot: [0, -a, 0] }));
    spin.add(part(new THREE.SphereGeometry(0.032, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.6), P.roofRed, [Math.cos(a) * r, 0.002, Math.sin(a) * r], { rot: [Math.PI * 0.5, 0, a] }));
  }
  return spin;
}
/** An arrow on a pole that points into the wind and swings a little. */
function vane(pos) {
  const arrow = live(pos, box(0.2, 0.012, 0.012, P.iron, [0, 0, 0]), part(new THREE.ConeGeometry(0.03, 0.07, 6), P.gold, [0.12, 0.006, 0], { rot: [0, 0, -Math.PI / 2] }), box(0.002, 0.07, 0.07, P.roofTeal, [-0.1, 0, 0]));
  return arrow;
}
/** A white box with slats on four legs, where the air is measured. */
function screen(pos) {
  const g = at(pos, 0);
  for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(box(0.012, 0.1, 0.012, P.woodDark, [x * 0.05, 0, z * 0.05]));
  g.add(box(0.14, 0.09, 0.14, WHITE, [0, 0.1, 0]), box(0.16, 0.014, 0.16, P.stoneLight, [0, 0.19, 0]));
  for (let i = 0; i < 4; i++) g.add(box(0.146, 0.006, 0.146, mix(WHITE, P.stone, 0.4), [0, 0.12 + i * 0.02, 0]));
  return g;
}
function gauge(pos) { return at(pos, 0, cyl(0.03, 0.03, 0.12, GLASS, [0, 0, 0], { sides: 8 }), cyl(0.034, 0.034, 0.012, P.iron, [0, 0, 0], { sides: 8 }), cyl(0.034, 0.034, 0.012, P.iron, [0, 0.12, 0], { sides: 8 })); }

function Station(level, seed) {
  const root = group(), ticks = [], stripe = seed % 2 ? P.roofRed : P.roofTeal;
  root.add(box(0.94, 0.04, 0.9, P.stoneDark, [0, 0, 0]), box(0.9, 0.02, 0.86, P.path, [0, 0.04, 0]));
  // The hut where the books are kept.
  root.add(at([-0.2, 0.06, 0.2], 0, cabin(0.34, 0.2, 0.12, 0.24, P.cream, stripe, { rows: 2 }), door([0, 0, 0.122], 0.08, 0.14, P.woodDark), pane([0.1, 0.09, 0.122], 0.07, 0.08), pane([-0.1, 0.09, 0.122], 0.07, 0.08)));
  if (level < 3) {
    // A mast with cups and a vane.
    const h = level === 1 ? 0.62 : 0.8, top = 0.06 + h;
    root.add(cyl(0.016, 0.026, h, P.iron, [0.18, 0.06, -0.12], { sides: 6 }));
    for (const a of [0, 2.1, 4.2]) root.add(box(0.005, h * 0.6, 0.005, P.iron, [0.18 + Math.cos(a) * 0.13, 0.06, -0.12 + Math.sin(a) * 0.13], { rot: [Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35] })); // guy wires
    const c = cups([0.18, top + 0.02, -0.12]); ticks.push(t => { c.rotation.y = t * 5; }); root.add(c);
    const v = vane([0.18, top - 0.1, -0.12]); ticks.push(t => { v.rotation.y = 0.5 + Math.sin(t * 0.5) * 0.45; }); root.add(v);
  } else {
    // A tower with a room at the top, pennants and the mast above it.
    const h = level === 3 ? 0.66 : 0.58, R = 0.19;
    root.add(cyl(R - 0.04, R, h, P.stoneLight, [0.16, 0.06, -0.12], { sides: 12 }), cyl(R + 0.03, R + 0.03, 0.03, P.stoneDark, [0.16, 0.06 + h, -0.12], { sides: 12 }));
    for (let i = 0; i < 4; i++) root.add(pane([0.16 + Math.cos(i * 1.57 + 0.4) * (R - 0.035), 0.06 + h * 0.55, -0.12 + Math.sin(i * 1.57 + 0.4) * (R - 0.035)], 0.05, 0.08));
    root.add(door([0.16, 0.06, -0.12 + R - 0.012], 0.07, 0.13, P.woodDark));
    if (level === 3) {
      root.add(cyl(R, R - 0.02, 0.1, P.roofSlate, [0.16, 0.09 + h, -0.12], { sides: 12 }), cone(R - 0.02, 0.16, stripe, [0.16, 0.19 + h, -0.12], { sides: 12 }));
      const top = 0.35 + h;
      root.add(cyl(0.012, 0.014, 0.3, P.iron, [0.16, top - 0.02, -0.12], { sides: 6 }));
      const c = cups([0.16, top + 0.3, -0.12], 0.09); ticks.push(t => { c.rotation.y = t * 5; }); root.add(c);
      const v = vane([0.16, top + 0.2, -0.12]); ticks.push(t => { v.rotation.y = 0.5 + Math.sin(t * 0.5) * 0.45; }); root.add(v);
      flag(root, [0.16 - R * 0.7, 0.1 + h, -0.12 + R * 0.7], 0.24, P.heart, ticks); flag(root, [0.16 + R * 0.7, 0.1 + h, -0.12 + R * 0.7], 0.2, P.gold, ticks);
    } else {
      // The dome with its slit, a telescope and a dish that turns.
      const y = 0.09 + h;
      root.add(cyl(R, R, 0.06, P.stone, [0.16, y - 0.03, -0.12], { sides: 12 }), part(new THREE.SphereGeometry(R, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), WHITE, [0.16, y + 0.03, -0.12]), box(0.05, 0.19, 0.012, P.iron, [0.16, y + 0.05, -0.12 + R - 0.004], { rot: [-0.42, 0, 0] }));
      const scope = live([0.16, y + 0.17, -0.12 + R * 0.5], cyl(0.022, 0.03, 0.2, P.iron, [0, 0, 0], { sides: 8, rot: [Math.PI / 2 - 0.5, 0, 0] }));
      ticks.push(t => { scope.rotation.x = Math.sin(t * 0.3) * 0.05; }); root.add(scope);
      const dish = live([0.5 - 0.16, 0.06, 0.1], cyl(0.012, 0.014, 0.3, P.iron, [0, 0, 0], { sides: 6 }));
      const bowl = part(new THREE.SphereGeometry(0.1, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.35), WHITE, [0, 0.33, 0], { rot: [Math.PI * 0.62, 0, 0] });
      const arm = box(0.012, 0.012, 0.1, P.iron, [0, 0.33, 0.04]);
      dish.add(bowl, arm); ticks.push(t => { dish.rotation.y = t * 0.6; }); root.add(dish);
      const c = cups([0.16 + R * 0.55, y + 0.05, -0.12 - R * 0.35], 0.07); ticks.push(t => { c.rotation.y = t * 5; }); root.add(c);
      flag(root, [0.16, y + 0.3, -0.12], 0.2, P.heart, ticks);
    }
  }
  if (level >= 2) root.add(screen([-0.3, 0.06, -0.22]), gauge([-0.12, 0.06, -0.3]));
  if (level >= 3) root.add(box(0.2, 0.012, 0.012, P.iron, [-0.3, 0.3, -0.22]));
  root.add(bush([-0.38, 0.04, 0.0], 0.06), bush([0.38, 0.04, 0.3], 0.07, P.roofRose));
  return finish(root, ticks);
}

export const models = { Station };
