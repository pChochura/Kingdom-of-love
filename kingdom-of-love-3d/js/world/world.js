// Everything around the kingdom: island, sea, sky, light, the cycle of the day and the final picture.
// The parts are in land/, sea/ and sky/. Here they are put together, moved with every frame, and what the game may ask of them is listed at the end.
import * as THREE from 'three';
import { LANDS } from '../rules/kingdom.js';
import { LOOK } from './figures.js';
import { HANDHELD } from './kit.js';
import { farIslands } from './land/hills.js';
import { addNewLand } from './land/new-land.js';
import { GEO, geoOf, landAt, survey } from './land/shape.js';
import { addTiles } from './land/tiles.js';
import { HOME, LAST, SEA, clamp, smooth } from './measures.js';
import { addPortrait } from './portrait.js';
import { addResolution } from './resolution.js';
import { chartOf, drawChart } from './sea/chart.js';
import { createBorders } from './sea/borders.js';
import { addFleet } from './sea/fleet.js';
import { SEASON_SEA, seaMaterial } from './sea/water.js';
import { addClouds } from './sky/clouds.js';
import { addDay } from './sky/day.js';
import { WHITE } from './sky/daylight.js';
import { addDome, environmentMap } from './sky/dome.js';
import { AROUND, WIDE, addLight } from './sky/light.js';
import { addParticles } from './sky/particles.js';
import { addSeasons } from './sky/seasons.js';
import { createSky } from './sky/weather.js';
import { addTownPicture } from './town-picture.js';

export function createWorld({ renderer, scene, camera, reducedMotion = false }) {
  const world = { renderer, scene, camera, reducedMotion }; // what the parts of the world share: each adds its own to it, and what changes is always read from here
  GEO.splice(0, GEO.length, ...geoOf(LANDS));
  const small = Math.min(window.innerWidth, window.innerHeight) < 600;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
  camera.near = Math.max(camera.near, 0.5); camera.far = Math.max(camera.far, 260); camera.updateProjectionMatrix();

  const time = { value: 0 }, nightAmount = LOOK.uNight, uSea = SEASON_SEA;
  world.chart = drawChart(GEO);
  scene.fog = new THREE.Fog('#aee0f6', 48, 150);
  scene.environment = environmentMap(renderer);
  Object.assign(world, { small, time, nightAmount, uSea });
  addLight(world);
  addTiles(world);
  const charted = chartOf(world.chart);
  const sea = new THREE.Mesh(new THREE.CircleGeometry(190, 64).rotateX(-Math.PI / 2), seaMaterial({ ...charted, uSea, uTime: time }));
  sea.position.y = SEA; sea.receiveShadow = true; sea.renderOrder = LAST.sea;
  const nearby = new THREE.Group(); // what the map leaves out: it is too small there, in the way, or no island to go to
  const aloft = new THREE.Group(), hills = new THREE.Group(); // of that: what is in the air, which goes first, and the hills in the haze, which sink
  world.haze = farIslands(); world.wild = 0; world.standing = 0; // wild: how far the land has turned into the map, 0 to 1; standing: the same for the town that stays the longest
  world.goneOf = () => 0; // and for each of the LANDS, see setMapped()
  const goneAt = (l, x, y) => world.goneOf(l.made ? landAt(x, y) ?? LANDS[0] : l.land);
  hills.add(world.haze); nearby.add(hills, aloft); scene.add(sea, nearby);
  Object.assign(world, { charted, sea, nearby, aloft, hills, goneAt });
  addDome(world);
  addParticles(world);
  // Weather: rain, gusts, dust, ice and lightning, and what they do to the light. See sky/weather.js.
  const weather = createSky({ scene: aloft, time, night: nightAmount, scale: world.air.material.uniforms.uScale, reducedMotion });
  let drift = 0; // the clouds go faster in the wind
  Object.assign(world, { weather });
  addClouds(world);
  addFleet(world);
  addNewLand(world);
  const { setBorders, showBorders } = createBorders();
  addResolution(world);
  addSeasons(world);
  addDay(world);
  addPortrait(world);
  addTownPicture(world);
  const { lamp, takeIn, fill, now, look, follow, boards, coast, houses, marks, showTile, showLand, setTiles, moveTiles, skyUniforms, sky, air, smoke, setSmoke,
    setVeils, moveVeils, moveClouds, moveBirds, life, sinkPiers, shoreOf, growCoast, setLanding, setTraffic, moveFleet, moveBoat, rise, sunken, syncLands,
    readyLand, raiseLand, setWorks, moveLand, picture, resize, watchSpeed, setSaving, inAir, fillAir, setSeason, turnSeason, momentOf, leaveDay, mist,
    moveMist, setTime, playNight, passNight, setHour, portrait, townPicture } = world;
  /** What the weather is: { id, severity } as the game says. animate: let it come over a second or two. */
  function setWeather(w, animate = false) {
    weather.set(w, animate && !reducedMotion);
    if (!animate || reducedMotion) setTime(world.moment, world.mildness);
  }

  /** x, z: the spot on the ground the player looks at. */
  function update(t, dt, x = 0, z = 0) {
    follow(x, z);
    const calm = reducedMotion ? 0.3 : 1; t *= calm; time.value = t;
    passNight();
    moveMist(dt); turnSeason(dt);
    drift += dt * (reducedMotion ? 0.3 : 1) * weather.hurry();
    const fx = weather.update(t, dt, x, z);
    if (!world.night && !world.yearFrom && (fx.moved || fx.changed && !fx.flash)) setTime(world.moment, world.mildness); // the weather changes the light slowly; lightning only for a moment
    if (fx.flash > 0) { // lightning: the whole sky lights up
      const f = fx.flash; fill.intensity = now.fill + f * 2.4; renderer.toneMappingExposure = now.exposure * (1 + 0.3 * f); scene.environmentIntensity = now.env + 0.6 * f;
      skyUniforms.uHorizon.value.copy(now.horizon).lerp(WHITE, 0.5 * f);
    }
    moveLand(dt); moveTiles(dt);
    sea.position.set(x, SEA + Math.sin(t * 0.9) * 0.018, z); air.material.uniforms.uCentre.value.set(x, z); fillAir(x, z, dt);
    moveClouds(drift, dt); moveBirds(t, dt); moveBoat(t);
    moveFleet(t, dt); life.update(t, dt, { chart: world.chart, on: world.wild === 0, calm: weather.look.rain < 0.1 && weather.look.gust < 0.6 });
    moveVeils(t, dt);
  }

  /**
   * The map shows the islands alone, as they were before anybody came. of(land): how far each is on the way there, 0 to 1. k: how far most of them are, last: how far the one is whose town stays the longest.
   * The caller lets the figures recede() alike.
   */
  function setMapped(of, k, last) {
    world.goneOf = of; world.wild = k; world.standing = last;
    for (const b of boards) {
      const gone = b.l.made ? last : of(b.l.land); b.town.value = 1 - smooth(0, 0.5, gone);
      if (!b.l.made && gone === b.gone) continue;
      b.gone = gone; for (let i = 0; i < b.shown.length; i++) if (b.shown[i] > 0) showTile(b, i);
    }
    for (const p of coast) if (p.hidden && !p.built && !p.wet) growCoast(p);
    sinkPiers();
    const rise = smooth(0.5, 1, of(LANDS[0])); houses.forEach(p => p.grow(rise)); marks.forEach(m => { m.visible = rise > 0; });
    hills.position.y = -7 * smooth(0, 1, k); aloft.visible = k < 0.2; nearby.visible = k < 1;
    // Half way, while everything changes, the shadows go over to more of the land around, or back to the town.
    const next = k < 0.5 ? 1 : last < 0.5 ? AROUND : WIDE;
    if (next !== world.taken) { world.taken = next; takeIn(lamp, world.taken); follow(look.x, look.z); }
    renderer.shadowMap.needsUpdate = true;
  }
  /** rate: how many pictures a second the caller means to draw. */
  function render(rate = 60) {
    watchSpeed(rate);
    sky.position.copy(camera.position);
    // Seen from high up nothing is close by: a farther near plane tells apart surfaces that almost touch. Buildings stay below 3.5, and clouds fade out within 7.
    // Higher up, over the map, the haze and the edge of the sea move away as well.
    const high = Math.max(1, camera.position.y / 26), near = clamp((camera.position.y - 3.5) * 0.6, 0.5, 4 * high);
    if (near !== camera.near) { camera.near = near; camera.far = 260 * high; camera.updateProjectionMatrix(); }
    const [thin, thick] = weather.fogOf().map(f => f + (1 - f) * world.wild); // no weather on the map: every island can be read
    scene.fog.near = 48 * thin * high; scene.fog.far = 150 * thick * high; sea.scale.set(high, 1, high);
    // Figures move slowly, so their shadows need fewer pictures than they do; at night the light itself moves.
    const now = performance.now();
    if (now - world.shadowAt > 1000 / ((HANDHELD || world.saving) && !world.night ? 15 : 60) - 2) { world.shadowAt = now; renderer.shadowMap.needsUpdate = true; }
    picture.render();
  }
  /** Draws one hidden day and night so that every shader is ready before play. */
  function warmUp() {
    const flying = air.visible, smoking = smoke.visible; air.visible = smoke.visible = true; life.warm();
    for (const p of [0.5, 0]) { setTime(p); renderer.shadowMap.needsUpdate = true; sky.position.copy(camera.position); picture.render(); }
    air.visible = flying; smoke.visible = smoking;
  }
  /** The unsettled or settled island around a spot of ground, or null: { name, ... } from LANDS. */
  const islandAt = (x, z) => { const own = landAt(Math.round(x + HOME), Math.round(z + HOME)); if (own) return own === LANDS[0] ? null : own; const i = GEO.findIndex((l, k) => k && survey(l, x, z).inland > -0.3); return i < 0 ? null : LANDS[i]; };
  /** Where a land lies; front: its southern edge. null for an island that came in the night and is not in the scene before the morning, see syncLands(). */
  const centreOf = land => { const l = GEO.find(l => l.land === land); return l ? { x: l.cx, z: l.cz, front: l.cz + l.hz } : null; };
  return { get night() { return now.night; },
    /** What is in the air at the spot the player looks at, each about 0 to 1: the season there, and the weather. */
    get air() { const { rain, gust, ice, rise } = weather.look; return { spring: inAir[0], autumn: inAir[1], snow: inAir[2], rain, gust, ice, rise }; }, get strikes() { return weather.strikes; },
    /** Whether new land is moving. */ get rising() { return rise.moving || sunken.moving; },
    get landReady() { return !world.ready || Boolean(world.ready.work); },
    islandAt, centreOf, syncLands, readyLand, raiseLand, setWorks, setBorders, showBorders, setHour, setTiles, setSmoke, setSeason, setWeather, showLand, setTraffic, shoreOf, setLanding, playNight, update, render, resize, setSaving, setMapped, setVeils, warmUp, portrait, townPicture,
    /** Whether a night goes by. */ get passing() { return Boolean(world.night); },
    /** The light of a moment of the night, see KEYS, while the town rests. The next setHour() ends it. */ setTime(p) { leaveDay(); setTime(p); },
    /** The moment of this hour of the day. */ get moment() { return momentOf(world.hour); },
    /** How thick the mist of the coming morning is, 0 to 1: told during the night. */ setMist(much) { mist.much = much; },
    /** Takes the mist away: the player wants to see the ground. */ liftMist() { mist.lifted = true; } };
}
