// Pictures of the small towns in "How to play": each on a piece of land of its own, with everything lit up that one building gains or loses by.
import * as THREE from 'three';
import { TYPES, signed, signedCash, spanOf } from '../rules/game.js';
import { LANDS } from '../rules/land/lands.js';
import { createFigures } from './figures.js';
import { createInfluence } from './influence.js';
import { plant } from './land/plants.js';
import { geoOf } from './land/shape.js';
import { groundOf, tileMap } from './land/surface.js';
import { HOME } from './measures.js';
import { STILL, heapOf, isIdle, lookOf, modelOf, spotOf, stilled } from './models/all.js';
import { buildPile } from './models/piles.js';
import { SUN_FAR } from './sky/light.js';

/** Pictures of example towns. */
export function addTownPicture(world) {
  const { scene, time, nightAmount, lamp, takeIn, fill, restSun, leafy, flora, posed, print } = world;
  /** The ground a town stands on: trodden where it is, wild around it. */
  function lay(view, kingdom) {
    const geo = geoOf(LANDS.slice(0, 1)), [l] = geo, { data, tiles } = tileMap(l), { byLand } = plant(view, leafy, { geo, models: flora });
    for (let i = 0; i < l.w * l.h; i++) {
      const x = l.x + i % l.w, y = l.y + Math.floor(i / l.w), f = kingdom.figureAt(x, y);
      if (!kingdom.isAvailable(x, y)) continue;
      data[i * 4] = 255; data[i * 4 + 3] = !f ? 0 : TYPES[f.type].maxLife || ['Road', 'Canal', 'Pond', 'Pasture'].includes(f.type) ? 128 : 255;
      byLand[0][i].forEach((p, j) => p.grow(!f && p.low && j % 2 === 0 ? 0.8 : 0));
    }
    const ground = groundOf(l, true, tiles, { uTime: time, uNight: nightAmount, uGrid: { value: 0.6 }, uTown: { value: 1 } });
    view.add(ground);
    return () => { ground.material.dispose(); ground.userData.meadow.dispose(); tiles.dispose(); };
  }
  function build(figures, kingdom) {
    for (const f of kingdom.figures) {
      const { x, z } = spotOf(f), still = isIdle(f, kingdom), model = modelOf(f, kingdom), heap = heapOf(f, kingdom);
      figures.add(lookOf(f, kingdom) + (still ? STILL : ''), still ? () => stilled(model()) : model, x, z);
      if (heap) figures.add(heap, () => buildPile(f.type, TYPES[f.type].good, Number(heap.at(-1))), x, z);
    }
    figures.update(0, 0);
  }
  /**
   * town: what withExample() gives; ask while it does. loving: tell about love too, and not only about money. Returns { image: canvas, labels: [{ x, y, text, good, heart, odd }] }, x and y as shares of the picture. odd: in every other column, so that a small screen can keep neighbours apart.
   * It is drawn over the view, so the caller has to draw the kingdom again at once. Everything made for it is let go.
   */
  const townPicture = ({ kingdom, focus, coverage, feels, box: [bx, by, bw, bh] }, width, height, loving) => posed('summer', () => {
    const view = new THREE.Scene(), eye = new THREE.PerspectiveCamera(24, width / height, 3, 200), middle = new THREE.Vector3(bx + (bw - 1) / 2 - HOME, 0, by + (bh - 1) / 2 - HOME), sun = lamp.clone();
    takeIn(sun, 1); sun.target.position.copy(middle); sun.position.copy(restSun).multiplyScalar(SUN_FAR).add(middle);
    view.fog = new THREE.Fog(scene.fog.color, 100, 300); view.environment = scene.environment; view.environmentIntensity = scene.environmentIntensity;
    view.add(sun, sun.target, fill.clone());
    const letGo = lay(view, kingdom), figures = createFigures(view), influence = createInfluence(view, figures);
    build(figures, kingdom);
    influence.show(coverage, { x: focus.x, y: focus.y, span: spanOf(focus), fill: 0.45 }); influence.update(0, 1); // a second later all of it is open
    // As close as the town allows, roofs too.
    const corners = [0, 1].flatMap(high => [0, 1].flatMap(a => [0, 1].map(b => new THREE.Vector3(bx + a * bw - HOME - 0.5, high, by + b * bh - HOME - 0.5))));
    for (let far = 9; far < 60; far += 0.4) {
      eye.position.set(0, 0.8, 0.6).multiplyScalar(far).add(middle); eye.lookAt(middle); eye.updateMatrixWorld();
      if (corners.every(c => { const p = c.clone().project(eye); return Math.abs(p.x) < 0.94 && Math.abs(p.y) < 0.92; })) break;
    }
    const image = print(view, eye, width, height);
    const labels = coverage.targets.flatMap(({ figure: f, money, good }) => {
      const p = new THREE.Vector3(f.x - HOME, 0.55, f.y - HOME).project(eye), at = { x: (p.x + 1) / 2, y: (1 - p.y) / 2, good, odd: f.x % 2 === 1 }, love = feels.get(f);
      return Math.abs(money) >= 0.5 ? [{ ...at, text: signedCash(money) }] : loving && Math.abs(love) >= 0.05 ? [{ ...at, text: signed(love, 1), heart: true }] : [];
    });
    const shared = new Set([...flora.values()].flat().map(o => o.geometry));
    influence.dispose(); letGo(); sun.dispose();
    view.traverse(o => { if (o.isBatchedMesh) { o.dispose(); o.material.dispose(); } else if (o.isInstancedMesh) { if (!shared.has(o.geometry)) o.geometry.dispose(); o.dispose(); } else if (o.isMesh) o.geometry.dispose(); });
    return { image, labels };
  });
  Object.assign(world, { townPicture });
}
