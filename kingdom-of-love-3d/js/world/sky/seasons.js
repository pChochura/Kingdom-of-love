// How the year turns, also on islands with a season of their own.
import * as THREE from 'three';
import { LANDS, soilAt } from '../../rules/kingdom.js';
import { TILES } from '../../rules/land/lands.js';
import { FULL, LOOK, NOWHERE, PLACES, placesTexture } from '../figures.js';
import { madeNames } from '../land/shape.js';
import { HOME, clamp, smooth } from '../measures.js';
import { YEAR } from './daylight.js';

/** How the seasons look. */
export function addSeasons(world) {
  const { renderer, reducedMotion, uSea, air, smoke } = world;
  const TINTED = [['light', 3], ['sky', 6], ['zenith', 9], ['horizon', 12]], TURN = 1.8;
  const year = [...YEAR.summer]; world.yearFrom = null; world.yearTo = YEAR.summer; world.yearAge = 0; world.moment = 0; world.mildness = 1; world.places = null; let placesKey = ''; // places: see findPlaces
  const inAir = [0, 0, 0];
  const smokes = () => { smoke.visible = !reducedMotion && (world.steaming || year[2] > 0.02 || Boolean(world.places?.snow)); };
  function dressWorld(k) {
    for (let i = 0; i < year.length; i++) year[i] = world.yearFrom ? THREE.MathUtils.lerp(world.yearFrom[i], world.yearTo[i], k) : world.yearTo[i];
    LOOK.uSpring.value = year[0]; LOOK.uAutumn.value = year[1]; LOOK.uSnow.value = year[2]; uSea.value.fromArray(year, 15);
    paintPlaces(k); smokes();
  }
  /** What is in the air belongs to the place under the view. */
  function fillAir(x, z, dt) {
    const at = world.places ? 4 * (Math.round(clamp(z + HOME + PLACES / 2, 0, PLACES - 1)) * PLACES + Math.round(clamp(x + HOME + PLACES / 2, 0, PLACES - 1))) : -1, much = world.places ? world.places.data[at + 3] / 255 : 0, more = Math.min(FULL, 1 / Math.max(much, 0.001)), own = i => world.places ? world.places.data[at + i] / 255 * more : 0, { uniforms: u } = air.material;
    ['uSpring', 'uAutumn', 'uSnow'].forEach((k, i) => { const want = year[i] * (1 - own(3)) + own(i); inAir[i] += (want - inAir[i]) * (Math.abs(want - inAir[i]) < 0.004 ? 1 : 1 - Math.exp(-4 * dt)); u[k].value = inAir[i]; });
    air.visible = !reducedMotion && Math.max(...inAir) > 0.02;
  }
  /** Finds the places whose season is not that of the calendar, or was not until now, so that they too turn from one look to the next: the grass of a warm island must not see a moment of snow. ownOf(land) tells the id of a season, or null.
   *  Ground that is like the land has all of it. Around it the sea has some too, and created ground beyond the border fades to the season of home within two tiles; what is another land's own stays as it is. */
  function findPlaces(id, ownOf) {
    const list = LANDS.map(land => ({ land, own: ownOf(land), old: world.places?.list.find(p => p.land === land) })).filter(p => p.own || p.old), R = 4;
    world.places?.texture.dispose(); world.places = null; LOOK.uPlaces.value = NOWHERE;
    if (!list.length) return;
    const data = new Uint8Array(PLACES * PLACES * 4), much = new Float32Array(PLACES * PLACES), whose = new Map();
    for (const p of list) {
      p.from = p.old?.looks ?? year.slice(0, 3); p.to = YEAR[p.own ?? id].slice(0, 3); p.looks = p.from; p.spots = [];
      for (const [x, y] of TILES.get(p.land)) if (soilAt(x, y) === p.land) for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
        const soil = soilAt(x + i, y + j), far = Math.hypot(i, j), a = soil === p.land ? 1 : !soil ? 1 - smooth(2.2, 3.8, far) : soil.home ? 1 - smooth(0, 2, far) : 0, k = (y + j + PLACES / 2) * PLACES + x + i + PLACES / 2;
        if (a > much[k]) { much[k] = a; whose.set(k, p); }
      }
    }
    for (const [k, p] of whose) p.spots.push(k);
    world.places = { data, much, list, texture: placesTexture(data), snow: list.some(p => p.from[2] || p.to[2]) }; LOOK.uPlaces.value = world.places.texture;
  }
  /** Paints them. k: how far they are on their way to the new season. */
  function paintPlaces(k) {
    if (!world.places) return;
    const { data, much, list, texture } = world.places;
    for (const p of list) {
      p.looks = p.to.map((v, i) => THREE.MathUtils.lerp(p.from[i], v, k)); const all = [...p.looks, 1];
      for (const at of p.spots) for (let i = 0; i < 4; i++) data[at * 4 + i] = Math.round(all[i] * much[at] * 255);
    }
    texture.needsUpdate = true;
  }
  /** id: spring, summer, autumn or winter. animate: let it change over a second or two. ownOf: the season of a land that has its own, see Kingdom.ownSeason. */
  function setSeason(id, animate = false, ownOf = () => null) {
    const some = LANDS.map(l => [l, ownOf(l)]).filter(([, own]) => own).map(([l, own]) => `${l.name} ${l.x},${l.y} ${own}`).join(), key = some && `${some} ${madeNames()}`; // new ground is painted too
    if (world.yearTo === YEAR[id] && key === placesKey) return; // the calendar alone never makes work here
    if (key || placesKey) findPlaces(id, ownOf);
    placesKey = key;
    world.yearTo = YEAR[id]; world.yearFrom = animate && !reducedMotion ? [...year] : null; world.yearAge = 0;
    if (!world.yearFrom) { dressWorld(1); world.setTime(world.moment, world.mildness); renderer.shadowMap.needsUpdate = true; }
  }
  /** On the way from one season to the next. */
  function turnSeason(dt) {
    if (!world.yearFrom) return;
    world.yearAge = Math.min(1, world.yearAge + dt / TURN); dressWorld(smooth(0, 1, world.yearAge));
    if (world.yearAge === 1) { world.yearFrom = null; if (world.places && !placesKey) { world.places.texture.dispose(); world.places = null; LOOK.uPlaces.value = NOWHERE; } } // all go with the calendar again
    world.setTime(world.moment, world.mildness);
  }
  Object.assign(world, { TINTED, year, inAir, dressWorld, fillAir, setSeason, turnSeason });
}
