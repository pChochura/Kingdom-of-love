// What grows wild: grass, flowers, bushes, stones and trees, and the houses that show on the map which land is home.
import * as THREE from 'three';
import { matte, rngFrom } from '../kit.js';
import { GEO, bumps, heightAt, natureOf, survey } from './shape.js';
import { HOME, TAU } from '../measures.js';
import { models as buildings } from '../models/buildings.js';
import { models as forest } from '../models/forest.js';
import { scenery } from '../models/nature.js';
import { models as opensea } from '../models/opensea.js';
import { models as springs } from '../models/springs.js';

/** What stands on an island before anybody comes, see STANDS. */
export const NATIVE = { Crater: opensea.Crater, OldWall: opensea.OldWall, HotSpring: springs.HotSpring, AncientTree: forest.AncientTree };
/** Three houses, larger than life: they show from far away which land is home. */
export const homestead = home => [[0, 0, 3], [-0.2, 0.14, 2], [0.17, 0.17, 2.2]].map(([x, z, size]) => ({ pos: new THREE.Vector3(x * home.size, 0, z * home.size), turn: x * 3, size }));
export function homesteadModel() { const house = buildings.House(3, 7); house.traverse(o => { if (o.isMesh) o.material = matte; }); return house; }

// ---------- plants, stones, clouds, birds ----------
/** Baked models as instances: one InstancedMesh per mesh inside each model. */
export function flatten(model) {
  const list = []; model.updateMatrixWorld(true);
  model.traverse(o => { if (o.isMesh) list.push(o); });
  return list;
}
export function scatter(scene, parts, places, material, castShadow) {
  const dummy = new THREE.Matrix4(), meshes = parts.map(part => {
    const m = new THREE.InstancedMesh(part.geometry, part.material === matte ? material : part.material, places.length);
    m.userData.local = part.matrixWorld.clone(); m.castShadow = castShadow; m.receiveShadow = true; scene.add(m);
    return m;
  });
  const drawn = []; // places by their number in the meshes. Those shrunk to nothing are left out: most plants of a large town lie under its buildings
  const put = (p, i) => { drawn[i] = p; p.nr = i; meshes.forEach(m => { m.setMatrixAt(i, dummy.multiplyMatrices(p.matrix, m.userData.local)); m.instanceMatrix.needsUpdate = true; }); };
  const up = new THREE.Vector3(0, 1, 0), turn = new THREE.Quaternion(), size = new THREE.Vector3();
  places.forEach(p => {
    p.matrix = new THREE.Matrix4(); p.nr = -1;
    p.grow = k => {
      p.k = k;
      if (p.size * k > 1e-3) { p.matrix.compose(p.pos, turn.setFromAxisAngle(up, p.turn), size.setScalar(p.size * k)); put(p, p.nr < 0 ? drawn.length : p.nr); }
      else if (p.nr >= 0) { const last = drawn.pop(); if (last !== p) put(last, p.nr); p.nr = -1; } // the last one fills the gap
      for (const m of meshes) m.count = drawn.length;
    };
    p.grow(1);
  });
  meshes.forEach(m => m.computeBoundingSphere()); // at full size: plants only ever shrink from here
  return meshes;
}

/**
 * geo: the land to plant. few: only what can be seen from far away; every plant still stands where it stands on the land itself. seed: where they stand.
 * models: kind and variant -> the parts of its model, kept for land that comes later.
 */
export function plant(scene, material, { geo = GEO, few = false, seed: own = 77, models = new Map() } = {}) {
  const rng = rngFrom(own), kinds = {}, byLand = [], coast = [], others = GEO.filter(l => !l.made);
  const variants = { grass: 3, flowers: 4, bush: 2, rock: 2, wildTree: 3, wildPine: 2 };
  let land, byTile;
  const add = (kind, x, z, size, tile) => {
    if (few && (kind === 'grass' || kind === 'flowers')) { rng(); rng(); return; }
    const place = { pos: new THREE.Vector3(x, heightAt(land, x, z) - 0.01, z), turn: rng() * TAU, size, land, low: kind === 'grass' || kind === 'flowers' };
    ((kinds[kind] ??= Array.from({ length: variants[kind] }, () => []))[Math.floor(rng() * variants[kind])]).push(place);
    (tile !== undefined ? byTile[tile] : coast).push(place);
  };
  const taken = [];
  for (land of geo) {
  byLand.push(byTile = Array.from({ length: land.w * land.h }, () => []));
  const often = kind => land.wild[kind] ?? 1;
  for (let ty = 0; ty < land.h; ty++) for (let tx = 0; tx < land.w; tx++) {
    if (land.shape && !(land.own ?? land.has)(land.x + tx, land.y + ty)) continue;
    const tile = ty * land.w + tx, spot = (r = 0.4) => [land.x + tx - HOME + (rng() - 0.5) * 2 * r, land.y + ty - HOME + (rng() - 0.5) * 2 * r];
    const wood = bumps(tx * 0.8 + 3, ty * 0.8 - 2); // trees gather in groves
    for (let i = 0, n = (2 + Math.floor(rng() * 3)) * Math.min(1, often('grass')); i < n; i++) add('grass', ...spot(0.44), 0.8 + rng() * 0.6, tile);
    if (rng() < 0.3 * often('flowers')) add('flowers', ...spot(), 0.8 + rng() * 0.4, tile);
    if (rng() < 0.1) add('bush', ...spot(0.3), 0.7 + rng() * 0.4, tile);
    if (rng() < 0.07 * often('rock')) add('rock', ...spot(0.3), 0.5 + rng() * 0.4, tile);
    if (rng() < (wood > 0.68 ? 0.4 : 0.03) * often('wildTree')) add(rng() < 0.6 && !land.pines ? 'wildTree' : 'wildPine', ...spot(0.25), 0.6 + rng() * 0.2, tile);
  }
  const wide = land.w + 9 * land.margin, deep = land.h + 9 * land.margin;
  for (let i = 0; i < land.tries; i++) {
    const r = land.made && land.rim[Math.floor(rng() * land.rim.length)], x = r ? r.x + (rng() - 0.5) * 4 : land.cx + (rng() - 0.5) * wide, z = r ? r.z + (rng() - 0.5) * 4 : land.cz + (rng() - 0.5) * deep, { off, south, inland, full } = survey(land, x, z), y = heightAt(land, x, z);
    if (off < 0.35 || inland < -0.5 || r && others.some(l => Math.abs(x - l.cx) < l.hx + 4 && Math.abs(z - l.cz) < l.hz + 4 && survey(l, x, z).inland > -0.2)) continue; // where another shore is there are plants already
    const front = south > 0.45, dry = inland > Math.min(0.75, full * 0.45) && y > -0.1, roll = rng();
    const room = r => !taken.some(([tx, tz, tr]) => Math.hypot(tx - x, tz - z) < r + tr) && taken.push([x, z, r]);
    if (!dry) { if (roll < 0.05 && room(0.25)) add('rock', x, z, 0.6 + rng() * 0.8); continue; }
    if (natureOf(land) !== 'home' && rng() > often(['grass', 'flowers', 'bush', 'rock', 'wildTree'][[0.36, 0.43, 0.5, 0.53, 1].findIndex(k => roll < k)])) continue;
    if (roll < 0.36) add('grass', x, z, 0.8 + rng() * 0.8);
    else if (roll < 0.43) add('flowers', x, z, 0.8 + rng() * 0.5);
    else if (roll < 0.5) { if (off > 0.5 && room(0.25)) add('bush', x, z, 0.8 + rng() * 0.6); }
    else if (roll < 0.53) { if (off > 0.5 && room(0.25)) add('rock', x, z, 0.7 + rng() * 0.7); }
    else if (!front && off > 0.6 && room(0.3)) add(land.pines || bumps(x * 0.6, z * 0.6 + 4) > 0.5 && often('wildPine') ? 'wildPine' : 'wildTree', x, z, 0.8 + rng() * 0.45);
  }
  }
  let seed = 3; const meshes = [];
  for (const [kind, lists] of Object.entries(kinds)) lists.forEach((places, i) => {
    if (!places.length) return;
    const key = kind + i; seed += 7;
    if (!models.has(key)) models.set(key, flatten(scenery[kind](seed)));
    meshes.push(...scatter(scene, models.get(key), places, material, kind !== 'grass' && kind !== 'flowers'));
  });
  return { byLand, coast, meshes };
}
