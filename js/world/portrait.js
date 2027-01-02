// Small pictures of land that nobody has settled yet, for choosing a map or an island.
import * as THREE from 'three';
import { STANDS } from '../rules/land/lands.js';
import { LOOK, NOWHERE, noSteam } from './figures.js';
import { SUNK } from './land/land-works.js';
import { NATIVE, flatten, homestead, homesteadModel, plant, scatter } from './land/plants.js';
import { MADE, geoOf, setMade } from './land/shape.js';
import { groundOf, standsOn, tileMap } from './land/surface.js';
import { HOME, LAST, SEA, smooth } from './measures.js';
import { createPicture } from './picture.js';
import { BORDER } from './sea/borders.js';
import { chartOf, drawChart } from './sea/chart.js';
import { seaMaterial } from './sea/water.js';
import { YEAR } from './sky/daylight.js';
import { SUN_FAR } from './sky/light.js';

/** Pictures of other land. */
export function addPortrait(world) {
  const { renderer, scene, time, nightAmount, uSea, lamp, takeIn, fill, restSun, leafy, flora, sea, picture, dressWorld, steam, setTime } = world;
  /** Everything the pictures share with the scene as it is on a clear day of this season, while draw() runs. Then the hour, the weather and the ground of the kingdom come back. */
  function posed(season, draw) {
    const made = MADE, kept = { yearFrom: world.yearFrom, yearTo: world.yearTo, moment: world.moment, mildness: world.mildness }, air = [LOOK.uDry, LOOK.uWet, LOOK.uGust, LOOK.uMist, LOOK.uPulse, SUNK.uSunkOn, BORDER.uBorderOn].map(u => [u, u.value]);
    try {
      setMade(null); // that is ground of the kingdom in play
      world.posing = true; for (const [u] of air) u.value = u === LOOK.uPulse ? 1 : 0;
      world.yearFrom = null; world.yearTo = YEAR[season]; LOOK.uPlaces.value = NOWHERE; LOOK.uSteam.value = noSteam(); dressWorld(1); setTime(0);
      return draw();
    } finally {
      setMade(made); world.posing = false; for (const [u, value] of air) u.value = value;
      LOOK.uSteam.value = steam; LOOK.uPlaces.value = world.places?.texture ?? NOWHERE; ({ yearFrom: world.yearFrom, yearTo: world.yearTo } = kept); dressWorld(smooth(0, 1, world.yearAge)); setTime(kept.moment, kept.mildness);
    }
  }
  /** Draws a scene of its own, seen by eye, and gives it as a canvas. */
  function print(view, eye, width, height) {
    const out = document.createElement('canvas'), pass = createPicture(renderer, view, eye);
    out.width = width; out.height = height;
    Object.assign(pass.glow, picture.glow); pass.resize(width, height);
    renderer.shadowMap.needsUpdate = true; pass.render();
    out.getContext('2d').drawImage(renderer.domElement, 0, 0, width, height);
    pass.dispose();
    return out;
  }
  /**
   * Land as nobody has settled it yet, seen from the air, as a small picture on a canvas of its own. lands: as in lands.js, home first; islands of the open sea too, or one of them alone, see landOf(). season: as for setSeason.
   * It is drawn over the view, so the caller has to draw the kingdom again at once. Everything made for it is let go.
   */
  const portrait = (lands, season, width, height) => posed(season, () => {
    const geo = geoOf(lands), map = drawChart(geo, 2), view = new THREE.Scene(), eye = new THREE.PerspectiveCamera(24, width / height, 5, 400), alone = geo.length === 1;
    const sun = lamp.clone(), blanks = [];
    const mid = (k, half) => (Math.min(...geo.map(l => l[k] - l[half])) + Math.max(...geo.map(l => l[k] + l[half]))) / 2, middle = new THREE.Vector3(mid('cx', 'hx'), 0, mid('cz', 'hz'));
    const around = alone ? 1 : 3; takeIn(sun, around);
    sun.target.position.copy(middle); sun.position.copy(restSun).multiplyScalar(SUN_FAR * around).add(middle);
    view.fog = new THREE.Fog(scene.fog.color, 300, 900); view.environment = scene.environment; view.environmentIntensity = scene.environmentIntensity;
    for (const l of geo) {
      const { tiles } = tileMap(l); blanks.push(tiles);
      view.add(groundOf(l, true, tiles, { uTime: time, uNight: nightAmount, uGrid: { value: 0 }, uTown: { value: 1 } }));
    }
    const water = new THREE.Mesh(sea.geometry, seaMaterial({ ...chartOf(map), uSea, uTime: time })); water.position.set(middle.x, SEA, middle.z); water.receiveShadow = true; water.renderOrder = LAST.sea;
    view.add(sun, sun.target, fill.clone(), water);
    const { byLand } = plant(view, leafy, { geo, few: !alone, models: flora });
    if (!geo[0].shape) scatter(view, flatten(homesteadModel()), homestead(geo[0]), leafy, true);
    geo.forEach((l, i) => {
      for (const tile of standsOn(l)) byLand[i][tile].forEach(p => p.grow(0));
      const wide = l.kind === 'volcano' ? 0.5 : 0;
      (l.stands ?? []).forEach(([x, y], n) => scatter(view, flatten(NATIVE[STANDS[l.kind]](1, n % 4 + 1)), [{ pos: new THREE.Vector3(l.x + x + wide - HOME, 0, l.y + y + wide - HOME), turn: 0, size: 1 }], leafy, true));
    });
    // As close as every shore allows.
    const corners = geo.flatMap(l => [-1, 1].flatMap(a => [-1, 1].map(b => new THREE.Vector3(l.cx + a * (l.hx + 3 * l.margin), 0, l.cz + b * (l.hz + 3 * l.margin)))));
    for (let far = alone ? 16 : 40; far < 260; far += alone ? 1 : 2) {
      const spots = () => { eye.position.set(0, 0.68, 0.73).multiplyScalar(far).add(middle); eye.lookAt(middle); eye.updateMatrixWorld(); return corners.map(c => c.clone().project(eye)); };
      const ys = spots().map(c => c.y); middle.z -= (Math.max(...ys) + Math.min(...ys)) / 2 * far * 0.25; // the near half takes more room than the far one
      if (spots().every(c => Math.abs(c.x) < 0.94 && Math.abs(c.y) < 0.92)) break;
    }
    const out = print(view, eye, width, height);
    const shared = new Set([sea.geometry, ...[...flora.values()].flat().map(o => o.geometry)]);
    view.traverse(o => { if (o.isMesh && !shared.has(o.geometry)) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); else if (o.isMesh) { o.material.dispose(); o.userData.meadow?.dispose(); } });
    sun.dispose(); blanks.forEach(t => t.dispose()); map.texture.dispose();
    return out;
  });
  Object.assign(world, { posed, print, portrait });
}
