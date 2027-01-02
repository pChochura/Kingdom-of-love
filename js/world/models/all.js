// The model of every figure, and what it looks like where it stands.
import * as THREE from 'three';
import { TYPES } from '../../rules/game.js';
import { middleOf } from '../../rules/kingdom.js';
import { STANDS } from '../../rules/land/lands.js';
import { HOME } from '../measures.js';
import { models as bank } from './bank.js';
import { models as buildings } from './buildings.js';
import { models as crafts } from './crafts.js';
import { models as forest } from './forest.js';
import { models as isles } from './isles.js';
import { models as keepsakes } from './keepsakes.js';
import { buildRoad, models as landmarks } from './landmarks.js';
import { models as megas } from './mega.js';
import { models as nature } from './nature.js';
import { models as opensea } from './opensea.js';
import { models as palace } from './palace.js';
import { models as produce } from './produce.js';
import { models as projects } from './projects.js';
import { buildCanal, buildSprinkler, buildWall, buildWatchtower, models as realm } from './realm.js';
import { models as sky } from './sky.js';
import { models as snowy } from './snowy.js';
import { models as springs } from './springs.js';

export const MODELS = { ...buildings, ...landmarks, ...nature, ...isles, ...realm, ...produce, ...crafts, ...keepsakes, ...projects, ...opensea, ...megas,
  ...snowy,
  ...palace,
  ...springs,
  ...forest,
  ...sky,
  ...bank,
};
// Figures that join their neighbours: which sides they join, and the model for it.
export const JOINED = {
  Road: ['roadMask', (f, mask, seed) => buildRoad(mask, seed, f.level)],
  PavedRoad: ['roadMask', (f, mask, seed) => buildRoad(mask, seed, 2)],
  CartRoad: ['roadMask', (f, mask, seed) => buildRoad(mask, seed, 3)],
  // These look different while they bloom, or while a pig digs under them.
  Clover: ['bloomMask', (f, mask, seed) => MODELS.Clover(f.level, seed, mask)],
  Wildflowers: ['bloomMask', (f, mask, seed) => MODELS.Wildflowers(f.level, seed, mask)],
  Heather: ['bloomMask', (f, mask, seed) => MODELS.Heather(f.level, seed, mask)],
  Walnut: ['truffleMask', (f, mask, seed) => MODELS.Walnut(f.level, seed, mask)],
  Wall: ['wallMask', (f, mask, seed) => buildWall(mask, seed)],
  Canal: ['canalMask', (f, mask, seed) => buildCanal(mask, seed)],
  Sprinkler: ['sprayMask', (f, mask, seed) => buildSprinkler(mask, seed)],
  Watchtower: ['wallMask', (f, mask, seed) => buildWatchtower(f.level, seed, mask)],
  Pond: ['canalMask', (f, mask, seed) => MODELS.Pond(f.level, seed, mask)],
};
const seedOf = f => ((f.x * 7 + f.y * 13) % 4 + 4) % 4 + 1; // four variants of everything, shared between tiles
const maskOf = (f, kingdom) => JOINED[f.type] ? kingdom[JOINED[f.type][0]](f.x, f.y) : 0;
export const lookOf = (f, kingdom) => `${f.type}${f.level}/${maskOf(f, kingdom)}/${seedOf(f)}${TYPES[f.type].size ? `/${f.stage ?? ''}/${f.turned ? 'turned' : ''}` : ''}${f.look ? `/look ${f.look}` : ''}`;
export const spotOf = f => { const { x, y } = middleOf(f); return { x: x - HOME, z: y - HOME }; }; // where a figure stands in the scene
const UP = new THREE.Vector3(0, 1, 0);
/** A model the other way round, with what its userData tells. */
function quarter(model) {
  const g = new THREE.Group(); model.rotation.y = Math.PI / 2; g.add(model);
  g.userData = { ...model.userData, vents: model.userData.vents?.map(v => new THREE.Vector3(v.x, v.y, v.z).applyAxisAngle(UP, Math.PI / 2)) };
  return g;
}
/** The model of a large building stands with its middle at 0, 0 and its `size` along x and z; it is also told the stage it is in. */
const large = f => { const m = MODELS[f.type](f.level, seedOf(f), f.stage); return f.turned ? quarter(m) : m; };
export const modelOf = (f, kingdom) => { const mask = maskOf(f, kingdom); return () => JOINED[f.type] ? JOINED[f.type][1](f, mask, seedOf(f)) : TYPES[f.type].size ? large(f) : MODELS[f.type](f.level, seedOf(f), f.look); };
export const NATIVE = new Set(Object.values(STANDS)); // no building: it belongs to the island, and is on the map too
/** A workplace where nothing gets done: nobody came, or there is nothing to work with. Its wheels and saws stand still. */
export const isIdle = (f, kingdom) => kingdom.deserted(f) || Boolean(TYPES[f.type].good) && !kingdom.unitsOf(f);
export const STILL = '/still';
export function stilled(model) {
  model.userData.tick?.(0, 0); delete model.userData.tick;
  if (model.userData.vents) model.userData.vents = model.userData.vents.filter(v => !v.steam);
  return model;
}
/** What lies ready beside a workplace, more of it where more is made: its look, or '' for nothing. */
export function heapOf(f, kingdom) {
  const n = TYPES[f.type].good ? kingdom.unitsOf(f) : 0;
  return n ? `pile ${f.type} ${n < 2 ? 1 : n < 4 ? 2 : 3}` : '';
}
