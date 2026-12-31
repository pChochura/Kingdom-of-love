// Joins the rules (game.js), the 3D world and the interface.
import './saves/map.js'; // first of all
import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Game, RANKS, TYPES, SIZE, LANDS, landAt, labelOf } from './rules/game.js';
import { HANDHELD } from './world/kit.js';
import { createWorld } from './world/world.js';
import { createUI } from './ui/ui.js';
import { completeStyles } from './ui/styles.js';
import { createFigures } from './world/figures.js';
import { createInfluence } from './world/influence.js';
import { createPeople } from './world/people.js';
import { createGround } from './world/ground.js';
import { createPlans } from './world/plans.js';
import { createPops } from './ui/map/pops.js';
import { byWeight, createBattles } from './world/battle/battles.js';
import { createPace } from './world/pace.js';
import { iconOf } from './ui/board/watch.js';
import { residentsOf } from './rules/residents.js';
import { feelingsOf, lineOf } from './rules/feelings.js';
import { createTools } from './ui/map/tools.js';
import { createSound } from './sound/sound.js';
import { createAmbience, earshot } from './sound/ambience.js';
import { language, setLanguage, tr, tx } from './language/lang.js';
import * as shelf from './saves/shelf.js';
import { ALWAYS, STANDS, apart as aside, landOf, landsFor, sameStart, startNow } from './rules/land/lands.js';
import { middleOf } from './rules/kingdom.js';
import { morningMist } from './rules/weather.js';
import { portraitOf, townOf, purseOf } from './rules/old.js';
import { linkFor, readLink, holdsKingdom, visitLinkFor, readVisit, holdsVisit, visitAddress } from './saves/transfer.js';
import { visited } from './saves/visit.js';
import { town as daily, album, openAlbum, holdsTown, keepTown, keptTown, dropTown, stamp, claimed, today, townAddress } from './saves/town.js';
import { openTown } from './rules/daily/rescue.js';
import { fairAddress, fairIdIn } from './online/remote.js';
import { startOnline, playedOn, settled } from './online/online.js';
import { drawCard, factsOf, photoOf } from './ui/pages/share.js';
import { ours, steady } from './trouble.js';
import { models as buildings } from './world/models/buildings.js';
import { models as landmarks, buildRoad } from './world/models/landmarks.js';
import { models as nature } from './world/models/nature.js';
import { models as isles } from './world/models/isles.js';
import { models as produce } from './world/models/produce.js';
import { models as crafts } from './world/models/crafts.js';
import { buildPile } from './world/models/piles.js';
import { models as keepsakes } from './world/models/keepsakes.js';
import { models as projects } from './world/models/projects.js';
import { models as megas } from './world/models/mega.js';
import { models as sky } from './world/models/sky.js';
import { models as bank } from './world/models/bank.js';
import { models as opensea } from './world/models/opensea.js';
import { models as snowy } from './world/models/snowy.js';
import { sightsOf } from './world/models/storm.js';
import { models as palace, queenModel, wayOf } from './world/models/palace.js';
import { queenAt } from './rules/mega.js';
import { models as springs } from './world/models/springs.js';
import { models as forest } from './world/models/forest.js';
import { models as realm, buildWall, buildCanal, buildSprinkler, buildWatchtower } from './world/models/realm.js';

const MODELS = { ...buildings, ...landmarks, ...nature, ...isles, ...realm, ...produce, ...crafts, ...keepsakes, ...projects, ...opensea, ...megas,
  ...snowy,
  ...palace,
  ...springs,
  ...forest,
  ...sky,
  ...bank,
};
// Figures that join their neighbours: which sides they join, and the model for it.
const JOINED = {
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
const HALF = (SIZE - 1) / 2;
/** How far the camera may wander: over every land. */
const reachOf = () => ({ x: [Math.min(...LANDS.map(l => l.x)) - HALF, Math.max(...LANDS.map(l => l.x + l.w - 1)) - HALF], z: [Math.min(...LANDS.map(l => l.y)) - HALF, Math.max(...LANDS.map(l => l.y + l.h - 1)) - HALF] });
let REACH = reachOf();
const clampTo = (v, [lo, hi]) => Math.min(hi, Math.max(lo, v));
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = ms => new Promise(r => setTimeout(r, ms));

// ---- Browser storage: a convenience, the game works without it
const store = {
  get(key) { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } },
  set(key, value) { try { value === null ? localStorage.removeItem(key) : localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; /* private window */ } },
};
const SOUND = 'kingdom-of-love-sound', AMBIENCE = 'kingdom-of-love-ambience', SAVER = 'kingdom-of-love-saver', POPS = 'kingdom-of-love-pops', WAVED = 'kingdom-of-love-waved', // which signs to show, and those waved away
  BATTLES = 'kingdom-of-love-battles', // whether they are shown or only told
  GUIDED = 'kingdom-of-love-guided', // whether the first days need no showing any more
  RESUME = 'kingdom-of-love-resume';
function loadGame() {
  if (daily) try { return openTown(daily, keptTown(daily.id)); } catch { return openTown(daily); }
  if (visited) try { const g = visited.save && new Game(visited.save); if (g) g.guide = null; return g; } catch { return null; } // the matchmaker has nothing to teach here
  const saved = shelf.read();
  if (!saved) return null;
  try { return new Game(saved); } catch { shelf.setAside(); return null; } // a new kingdom would write over it
}

// ---- Sound
const sound = createSound(store.get(SOUND) ?? true, store.get(AMBIENCE) ?? true), play = (name, wait) => sound.play(name, wait);
// What news sounds like; one sound is enough for all of it.
const CHEERS = new Set(['granted', 'deed', 'settled', 'cruise', 'defended', 'peace', 'allied', 'joined', 'conquered', 'keepsake', 'journey']), GROANS = new Set(['storm', 'expired', 'threat', 'raided', 'invaded', 'warDeclared']);
const newsSound = events => ['rank', 'bad', 'good'].find(s => events.some(e => s === 'rank' ? e.kind === 'rank' : (s === 'bad' ? GROANS : CHEERS).has(e.kind)));

// ---- Scene
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: HANDHELD ? 'default' : 'high-performance' });
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 0.5, 260);
const world = createWorld({ renderer, scene, camera, reducedMotion });
const crowd = new THREE.Group(); scene.add(crowd); // the people and the plans: on the way to the map they sink into the ground
const figures3D = createFigures(scene), across = createFigures(scene, { still: true }); // across: the old kingdom
const influence = createInfluence(scene, figures3D);
const people = createPeople(crowd, { reducedMotion });
const ground = createGround(scene, { reducedMotion });
const plans = createPlans(crowd);
const controls = new MapControls(camera, canvas);
Object.assign(controls, { enableDamping: !reducedMotion, dampingFactor: 0.08, minDistance: 7, maxDistance: 36, maxPolarAngle: THREE.MathUtils.degToRad(70), autoRotateSpeed: 0.35 });
controls.listenToKeyEvents(window);
const CLOSE = controls.maxDistance, STEEP = [controls.maxPolarAngle, THREE.MathUtils.degToRad(48)]; // how far away the town can be seen, and how flat the view may be there and on the map

function resetCamera() {
  const far = (innerWidth < innerHeight ? 25 : 18) * clampTo(LANDS[0].size / SIZE, [0.8, 1.3]); // a small home from closer by
  controls.target.set(0, 0, 0.5);
  camera.position.set(0, 0.67, 0.74).multiplyScalar(far).add(controls.target);
}
/** Asks the places of the panels, not elementFromPoint: some panels let the finger through to pan the map. */
const panels = () => [...document.querySelectorAll('#ui :is(.board, .wish, .note, .watch-card, button:not(.map-name))')].map(e => e.getBoundingClientRect());
const covered = (x, y, all = panels()) => all.some(r => x > r.left && x < r.right && y > r.top && y < r.bottom);
/** The point nearest to the middle of the screen with nothing of the interface around it. */
function clearPoint() {
  const w = innerWidth, h = innerHeight, near = 34, points = [], all = panels(); // measured once: it is dear
  for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) points.push([w / 2 + i * w / 12, h / 2 + j * h / 12]);
  return points.sort((a, b) => Math.hypot(a[0] - w / 2, a[1] - h / 2) - Math.hypot(b[0] - w / 2, b[1] - h / 2))
    .find(([x, y]) => [[0, 0], [near, 0], [-near, 0], [0, near], [0, -near]].every(([dx, dy]) => !covered(x + dx, y + dy, all))) ?? [w / 2, h / 2];
}
/** Glides the camera to a spot, keeping its distance and angle. The spot ends up where no panel hides it. */
let flight = null;
function flyTo(x, z) {
  const from = controls.target.clone(), to = new THREE.Vector3(x, 0, z), clear = groundAt(...clearPoint())?.clone(), now = distance();
  if (now > CLOSE) { // from the map down to the town
    const far = innerWidth < innerHeight ? 28 : 22;
    if (clear) to.addScaledVector(from.sub(clear), far / now).setY(0);
    return glide(to.x, to.z, () => far);
  }
  if (clear) to.add(from).sub(clear).setY(from.y);
  if (reducedMotion) { camera.position.add(to).sub(from); controls.target.copy(to); return; }
  flight = { from, to, age: 0, time: Math.min(1.8, 0.5 + from.distanceTo(to) * 0.05) };
}
function moveFlight(dt) {
  flight.age = Math.min(flight.time, flight.age + dt);
  const k = flight.age / flight.time;
  drift.lerpVectors(flight.from, flight.to, k * k * (3 - 2 * k)).sub(controls.target);
  controls.target.add(drift); camera.position.add(drift);
  if (flight.far) setDistance(THREE.MathUtils.lerp(flight.near, flight.far(), k * k * (3 - 2 * k)));
  if (k === 1) flight = null;
}

// ---- The map: from far enough away only the islands are drawn, with their names. The town in the middle of the screen stays the longest, so that it can be seen whole from above.
let mapped = false;
const FADE = [CLOSE * 1.25, CLOSE * 1.6]; // between which distances the other towns go
const gone = new Map(); // land -> how far its town is gone and it is wild again, 0 to 1
const goneOf = land => gone.get(land) ?? 0;
let centre = LANDS[0], hold = CLOSE * 2, others = 0, fading = false; // centre: the land whose town stays, until the view is `hold` away; others: how far the rest is gone
let farBefore = 0, outward = false; // the distance of the last picture, and whether the view moves away
let before = null; // where the player looked before the button of the map was pressed: { x, z, far }
const distance = () => camera.position.distanceTo(controls.target);
const setDistance = far => camera.position.sub(controls.target).setLength(far).add(controls.target);
const middleOfAll = () => ({ x: (REACH.x[0] + REACH.x[1]) / 2, z: (REACH.z[0] + REACH.z[1]) / 2 });
/** From how far away these lands fit on the screen around a spot, seen the way the player looks now. */
const eyeX = new THREE.Vector3(), eyeY = new THREE.Vector3(), eyeZ = new THREE.Vector3(), corner = new THREE.Vector3();
function viewOver(lands, { x, z }) {
  const up = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 0.8, side = up * camera.aspect * 1.1; // the bars at the top and the bottom take more room than the sides
  camera.matrixWorld.extractBasis(eyeX, eyeY, eyeZ);
  let far = CLOSE;
  for (const l of lands) for (const cx of [l.x - 3, l.x + l.w + 2]) for (const cz of [l.y - 3, l.y + l.h + 2]) {
    corner.set(cx - HALF - x, 0, cz - HALF - z);
    far = Math.max(far, corner.dot(eyeZ) + Math.max(Math.abs(corner.dot(eyeX)) / side, Math.abs(corner.dot(eyeY)) / up));
  }
  return far;
}
const wholeView = () => viewOver(LANDS, middleOfAll());
/** How far a spot of the scene is from the tiles of a land. */
const offLand = (l, { x, z }) => Math.hypot(Math.max(l.x - HALF - x, 0, x - (l.x + l.w - 1 - HALF)), Math.max(l.y - HALF - z, 0, z - (l.y + l.h - 1 - HALF)));
const closestLand = p => LANDS.reduce((a, b) => offLand(b, p) < offLand(a, p) ? b : a);
/** Which town stays: the one in the middle of the screen. On the way out it is settled once it begins to go, or it would trade places with the next one as the view moves to the middle of all land. */
function findCentre(far, whole) {
  const spot = flight?.to ?? controls.target, leaving = flight?.far ? flight.far() > far : outward && far > hold;
  if (!LANDS.includes(centre)) centre = LANDS[0];
  if (!leaving) { const l = closestLand(spot); if (offLand(l, spot) < 4) centre = l; }
  const middle = { x: centre.x + (centre.w - 1) / 2 - HALF, z: centre.y + (centre.h - 1) / 2 - HALF };
  hold = Math.max(FADE[1], Math.min(Math.max(CLOSE * 2.1, viewOver([centre], middle) * 1.3), whole * 0.72)); // well after all of it is on the screen, but the last quarter belongs to the map
}
/** Before every picture. Zooming out draws the view to the middle of all land, so that in the end everything is in it. */
function moveMap(dt) {
  const far = distance(), whole = wholeView(), most = controls.maxDistance = Math.max(whole, flight ? far : 0), mid = middleOfAll();
  if (Math.abs(far - farBefore) > 0.01) outward = far > farBefore;
  farBefore = far; findCentre(far, whole);
  const out = clampTo((far - hold) / Math.max(1, most - hold), [0, 1]);
  const reach = k => REACH[k].map(v => v + (mid[k] - v) * out), { target } = controls;
  drift.set(clampTo(target.x, reach('x')), 0, clampTo(target.z, reach('z'))).sub(target);
  target.add(drift); camera.position.add(drift);
  controls.maxPolarAngle = THREE.MathUtils.lerp(...STEEP, THREE.MathUtils.smoothstep(far, CLOSE, CLOSE * 1.6));
  controls.zoomSpeed = far > hold ? 2.5 : 1; controls.zoomToCursor = mapped && (!outward || far > hold); // towards the island under the pointer, but away from the one in the middle
  if (mapped ? far < CLOSE * 1.25 : far > CLOSE * 1.4) {
    mapped = !mapped;
    if (mapped) { if (tools.selected) tools.stop(); ui.setLabels([]); } else { before = null; ui.setNames([]); }
    ui.setMap(mapped);
  }
  // The towns go as the view moves away and come back as it returns, so the player can stop anywhere on the way. Never faster than in 0.9 seconds.
  const step = reducedMotion ? 1 : dt / 0.9, still = k => reducedMotion ? Math.round(k) : k, toward = (is, want) => is + clampTo(want - is, [-step, step]);
  const wild = still(THREE.MathUtils.smoothstep(far, ...FADE)), last = still(clampTo((far - hold) / (hold * 0.25), [0, 1]));
  let changed = others !== wild;
  others = toward(others, wild); fading = others !== wild;
  for (const l of LANDS) { const is = goneOf(l), want = l === centre ? Math.min(last, wild) : wild, k = toward(is, want); if (k !== want) fading = true; if (k !== is) { gone.set(l, k); changed = true; } }
  for (const l of gone.keys()) if (!LANDS.includes(l)) gone.delete(l);
  if (changed) showMapped();
  if (mapped) ui.setNames(names());
}
/** Draws every town as far as it is gone, see gone. of(land): something else instead, for a moment. */
function showMapped(of = goneOf) {
  const at = (x, y) => of(landAt(x, y) ?? closestLand({ x: x - HALF, z: y - HALF })), k = of(centre);
  figures3D.recede(at); across.recede(at); world.setMapped(of, of === goneOf ? others : 0, k);
  crowd.visible = k < 0.5; crowd.position.y = -4 * k;
}
const isMine = l => l === LANDS[0] || game.isSettled(l) || Boolean(l.rival) && game.lands.includes(l.name);
/** The names on the map: home, then the player's islands, the newest first, then all others. Where two would overlap the earlier one stays. */
function names() {
  const [home, ...rest] = LANDS, own = rest.filter(isMine).reverse();
  return [home, ...own, ...rest.filter(l => !own.includes(l))].filter(l => (l !== centre || goneOf(l) > 0.5) && world.centreOf(l)).map(l => {
    const { x, front } = world.centreOf(l), p = toScreen(x, 0, front); // along the shore, so that the land can be seen
    return { land: l, text: l === home && visited ? 'First island' : l.name, kind: l === home ? 'home' : isMine(l) ? 'mine' : 'other', x: p.x, y: p.y, visible: p.visible };
  }).filter(n => n.visible);
}
/** The island that a tap on the map means: the one with that name, or the nearest one. */
function landFor(x, y) {
  const named = ui.nameAt(x, y);
  if (named) return named;
  const p = groundAt(x, y), best = p && closestLand(p);
  return best && offLand(best, p) < distance() * 0.04 ? best : null;
}
/** Opens the map, or goes back to where the player was. */
function toggleMap() {
  if (busy) return;
  play('select');
  if (mapped) { if (!before) return flyTo(0, 0); const { x, z, far } = before; return glide(x, z, () => far); }
  const { x, z } = middleOfAll();
  before = { x: controls.target.x, z: controls.target.z, far: Math.min(distance(), CLOSE) };
  glide(x, z, wholeView);
}
/** Glides to a spot and to a distance. */
function glide(x, z, far) {
  const from = controls.target.clone(), to = new THREE.Vector3(x, 0, z);
  flight = { from, to, age: 0, time: reducedMotion ? 0.001 : 1.1, near: distance(), far };
}
function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  world.resize(innerWidth, innerHeight);
}

// ---- Figures: one model per figure, rebuilt only when its look changes
const loaded = loadGame();
let game = loaded ?? new Game(null, undefined, 'normal', { id: 'classic', ...startNow(), old: undefined }); // the map of a save that cannot be read stays, but no old kingdom without its town
const shown = new Map(); // figure -> { body, look, still, level, x, y, pile, heap }; pile: the body of its goods, heap: their look
const leaving = new Set(), growing = new Map(); // body -> seconds
const seedOf = f => ((f.x * 7 + f.y * 13) % 4 + 4) % 4 + 1; // four variants of everything, shared between tiles
const maskOf = (f, kingdom) => JOINED[f.type] ? kingdom[JOINED[f.type][0]](f.x, f.y) : 0;
const lookOf = (f, kingdom = game) => `${f.type}${f.level}/${maskOf(f, kingdom)}/${seedOf(f)}${TYPES[f.type].size ? `/${f.stage ?? ''}/${f.turned ? 'turned' : ''}` : ''}${f.look ? `/look ${f.look}` : ''}`;
const spotOf = f => { const { x, y } = middleOf(f); return { x: x - HALF, z: y - HALF }; }; // where a figure stands in the scene
const UP = new THREE.Vector3(0, 1, 0);
/** A model the other way round, with what its userData tells. */
function quarter(model) {
  const g = new THREE.Group(); model.rotation.y = Math.PI / 2; g.add(model);
  g.userData = { ...model.userData, vents: model.userData.vents?.map(v => new THREE.Vector3(v.x, v.y, v.z).applyAxisAngle(UP, Math.PI / 2)) };
  return g;
}
/** The model of a large building stands with its middle at 0, 0 and its `size` along x and z; it is also told the stage it is in. */
const large = f => { const m = MODELS[f.type](f.level, seedOf(f), f.stage); return f.turned ? quarter(m) : m; };
const modelOf = (f, kingdom = game) => { const mask = maskOf(f, kingdom); return () => JOINED[f.type] ? JOINED[f.type][1](f, mask, seedOf(f)) : TYPES[f.type].size ? large(f) : MODELS[f.type](f.level, seedOf(f), f.look); };
const NATIVE = new Set(Object.values(STANDS)); // no building: it belongs to the island, and is on the map too
/** A workplace where nothing gets done: nobody came, or there is nothing to work with. Its wheels and saws stand still. */
const isIdle = (f, kingdom) => kingdom.deserted(f) || Boolean(TYPES[f.type].good) && !kingdom.unitsOf(f);
const STILL = '/still';
function stilled(model) {
  model.userData.tick?.(0, 0); delete model.userData.tick;
  if (model.userData.vents) model.userData.vents = model.userData.vents.filter(v => !v.steam);
  return model;
}
const show = (f, look, kingdom = game) => { const { x, z } = spotOf(f), build = modelOf(f, kingdom); return figures3D.add(look, look.endsWith(STILL) ? () => stilled(build()) : build, x, z, NATIVE.has(f.type)); };
/** What lies ready beside a workplace, more of it where more is made: its look, or '' for nothing. */
function heapOf(f, kingdom) {
  const n = TYPES[f.type].good ? kingdom.unitsOf(f) : 0;
  return n ? `pile ${f.type} ${n < 2 ? 1 : n < 4 ? 2 : 3}` : '';
}
const showPile = (f, heap) => { const { x, z } = spotOf(f); return figures3D.add(heap, () => buildPile(f.type, TYPES[f.type].good, Number(heap.at(-1))), x, z); };
const showPlans = (figures, blocked) => plans.show(figures.map(f => ({ ...spotOf(f), look: lookOf(f), build: modelOf(f) })), blocked);
/** Everyone who builds: the player first, then the rivals once they are awake. */
const kingdoms = () => [game, ...game.rivals.kingdoms];
function discard(body) { figures3D.remove(body); growing.delete(body); leaving.delete(body); }
function clearPile(entry) { if (entry?.pile) figures3D.remove(entry.pile); }

// The old kingdom across the sea, see old.js: not one of kingdoms(), so that nobody lives there and nothing counts it.
let town = null, townOfGame = null, townSeason = ''; // townOfGame: the snapshot it was made from
const standing = new Map(); // figure -> { body, look }
/** Its buildings are put up once. After that only flowers change, with the season. */
function syncTown() {
  const { old } = game;
  if (old !== townOfGame) {
    for (const { body } of standing.values()) across.remove(body);
    standing.clear(); townOfGame = old; town = old && townOf(old, game.day);
  } else if (!town || townSeason === game.season.id) return;
  townSeason = game.season.id; town.day = game.day;
  town.batch(() => { for (const f of town.figures) {
    const look = lookOf(f, town), was = standing.get(f);
    if (was?.look === look) continue;
    if (was) across.remove(was.body);
    const { x, z } = spotOf(f), body = across.add(look, modelOf(f, town), x, z);
    if (TYPES[f.type].cap) across.heat(body, 1); // warm windows in winter
    standing.set(f, { body, look });
  } });
}

/** What stands on Stormwatch and is nobody's building: her fort, her wall and her castle. */
const sights = new Map(); // key and place -> body
function syncSights() {
  const all = sightsOf(game), keyOf = o => `${o.key} ${o.x},${o.y}`, here = new Set(all.map(keyOf));
  for (const [key, body] of sights) if (!here.has(key)) { across.remove(body); sights.delete(key); }
  for (const o of all) if (!sights.has(keyOf(o))) { const body = across.add(o.key, o.build, o.x + (o.w - 1) / 2 - HALF, o.y + (o.h - 1) / 2 - HALF); if (o.lit) across.heat(body, 1); sights.set(keyOf(o), body); }
  return all;
}

/** The Storm Queen, who is nobody's building either: { key, body } at the feast she came to, or at her palace. */
let queen = null;
function syncQueen() {
  const f = queenAt(game), key = f ? `queen ${wayOf(f)} ${f.x},${f.y}` : '';
  for (const p of game.allOf('StormPalace')) if (p.stage === undefined) figures3D.heat(shown.get(p).body, 1); // somebody lives there: bright windows in winter
  if ((queen?.key ?? '') === key) return;
  if (queen) figures3D.remove(queen.body);
  const at = f && spotOf(f); queen = f && { key, body: figures3D.add(`queen ${wayOf(f)}`, () => queenModel(f), at.x, at.z) };
}

/** The land itself: an island of the open sea, or ground that was made. */
function syncGround(animate) { if (world.syncLands(animate)) REACH = reachOf(); }
function sync(animate = true) {
  syncGround(animate);
  world.setWorks(game.works, animate);
  syncTown();
  const seen = syncSights();
  const all = kingdoms(), here = new Set(all.flatMap(k => k.figures)), roads = new Set(), relaid = new Set();
  for (const f of here) if (f.type === 'Road' && !shown.has(f)) roads.add(f.x + ',' + f.y);
  for (const [f, entry] of shown) if (!here.has(f)) {
    shown.delete(f); clearPile(entry);
    // A road laid over another one takes its place at once: shrinking and growing would open a hole in it.
    const same = f.type === 'Road' && roads.delete(f.x + ',' + f.y);
    if (same) relaid.add(f.x + ',' + f.y);
    if (animate && !reducedMotion && !same) { growing.delete(entry.body); leaving.add(entry.body); } else discard(entry.body);
  }
  for (const k of all) for (const f of k.figures) {
    if (battles.holds(f) && shown.has(f)) continue;
    const still = isIdle(f, k), look = lookOf(f, k) + (still ? STILL : ''), heap = heapOf(f, k), entry = shown.get(f), moved = entry?.x !== f.x || entry.y !== f.y;
    const pile = entry && !moved && entry.heap === heap ? entry.pile : (clearPile(entry), heap && showPile(f, heap));
    if (entry?.look === look && !moved) { Object.assign(entry, { pile, heap }); continue; }
    const body = show(f, look, k);
    if (entry) discard(entry.body);
    if (animate && !reducedMotion && !(entry && f.level === entry.level && (JOINED[f.type] || still !== entry.still)) && !(f.type === 'Road' && relaid.has(f.x + ',' + f.y))) growing.set(body, 0);
    shown.set(f, { body, look, still, level: f.level, x: f.x, y: f.y, pile, heap });
  }
  for (const k of all) { const cold = k.coldHomes; for (const f of k.figures) figures3D.heat(shown.get(f).body, cold.has(f) ? -1 : k.capacity(f) || f.type === 'Crater' || f.type === 'IcePalace' ? 1 : 0); }
  syncQueen();
  world.setTiles(game, town ? [...all, town] : all, seen);
  world.setSmoke(figures3D.vents());
  world.setSeason(game.season.id, animate, l => game.ownSeason(l));
  world.setWeather(game.weather, animate);
  world.setVeils(l => !l.rival && !l.old && !isMine(l));
  world.setTraffic(game.traffic);
  people.sync(game, all);
}
function swapGame(next) {
  for (const entry of shown.values()) { discard(entry.body); clearPile(entry); }
  shown.clear();
  game = next;
  game.batch(() => sync(false));
  ui.refresh(game);
  findUrgent();
}
const overshoot = t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
function animateFigures(t, dt) {
  for (const [body, age] of growing) {
    const k = Math.min(1, (age + dt) / 0.45);
    figures3D.set(body, { scale: Math.max(0.01, overshoot(k)) });
    k === 1 ? growing.delete(body) : growing.set(body, age + dt);
  }
  for (const body of leaving) {
    figures3D.set(body, { scale: body.scale * Math.max(0, 1 - dt * 9) });
    if (body.scale < 0.03) discard(body);
  }
  figures3D.update(t, dt); across.update(t, dt);
}

// ---- Battles: decided at night, acted out in the morning
let battlesShown = store.get(BATTLES) ?? true;
const battles = createBattles({
  scene: crowd, world, people, camera, controls, play, ui: { showBattle: o => ui.showBattle(o) },
  figures: land => kingdoms().flatMap(k => k.figures).filter(f => landAt(f.x, f.y) === land),
  release: () => sync(),
  flash: view => { world.update(last / 1000, 0, view.x, view.z); return townView(640, view); },
});

let busy = false, reloading = false; // reloading: the page is about to load anew

// ---- Where help is needed
/** Glides to some figures and draws rings around them; from a list, to those on the land of the first. */
function showOnMap(figures) {
  const near = figures.filter(f => landAt(f.x, f.y) === landAt(figures[0].x, figures[0].y)), mean = k => near.reduce((n, f) => n + middleOf(f)[k], 0) / near.length - HALF;
  if (!near.length) return;
  flyTo(mean('x'), mean('y'));
  ground.pulse(figures, { times: 3, after: flight ? flight.time * 0.7 : 0 });
}
let urgent = [], arrowsAt = ''; // troubles that cannot wait, and the view they were last pointed at from
function findUrgent() {
  urgent = visited ? [] : game.troubles.filter(t => t.urgent && (t.figure || t.figures)).map(t => ({ id: t.id, text: t.text, figures: t.figures ?? [t.figure] }));
  arrowsAt = 'new'; // told again, also when there are none left
  hangSigns();
}
/** The signs over the town: after every change. */
let popsShown = store.get(POPS) ?? 'all'; // 'all' | 'problems' | 'off'
function hangSigns() {
  if (popsShown === 'off') return pops.set([]);
  const said = feelingsOf(game, { joysOnly: Boolean(visited) || game.quiet }).filter(f => f.need || popsShown === 'all').map(bubble), signs = visited ? [] : game.signs.map(({ kind, short, urgent, keep, figures }) => {
    const middle = k => figures.reduce((n, f) => n + f[k], 0) / figures.length, [f] = [...figures].sort((a, b) => Math.hypot(a.x - middle('x'), a.y - middle('y')) - Math.hypot(b.x - middle('x'), b.y - middle('y'))), { x, z } = spotOf(f), high = TYPES[f.type].maxLife ? 0.75 : 1.15;
    const keys = figures.map(o => `${kind} ${o.type} ${o.x},${o.y}`);
    return { id: `${kind} ${short} ${f.x},${f.y}`, keys, look: urgent ? 'urgent' : '', icon: iconOf({ kind }), text: short, count: kind === 'workers' ? 0 : figures.length, keep, at: () => toScreen(x, high, z), open: () => ui.sheet() ? tools.visit(f) : tools.select(f) };
  });
  pops.set([...signs, ...said]);
}
let outside = null; // who can be seen in this picture, and where: worked out when it is asked for
const whereIs = id => { const p = (outside ??= people.outside(game)).get(id); return p && toScreen(p.x, p.y, p.z); };
const speakers = new Map(); // id of a feeling -> who says it: the same person for as long as they are in view
function bubble(feeling) {
  const { id, need, keep, icon } = feeling, { day } = game, own = speakers.get(id);
  const item = { id: `says ${id}`, keys: [`says ${id}`], look: need ? 'says need' : 'says', icon, text: '', count: 0, keep,
    at: () => { const who = speakers.get(id); return who ? whereIs(who.id) : null; },
    find: () => { const all = feeling.people.filter(p => whereIs(p.id)?.visible), who = all[Math.floor(Math.random() * all.length)]; if (who) speak(who); },
    open: () => ui.showPerson(game, speakers.get(id), feeling) };
  const speak = who => { speakers.set(id, who); item.text = lineOf(feeling, who, day); };
  const still = own && feeling.people.find(p => p.id === own.id);
  still ? speak(still) : speakers.delete(id);
  return item;
}
/** Somebody under a finger: as large as they are drawn, but never too small to hit. */
function personAt(x, y) {
  let best = null, near = Infinity;
  for (const [id, at] of people.outside(game)) {
    const head = toScreen(at.x, at.y, at.z), feet = toScreen(at.x, at.y - 0.27, at.z); // people are about that tall
    const d = Math.hypot(head.x - x, (head.y + feet.y) / 2 - y);
    if (head.visible && d < near && d <= Math.max(12, (feet.y - head.y) * 0.6)) { near = d; best = id; }
  }
  return best && residentsOf(game).find(p => p.id === best);
}
/** Whether the first island is far behind: out of its shores, and its middle not on the screen. */
const isAway = () => Math.max(Math.abs(controls.target.x), Math.abs(controls.target.z)) > LANDS[0].size / 2 + 1.5 && !toScreen(0, 0, 0).visible;
/** The island of the open sea the player looks at, or null: prices there count for themselves. */
function landHere() {
  const x = controls.target.x + HALF, y = controls.target.z + HALF;
  return LANDS.find(l => l.shape && x > l.x - 2 && x < l.x + l.w + 1 && y > l.y - 2 && y < l.y + l.h + 1 && game.isOpen(l)) ?? null;
}
let priced = null; // the island whose prices are shown
function notePrices() { const here = landHere(); if (here !== priced) { priced = here; ui.updatePrices(); } }
/** Tells the interface in which direction the urgent ones out of view are, and the first island; angle: radians, 0 to the right, clockwise. */
function pointAway() {
  const away = isAway();
  if (!urgent.length && !away && !arrowsAt) return;
  const view = [...camera.position.toArray(), ...camera.quaternion.toArray(), innerWidth, innerHeight].map(n => n.toFixed(3)).join() + urgent.length;
  if (view === arrowsAt) return;
  arrowsAt = urgent.length || away ? view : '';
  const arrows = [];
  const add = (id, text, x, z) => {
    // Seen from the camera, so that it also holds for what lies behind it.
    v.set(x, 0.4, z).applyMatrix4(camera.matrixWorldInverse);
    const angle = Math.atan2(-v.y, v.x), w = innerWidth / 2 - 36, h = innerHeight / 2 - 36, k = Math.min(w / Math.abs(Math.cos(angle)), h / Math.abs(Math.sin(angle)));
    arrows.push({ id, x: innerWidth / 2 + Math.cos(angle) * k, y: innerHeight / 2 + Math.sin(angle) * k, angle, urgent: id !== 'home', text });
  };
  if (away) add('home', visited ? 'Back to the first island' : 'Back to your island', 0, 0);
  for (const { id, text, figures } of urgent) {
    if (figures.some(f => { const { x, z } = spotOf(f); return toScreen(x, 0.4, z).visible; })) continue;
    const { target } = controls, far = f => { const { x, z } = spotOf(f); return Math.hypot(x - target.x, z - target.z); }, f = figures.reduce((a, b) => far(b) < far(a) ? b : a);
    const { x, z } = spotOf(f); add(id, text, x, z);
  }
  ui.setArrows(arrows);
}

// ---- After every change to the kingdom
let unsaved = false; // the browser had no room for the last save
/** Returns false when another tab went on with this kingdom: then the page loads anew, and nothing more of it may be written. */
function save() {
  if (visited) return true;
  if (daily) { keepTown(daily.id, game); return true; }
  const how = shelf.write(game);
  if (how === 'overtaken') { again(playing); return false; }
  if (how === 'failed' && !unsaved && shelf.keeps()) ui.toast({ kind: 'unsaved', text: 'This browser has no room left to save your kingdom. Take it along as a link: Menu, Move to another browser.' });
  unsaved = how === 'failed';
  playedOn(game);
  return true;
}
/** Loads the page anew. on: go on playing at once instead of at the title. address: where to, when that changes. */
function again(on, address) {
  try { sessionStorage.setItem(RESUME, on ? '1' : ''); } catch { /* then it starts at the title */ }
  playing = false; busy = reloading = true; // nothing more is noted for the kingdom that was played here
  ui.afterBack(() => {
    // The Back button leads out of a visit, but not into it again.
    if (address !== undefined) history[visited || daily ? 'replaceState' : 'pushState'](null, '', location.pathname + location.search + address);
    location.reload();
  });
}
/** report: the morning news after a night; without one, the player just did something. */
function changed({ report } = {}) {
  if (game.guide && !game.taught && !store.get(GUIDED)) store.set(GUIDED, true); // she has shown it all
  game.batch(() => { sync(); ui.refresh(game); }); // both ask much of the same, and in a large kingdom every answer is dear
  if (!save()) return;
  tools.refresh();
  game.batch(findUrgent);
  const events = game.takeEvents();
  if (daily && (game.finished || game.over)) return endTown();
  if (events.some(e => e.kind === 'won')) openAlbum();
  if (report) ui.showReport(report, events); else events.forEach(e => ui.toast(e));
  const news = newsSound(events), won = events.some(e => e.kind === 'won'), wonders = events.some(e => e.kind === 'wonders');
  if (news && !won && !wonders && !game.over) play(news, report ? 0 : 0.4);
  if (won) end(true, wonders ? finale : undefined); else if (wonders && !game.over) finale();
  if (game.over) end(false);
}
function end(won, then = () => {}) {
  tools.stop();
  play(won ? 'won' : 'lost', 0.3);
  ui.showEnd({ won, game, onNew: (difficulty, start, old) => startNew({ difficulty, start, old }), onContinue: then });
}
/** All seven wonders stand. */
function finale() { tools.stop(); play('won', 0.3); ui.showFinale(game); }
/** A town of the day is over: into the album with it. */
function endTown() {
  const { finished } = game;
  tools.stop();
  play(finished ? 'won' : 'lost', 0.3);
  ui.showTownEnd(game, finished ? stamp(daily.id, game.standing) : null);
}
/** Goes to the town of today. It has a map of its own, so the page loads anew; the kingdom here is saved already. */
function visitTown() {
  if (busy) return;
  const go = () => again(false, townAddress(today()));
  worthKeeping() && !isKept() ? ui.askUnkept(() => ui.showMove(true), go) : go();
}
/** A keepsake for seven stamps. The kingdom is saved with it first: a stamp must not be used up for nothing. Returns its type, or null. */
function takeStampGift() {
  if (busy || !album().waiting || shelf.overtaken()) { play('error'); return null; }
  const type = game.takeStampGift();
  play('upgrade'); changed();
  if (!unsaved) claimed();
  return type;
}
/** Whoever once ruled a Kingdom of Love gets to see the towns of the day, also in a kingdom begun later. */
function findAlbum() {
  if (album().open) return;
  const early = RANKS.filter(r => !r.win).map(r => r.name);
  if (game.won || game.old || shelf.list().some(k => k.rank && !early.includes(k.rank))) openAlbum();
}
/** Whether this browser really holds the kingdom as it is now. */
const isKept = () => JSON.stringify(store.get('kingdom-of-love')) === JSON.stringify(game);
/** Takes in the kingdom of a link. Nothing is replaced before the player says so. */
async function bring(text) {
  if (fairIdIn(text)) return visitFair(fairIdIn(text));
  if (holdsVisit(text)) return visit(text);
  let brought;
  try { const saved = await readLink(text); brought = aside(() => { const g = new Game(saved); g.passTime(Date.now()); return g; }); } catch { play('error'); return ui.showBadLink(); }
  ui.askBring(brought, worthKeeping() && game, () => settleIn({ save: brought }));
}
/** Goes to look around in the kingdom of a link. That one is built when the page loads, so it loads anew; the kingdom here is saved already. */
async function visit(text) {
  try { Game.check((await readVisit(text)).save ?? {}); } catch { play('error'); return ui.showBadLink(); }
  if (busy) return;
  const go = () => again(false, visitAddress(text));
  worthKeeping() && !isKept() ? ui.askUnkept(() => ui.showMove(true), go) : go();
}
/** Goes to look around in a kingdom of the World Fair. */
function visitFair(id) {
  if (busy) return;
  const go = () => again(false, fairAddress(id));
  !visited && worthKeeping() && !isKept() ? ui.askUnkept(() => ui.showMove(true), go) : go();
}
/** Goes on with a kingdom that was saved online. behind: an older state of it on this device. Returns whether it can be read. */
function openOnline({ save, journal, name, ...entry }, behind) {
  let brought;
  try { brought = aside(() => { const g = new Game(save); g.passTime(Date.now()); return g; }); } catch { play('error'); return false; }
  settleIn({ save: brought, journal, name }, { then: () => settled(entry, behind) });
  return true;
}
/** Home again. The address decides where the page is, see visit.js. */
const leaveVisit = () => again(false, '');
/** A link that was opened. It leaves the address at once: after a refresh it would bring back the old day. */
function openLink(changedHash) {
  const { href } = location;
  if (visited || daily || changedHash && holdsTown(href)) return location.reload();
  if (holdsTown(href)) return history.replaceState(null, '', location.pathname + location.search); // the town of another day
  if (!holdsKingdom(href) && !holdsVisit(href) && !fairIdIn(href)) return;
  history.replaceState(null, '', location.pathname + location.search);
  if (!busy) bring(href);
}
addEventListener('hashchange', () => openLink(true));
const worthKeeping = () => !game.over && (game.day + game.figures.length > 2 || Boolean(game.old)); // whoever just retired goes on there
/** How a kingdom looks today, for the save of the next one. id: of the one being played, or of one on the shelf. */
function pastOf(id) {
  const now = shelf.playing(), k = id === now.id ? null : shelf.take(id);
  return k ? aside(() => portraitOf(new Game(k.save), k.name)) : id === now.id ? portraitOf(game, now.name) : null;
}
/** The only way a new kingdom begins. The one being played goes to the shelf. old: the id of the kingdom that lies across the sea, or null. retired: the one being played is left for good. */
function startNew({ difficulty, start, old = null, retired = false } = {}) {
  if (busy) return;
  if (shelf.overtaken()) return again(false);
  let save, journal = [];
  try {
    const past = old && pastOf(old);
    if (old && !past) throw new Error('No such kingdom');
    save = JSON.parse(JSON.stringify(aside(() => past ? new Game(null, undefined, difficulty, { id: 'classic', ...start, old: true }, past) : new Game(null, undefined, difficulty, start))));
    if (!past && !store.get(GUIDED)) save.guide = { step: 0, told: [] };
    if (past) journal = [{ day: 1, season: 'Spring', money: 0, love: 0, population: 0, lines: [{ kind: 'friends', tone: 'good', weight: 2, text: tx`${past.name || 'Old Kingdom'} gives you $${purseOf(past.people)} for the beginning and an heirloom: ${labelOf(past.gift)}. It waits in the build menu.` }] }];
  } catch { play('error'); return ui.showUnreadable(() => game.over && end(false)); }
  settleIn({ save, journal }, { retired });
}
/** Another kingdom takes the place of the one being played. Every map is built when the page loads, so it loads anew; only islands of the open sea come and go during play, see world.syncLands(). then: what else to note when it worked. */
function settleIn(next, { retired = false, then } = {}) {
  if (busy) return;
  if (shelf.overtaken()) return again(false);
  tools.stop();
  if (unsaved) save(); // the shelf takes what is saved
  if (shelf.keeps()) {
    if (!unsaved && shelf.swap(next, { picture: postcard(), retired })) { then?.(); return again(true); }
    return ui.showFull(worthKeeping() ? game : null, () => game.over && end(false));
  }
  // A private window: nothing would be left after loading anew.
  if (!sameStart(next.save.start, startNow())) return ui.showNotKept();
  const enter = () => { swapGame(new Game(JSON.parse(JSON.stringify(next.save)))); ui.clearJournal(); save(); startPlay(); };
  worthKeeping() ? ui.askUnkept(() => ui.showMove(true), enter) : enter();
}
/** Opens a kingdom from the shelf. */
function openKingdom(id, close) {
  if (busy) return;
  if (shelf.overtaken()) return again(false);
  tools.stop();
  if (unsaved) save();
  if (unsaved || !shelf.open(id, postcard())) return ui.showUnreadable();
  close(); again(true);
}
/** The town on a canvas of its own, 1.6 times as wide as high. What is on the screen stays: both are drawn before anything is shown. */
function townView(width, { x = 0, z = 0.5, far = 19, yaw = 0 } = {}) {
  const at = camera.position.clone(), turn = camera.quaternion.clone(), view = document.createElement('canvas');
  const draw = () => { camera.updateProjectionMatrix(); figures3D.cull(camera); across.cull(camera); world.render(); };
  view.width = width; view.height = width / 1.6;
  try {
    showMapped(() => 0);
    camera.aspect = 1.6; camera.position.set(Math.sin(yaw) * 0.74, 0.67, Math.cos(yaw) * 0.74).multiplyScalar(far).add(v.set(x, 0, z)); camera.lookAt(x, 0, z);
    draw();
    view.getContext('2d').drawImage(canvas, 0, 0, view.width, view.height);
    return view;
  } finally {
    camera.aspect = innerWidth / innerHeight; camera.position.copy(at); camera.quaternion.copy(turn);
    showMapped();
    draw();
  }
}
/** The town as a small picture, or '' when it cannot be drawn. */
function postcard() { try { return townView(480).toDataURL('image/jpeg', 0.72); } catch { return ''; } }
/** The town as others get to see it: what use(view) makes of a canvas larger than the screen of a phone, or ''. */
function largeView(use) {
  tools.stop();
  try {
    renderer.setPixelRatio(1); renderer.setSize(1200, 750, false); world.resize(1200, 750);
    world.update(last / 1000, 0, 0, 0); // light and shadows over the town, wherever the player looks
    return use(townView(1200, { far: 19 * clampTo(LANDS[0].size / SIZE, [0.8, 1.3]) }));
  } catch (e) { console.warn('No picture of the kingdom.', e); return ''; } finally { resize(); world.render(); }
}
/** What others get to see: { image, link }. */
function toShow() {
  const { name } = shelf.playing(), link = visitLinkFor(game, name);
  return { image: largeView(view => drawCard(view, name || tr(game.title), factsOf(game))), link };
}

const views = new Map(); // start -> its picture
/** The land of a start from the air, on a canvas. Each is drawn once; of the random ones only the last is kept. */
function viewOf(start) {
  const key = start.id + (start.seed ?? '');
  if (!views.has(key)) {
    for (const old of views.keys()) if (start.id === 'random' && old.startsWith('random')) views.delete(old);
    views.set(key, world.portrait(landsFor(start).lands.filter(l => !l.rival && !l.old), start.id === 'winter' ? 'winter' : 'summer', 720, 480));
    world.render();
  }
  return views.get(key);
}

/** An island for sale from the air, on a canvas of its own. In summer, as the starts are, unless its season never ends. */
function islandView(offer) {
  const view = world.portrait([landOf(offer)], ALWAYS[offer.kind] ?? 'summer', 720, 480);
  world.render();
  return view;
}

// ---- Rest: the town falls asleep, and after a while nothing is drawn at all, so that the phone cools down
const TWILIGHT = 3, LINGER = 5; // seconds until it is dark, and that the lights may still flicker
let light = null; // on its way: { from, to, age, time }
let resting = null; // { age }, frozen: nothing is drawn any more
/** Where the evening begins now: in the morning the light finds its own way there, see leaveDay() in sky/day.js. */
const dusk = () => world.moment > 0.5 ? 0 : world.moment;
function rest() {
  if (busy || game.over) return;
  tools.stop(); ui.closeBuild(); save(); sound.hush(TWILIGHT);
  if (!playing) return; // another tab has gone on, and this page loads anew
  playing = false; left = Date.now();
  controls.enabled = false;
  if (isAway() || mapped) flyTo(0, 0);
  resting = { age: 0, frozen: false };
  light = { from: dusk(), to: 0.5, age: 0, time: reducedMotion ? 0 : TWILIGHT };
  ui.showRest(isKept());
}
function wake() {
  const from = light?.time ? light.from + (light.to - light.from) * light.age / light.time : 0.5; // woken in the twilight, the sun goes back
  light = { from, to: from < 0.32 || dusk() ? dusk() : world.moment || 1, age: 0, time: reducedMotion ? 0 : 1.6 };
  const { frozen } = resting;
  resting = null; playing = true; sound.wake();
  controls.enabled = true;
  if (frozen) { last = performance.now(); renderer.setAnimationLoop(picture); }
  if (shelf.overtaken()) return again(true);
  passTime(); greet();
}
function moveLight(dt) {
  light.age = Math.min(light.time, light.age + dt);
  const { from, to, age, time } = light, k = time ? age / time : 1;
  if (k === 1) light = null;
  world.setTime(k === 1 && to === 1 ? 0 : from + (to - from) * k);
}
const freeze = () => { if (resting?.frozen) renderer.setAnimationLoop(null); };
/** The sleeping picture once more, after something took it from the screen. */
const redraw = () => { if (resting?.frozen) world.render(); };
canvas.addEventListener('webglcontextrestored', () => setTimeout(redraw, 0));

// ---- The light of the day, see pace.js
const PACE = 'kingdom-of-love-pace', pace = createPace(store.get(PACE), daily ? null : game?.day);
const keepPace = () => { if (!visited && !daily) store.set(PACE, pace.state); };
function moveDay(dt) {
  if (visited || busy || resting || light) return;
  if (playing && !game.over && !game.finished) pace.pass(dt);
  world.setHour(pace.hour);
}
addEventListener('pagehide', keepPace);

// ---- Coming back
const AWAY = 3 * 3600e3;
let left = shelf.seen(); // when the player went away; asked before anything is saved again
/** A word of welcome after some hours. When the kingdom was played last stands in the browser, not in the save. */
function greet() {
  if (visited || daily) return;
  const seen = left;
  left = null; shelf.see();
  if (seen && Date.now() - seen >= AWAY && !game.over && !ui.isModal()) ui.showWelcome(game);
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { keepPace(); battles.skip(); sound.hush(); if (playing) shelf.see(); return; }
  if (!busy && shelf.overtaken()) return again(playing);
  redraw();
  if (!playing) return;
  sound.wake();
  if (busy) return;
  left = shelf.seen();
  passTime(); greet();
});
/** Tells the rules the time outside: the ship of a long journey also comes home while nobody plays. */
function passTime() {
  if (busy || resting || game.over || visited || daily) return;
  if (game.passTime(Date.now())) changed(); else if (game.voyages.some(v => v.kind === 'journey')) save(); // since when it was looked at
}
/** What went wrong, and what the player can do. stuck: it cannot go on without loading the page again. */
function trouble(text, { stuck = false } = {}) {
  ui.showTrouble({ text, stuck, link: visited || daily ? null : () => linkFor(game), onReload: () => again(playing) });
}
async function nextDay() {
  if (busy || game.over || game.finished) return;
  if (!visited && !daily && shelf.overtaken()) return again(playing);
  busy = true;
  const evening = JSON.stringify(game);
  let report = null;
  try {
    tools.stop(); ui.closeBuild();
    ui.setBusy(true);
    await passNight(news => { report = news; });
  } catch (error) {
    console.error(error);
    if (!reloading) battles.drop();
    if (!report) { // the rules stopped halfway: back to the evening, which is also what is saved
      const save = JSON.parse(evening);
      try { swapGame(daily ? openTown(daily, save) : new Game(save)); } catch (e) { console.error(e); return trouble('The game can no longer draw your kingdom.', { stuck: true }); } // what is saved is still the evening
      trouble('The night went wrong, so it is evening again. Nothing is lost.');
    } // else the day has come and only the way to it was not shown
  } finally {
    if (!reloading) { busy = false; ui.setBusy(false); }
  }
  if (!report || reloading) return;
  if (!daily) pace.next(game.day), keepPace(); else pace.next(null);
  changed({ report });
  passTime();
}
/** Dusk, the rules, and the morning. slept(report) is called as soon as the rules are done: from then on it is the next day. */
async function passNight(slept) {
  light = null;
  const picture = !daily && game.yearDay === game.yearDays && postcard(); // the last evening of the year
  play('night');
  const night = world.playNight(); world.readyLand(game.works);
  await wait(reducedMotion ? 0 : 1300); // the kingdom changes while it is dark
  const { report } = game.nextDay(), [first, ...others] = visited || daily ? [] : byWeight(game.rivals.takeBattles()); let scene = first && battlesShown && !reducedMotion && !document.hidden;
  report.picture = picture;
  slept(report);
  world.setMist(morningMist(game.climateSeed, game.day, game.season.id, game.weather.id, game.weatherOn(game.day - 1).id));
  if (scene) battles.hold(first.hit);
  await wait(20); // new rules, new land and new models in separate frames
  for (let i = 0; i < 40 && !world.landReady; i++) await wait(16); // on a slow device
  syncGround(true); await wait(20);
  game.batch(sync);
  if (scene) try { battles.prepare(first); } catch (e) { console.warn('No scene of the battle.', e); scene = false; battles.drop(); sync(); } // the day goes on without it
  await wait(20);
  const rises = world.raiseLand(), risen = wait(rises * 1000); // new land climbs out of the sea as it gets light
  if (rises) play('rise');
  await night; if (scene) await risen;
  if (scene) { if (!save()) return; await battles.run(); } // a page closed meanwhile has had its battle
  for (const facts of scene ? others : []) { const line = report.lines.find(l => l.kind === 'battle' && l.army === facts.army); if (line) line.watch = () => watchBattle(facts); }
  if (first && battlesShown && reducedMotion) try { report.scene = { src: battles.still(first).toDataURL('image/jpeg', 0.8), text: tx`Battle: ${first.land}` }; } catch { /* the news tells it all the same */ }
}

/** One of last night's battles that was only told. */
async function watchBattle(facts) {
  if (busy || resting || game.over) return;
  busy = true;
  try { tools.stop(); ui.closeBuild(); ui.setBusy(true); battles.prepare(facts); await battles.run(); } catch (error) { console.error(error); battles.drop(); game.batch(() => sync()); } finally { if (!reloading) { busy = false; ui.setBusy(false); } }
}

// ---- Pointing at the map
const ray = new THREE.Raycaster(), ground0 = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), v = new THREE.Vector3();
function toScreen(x, y, z) {
  v.set(x, y, z).project(camera);
  return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, visible: v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1 };
}
/** Hands over what is in view, with its place on the screen. Asked every frame, so an empty list is told only once. */
const told = new WeakMap();
function onScreen(list, height, tell) {
  if (!list.length && told.get(list) === 0) return;
  told.set(list, list.length);
  const seen = [];
  for (const item of list) { const { x, z } = spotOf(item.figure ?? item), p = toScreen(x, height, z); if (p.visible) seen.push({ ...item, x: p.x, y: p.y }); }
  tell(seen);
}
/** Drops labels that would lie on top of an earlier one; the colour of the figure still tells what it gets. */
function apart(labels) {
  const kept = [];
  for (const l of labels) if (kept.every(k => Math.abs(k.y - l.y) > 26 || Math.abs(k.x - l.x) > 14 + 3.6 * (k.text.length + l.text.length) + (k.kind || l.kind ? 16 : 0))) kept.push(l);
  return kept;
}
const cursor = new THREE.Vector2();
/** Where a point of the screen meets the ground, or a level that many tiles above it, or null: it may point at the sky. */
function groundAt(clientX, clientY, height = 0) {
  ground0.constant = -height;
  ray.setFromCamera(cursor.set(clientX / innerWidth * 2 - 1, 1 - clientY / innerHeight * 2), camera);
  return ray.ray.intersectPlane(ground0, v);
}
/** The tile under a point of the screen, on land or not; null far out at sea. height: for what stands on the tiles. */
function tileAt(clientX, clientY, height) {
  const p = groundAt(clientX, clientY, height);
  return p && Math.abs(p.x) < 120 && Math.abs(p.z) < 120 ? { x: Math.round(p.x + HALF), y: Math.round(p.z + HALF) } : null;
}
function pick(clientX, clientY) {
  const p = groundAt(clientX, clientY), tile = tileAt(clientX, clientY), inside = tile && landAt(tile.x, tile.y);
  const body = figures3D.pick(ray.ray), figure = body && [...shown].find(([, entry]) => entry.body === body || entry.pile === body)?.[0];
  const far = !body && across.pick(ray.ray), island = far ? LANDS.find(l => [...sights.values()].includes(far) ? l.kind === 'storm' : l.old) : p && world.islandAt(p.x, p.z);
  return { figure: figure || (inside && game.figureAt(tile.x, tile.y)) || null, tile: inside ? tile : null, island };
}
// Safari would zoom the page all the same. Should it be zoomed anyway, fingers may zoom it everywhere, the map too, until it is back.
const zoomed = () => visualViewport.scale > 1.01;
addEventListener('gesturestart', e => { if (!zoomed()) e.preventDefault(); });
const tellZoom = () => document.documentElement.classList.toggle('zoomed', zoomed());
visualViewport.addEventListener('resize', tellZoom);
tellZoom();
// A reload starts at the normal size. Safari brings the old zoom back with the scroll position, and looks at the scale again only when the words of the tag change.
history.scrollRestoration = 'manual';
if (zoomed()) document.querySelector('meta[name=viewport]').content += ', minimum-scale=1';
canvas.addEventListener('wheel', () => { flight = null; }, { passive: true });
canvas.addEventListener('pointerdown', () => { flight = null; });
canvas.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !e.buttons) canvas.style.cursor = pops.over(e.clientX, e.clientY) ? 'pointer' : ''; });

// ---- Thumbnails: the real models, photographed once
function photograph() {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setSize(256, 256, false);
  r.toneMapping = THREE.ACESFilmicToneMapping;
  const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 20), pmrem = new THREE.PMREMGenerator(r);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04);
  s.environment = env.texture; s.environmentIntensity = 0.45;
  s.add(new THREE.HemisphereLight('#dcebff', '#c49a62', 1));
  const sun = new THREE.DirectionalLight('#ffe3b5', 2.6); sun.position.set(3, 5, 4); s.add(sun);
  const box = new THREE.Box3(), sphere = new THREE.Sphere(), out = new Map();
  for (const type of Object.keys(TYPES)) {
    const m = JOINED[type] && type !== 'Pond' ? JOINED[type][1]({ level: 1 }, type === 'Watchtower' ? 0 : 5, 3) : MODELS[type](1, 7);
    s.add(m); m.userData.tick?.(0, 0);
    box.setFromObject(m).getBoundingSphere(sphere);
    cam.position.set(0.5, 0.62, 0.9).normalize().multiplyScalar(sphere.radius * 4.6).add(sphere.center);
    cam.lookAt(sphere.center);
    r.render(s, cam);
    out.set(type, r.domElement.toDataURL('image/png'));
    s.remove(m); m.traverse(o => o.geometry?.dispose());
  }
  env.dispose(); pmrem.dispose(); r.dispose(); r.forceContextLoss();
  return out;
}

// ---- Start
const thumbnails = photograph();
resize();
resetCamera();
document.documentElement.lang = language; document.title = tr('Kingdom of Love');
addEventListener('resize', () => { resize(); figures3D.recull(); across.recull(); redraw(); });
// Draw one of everything, by day and by night, while the loading card is up: nothing is compiled during play.
const samples = Object.keys(TYPES).map((type, i) => ({ type, x: i % 5 + 5, y: Math.floor(i / 5) + 6, level: 1 })).map(f => show(f, lookOf(f)));
ground.sample();
showPlans([{ type: 'House', x: 7, y: 7, level: 1 }]);
figures3D.update(0, 0);
people.warm(); battles.warm();
world.warmUp();
samples.forEach(discard); battles.rest();
ground.clear();
showPlans([]);

/** After an order from a dialog: shows what came of it. */
function act(worked) { if (!worked) return play('error'); play('upgrade'); changed(); }

const tellSound = () => ui.setSound(sound.on, sound.ambient);
const orders = {
  thumbnails, viewOf, islandView,
  onNextDay: nextDay,
  onBuild: () => { if (!busy) { world.liftMist(); tools.openBuild(); } },
  onQuick: type => { if (!busy) tools.startPlacing(type); },
  onUndo: () => { if (!busy) tools.undo(); },
  onHome: () => flyTo(0, 0), onMap: toggleMap,
  onFly: figures => showOnMap([figures].flat()), onSelect: f => tools.select(f),
  onUpgrade: f => { if (!busy) tools.upgrade(f); },
  onSave: what => { game.saveFor(what); play('select'); ui.refresh(game); findUrgent(); save(); },
  onFollow: type => { game.followWonder(type); play('select'); ui.refresh(game); save(); },
  onGoal: () => { const { saving, goal } = game; if (busy || !saving) return; if (saving.figure) return tools.visit(saving.figure); const land = LANDS.find(l => l.name === goal.land); if (land) orders.onVisit(land); tools.startPlacing(saving.type); },
  onAdvice: ({ kind, type, figure, x, y }) => { if (busy) return; kind === 'build' ? tools.startPlacing(type, { x, y }) : tools.visit(figure); },
  onReplant: on => { game.setReplant(on); play('select'); ui.refresh(game); findUrgent(); save(); },
  onToggleSound: () => { sound.on = !sound.on; store.set(SOUND, sound.on); tellSound(); play('select'); },
  onToggleAmbience: () => { const on = !sound.ambient; if (on) sound.on = true; sound.ambient = on; store.set(AMBIENCE, on); store.set(SOUND, sound.on); tellSound(); play('select'); },
  onLink: () => linkFor(game), onShare: toShow, onPhoto: () => largeView(photoOf), onVisitFair: visitFair, onOpenOnline: openOnline, onBring: bring, isKept,
  onTogglePops: () => { const all = ['all', 'problems', 'off']; popsShown = all[(all.indexOf(popsShown) + 1) % 3]; store.set(POPS, popsShown); ui.setPops(popsShown); hangSigns(); play('select'); },
  onToggleBattles: () => { battlesShown = !battlesShown; store.set(BATTLES, battlesShown); ui.setBattles(battlesShown); play('select'); },
  onToggleSaver: () => { setSaver(!saver); store.set(SAVER, saver); play('select'); },
  onLanguage: id => {
    if (busy) return;
    setLanguage(id);
    again(playing); // every word is made anew; the kingdom is saved after each change
  },
  onSail: (kind, land) => { if (busy || !game.sail(kind, land)) return play('error'); play('sail'); passTime(); changed(); },
  landHere, onBuyIsland: name => act(game.buyIsland(name)), onMakeLand: () => tools.startFilling(),
  onStorm: (what, ...args) => { const { storm } = game, how = { send: 'send', recall: 'recall', tower: 'buildTower', answer: 'answer' }[what]; if (what === 'save') { storm.setSaving(...args); play('select'); return changed(); } act(how && storm[how](...args)); },
  onClock: (land, season) => act(game.setClock(land, season)),
  onRepeat: (voyage, again) => { game.setRepeat(voyage, again); play('select'); save(); },
  onChores: list => { game.setChorePriority(list); people.sync(game, kingdoms()); ui.refresh(game); findUrgent(); save(); },
  onRoyal: id => act(game.chooseRoyal(id)),
  onProject: () => act(game.payRoyalProject()),
  onBorrow: sum => act(game.borrow(sum)), onPayOff: () => act(game.payOff()),
  onRetire: (difficulty, start, old) => startNew({ difficulty, start, old, retired: true }),
  onVisitorAnswer: id => act(game.answerVisitor(id)),
  onStage: f => act(game.beginStage(f)), onGames: () => act(game.holdGames()),
  onBall: () => act(game.holdBall()),
  onFestival: () => act(game.holdFestival()),
  onTrain: n => act(game.train(n)),
  onDismiss: n => act(game.dismiss(n)),
  onRival: (action, id, ...args) => {
    if (!['acceptDeal', 'gift', 'feast', 'ally', 'makePeace', 'declareWar', 'attack'].includes(action)) return false;
    const answer = game.rivals[action](id, ...args);
    act(answer);
    return answer;
  },
  onVisit: land => { const at = world.centreOf(land); if (at) flyTo(at.x, at.z); },
  onMenu: () => { if (!busy) { left = Date.now(); showTitle(true); } },
  onTown: visitTown, onStampGift: takeStampGift, onTownAgain: () => { if (busy) return; dropTown(); again(true); }, onLeave: leaveVisit,
  onRest: rest, onWake: wake, onOpen: openKingdom,
  onGuide: (what, id) => {
    if (what === 'told') game.tell(id); else { game.showAround(what === 'on'); if (!game.taught) store.set(GUIDED, true); play('select'); ui.refresh(game); }
    save();
  },
};
/** All that a visitor can ask for. */
const LOOKING = ['thumbnails', 'onHome', 'onMap', 'onFly', 'onSelect', 'onTogglePops', 'onVisit', 'onVisitFair', 'onToggleSound', 'onToggleAmbience', 'onToggleSaver', 'onLanguage'];
const ui = createUI(visited ? { ...Object.fromEntries(LOOKING.map(k => [k, orders[k]])), onLeave: leaveVisit, hasOwn: shelf.read() !== null } : orders);
const pops = createPops(ui.pops, { waved: !daily && store.get(WAVED) || [], onWave: keys => { if (!daily) store.set(WAVED, keys.length ? keys : null); } });
ui.setPops(popsShown); ui.setBattles(battlesShown);
const tools = createTools({
  looking: Boolean(visited),
  canvas, controls, figures3D, influence, ground, ui, play, covered, pick, tileAt, flyTo, showPlans,
  game: () => game, busy: () => busy, scaleOf: (f, scale) => { const entry = shown.get(f); if (entry) figures3D.set(entry.body, { scale }); },
  showLand: (on, tiles) => world.showLand(on ? LANDS.filter(l => game.isOpen(l)) : [], tiles),
  changed: () => changed(),
  onLooked: () => { if (game.learn('look')) { ui.refresh(game); save(); } },
  onPop: (x, y) => { const there = pops.tap(x, y); if (there) play('select'); return there; },
  onPerson: (x, y) => { const who = personAt(x, y); if (who) { play('select'); ui.showPerson(game, who); } return Boolean(who); },
  onMap: () => mapped, toLand: (x, y) => { const land = landFor(x, y); if (land) { play('select'); orders.onVisit(land); } },
  inView: ({ x, y }) => { if (mapped) return false; const p = toScreen(x - HALF, 0, y - HALF); return p.visible && !covered(p.x, p.y); },
});
let playing = false; // not at the title
function startPlay() {
  playing = true; sound.wake();
  ui.hideTitle();
  controls.autoRotate = false; flight = null;
  controls.enabled = true;
  resetCamera();
  if (daily) { game.finished || game.over ? endTown() : game.untouched && ui.showTown(daily, true); return; }
  game.guide?.step === 0 ? ui.showStory() : greet();
}
function showTitle(hasSave) {
  playing = false;
  tools.stop(); ui.closeBuild();
  controls.enabled = false;
  controls.autoRotate = !reducedMotion;
  ui.showTitle({ hasSave, onContinue: startPlay, onNew: (difficulty, start, old) => startNew({ difficulty, start, old }) });
}

tellSound();
const cameHome = !visited && !daily && game.passTime(Date.now()); // while nobody played
game.batch(() => sync(false));
ui.refresh(game);
findUrgent();
let resume = false; // back from a change of language: go on where the player was
try { resume = Boolean(sessionStorage.getItem(RESUME)); sessionStorage.removeItem(RESUME); } catch { /* private window */ }
if (!visited && !daily) findAlbum();
if (daily) save(); else if (cameHome) changed(); else if (shelf.read() !== null && worthKeeping()) save(); // since when the clock was looked at
resume || visited || daily ? startPlay() : showTitle(worthKeeping());
if (daily) { /* nothing else to open */ } else if (!visited) openLink(); else if (!loaded) visited.card || visited.missing ? ui.showMissing(leaveVisit) : ui.showBadLink(leaveVisit);
startOnline(game, worthKeeping);

// ---- What can be heard, see ambience.js
const ambience = createAmbience(sound, (x, z) => { const p = toScreen(x, 0, z); return p.x / innerWidth * 2 - 1; });
/** How much of what lies around a spot is water, 0 to 1. */
function seaAround(x, z) {
  const r = Math.min(9, earshot(distance()) * 0.8), at = [-1, -0.6, -0.2, 0.2, 0.6, 1];
  return at.reduce((n, i) => n + at.filter(j => !landAt(Math.round(x + i * r + HALF), Math.round(z + j * r + HALF))).length, 0) / 36;
}
function surroundings() {
  if (!playing || game.over) return null;
  const { x, z } = controls.target, figures = [];
  for (const [f, { still }] of shown) figures.push({ f, idle: still, ...spotOf(f) });
  return { x, z, far: distance(), mapped, town: !busy, dim: ui.isModal() ? 0.4 : 1, night: world.night, sea: seaAround(x, z), figures, air: world.air, strikes: world.strikes };
}
for (const e of ['pointerup', 'keydown', 'wheel']) addEventListener(e, () => { if (playing) sound.wake(); }, { passive: true });

// ---- How often to draw. Every picture costs battery and heat, so the full rate is only for when something big moves.
const SAVER_RATE = { moving: 30, looking: 20, behind: 10 }, FULL_RATE = HANDHELD ? { moving: 60, looking: 30, behind: 15 } : { moving: Infinity, looking: 60, behind: 30 }; // pictures a second
let saver, RATE;
function setSaver(on) { saver = on; RATE = on ? SAVER_RATE : FULL_RATE; world.setSaving(on); ui.setSaver(on); }
setSaver(store.get(SAVER) === true);
let awake = 0; // until when the player counts as busy with the map
const stir = () => { awake = performance.now() + 400; };
// Not for a mere tap: just then the graphics chip has a menu to draw.
for (const e of ['pointermove', 'wheel']) canvas.addEventListener(e, e2 => { if (e !== 'pointermove' || e2.buttons) stir(); }, { passive: true });
controls.addEventListener('change', () => { if (!controls.autoRotate) stir(); });
function rateNow(now) {
  if (resting) return RATE.looking;
  if (busy || flight || light || fading || growing.size || leaving.size || world.rising || now < awake) return RATE.moving;
  return ui.isModal() && !controls.autoRotate ? RATE.behind : RATE.looking;
}

const drift = new THREE.Vector3();
let last = performance.now(), due = 0;
/** Every picture goes through here. When none works any more, the player hears of it instead of looking at a world that stands still. */
const picture = steady(frame, () => { renderer.setAnimationLoop(null); trouble('The game can no longer draw your kingdom.', { stuck: true }); });
function frame(now) {
  if (ui.coversWorld()) return; // nothing to see: leave the whole machine to the menu
  const rate = rateNow(now), gap = 1000 / rate;
  due = Math.min(due, last + gap);
  if (now < due - 1.5) return;
  due = Math.max(due + gap, now);
  const dt = clampTo((now - last) / 1000, [0, 0.1]), t = now / 1000;
  last = now;
  controls.dampingFactor = 1 - 0.92 ** (dt * 120); // glides equally far and long at any rate
  controls.update(dt);
  const { target } = controls;
  if (flight) moveFlight(dt);
  if (light) moveLight(dt);
  moveDay(dt);
  battles.frame(dt);
  moveMap(dt); // also keeps the board in reach
  animateFigures(t, dt);
  tools.frame(dt);
  const { selected, planned } = tools;
  ambience.frame(now, selected, surroundings);
  if (selected) {
    const { x, z } = spotOf(selected), p = toScreen(x, 1.25, z);
    ui.moveFigureMenu(p.x, p.y);
  }
  if (planned) { const { x, z } = spotOf(planned), p = toScreen(x, 0, z), q = toScreen(x, 0, z + 0.5); ui.movePlacing(p.x, Math.max(p.y, q.y)); }
  pointAway(); notePrices();
  influence.update(t, dt);
  if (!mapped) onScreen(influence.labels, 0.9, l => ui.setLabels(apart(l)));
  outside = null;
  pops.frame(dt, { on: playing && !busy && !mapped && tools.idle && !ui.isModal() && !game.over, far: distance() > 21 });
  world.update(t, dt, target.x, target.z);
  if (tools.holding) world.liftMist();
  people.update(t, dt, { gone: goneOf, night: world.passing || resting || light ? world.night : 0, // nobody goes to bed only because it is evening
    season: game.season.id, x: target.x, z: target.z });
  figures3D.cull(camera); across.cull(camera);
  world.render(rate);
  if (resting && (resting.age += dt) > TWILIGHT + LINGER) { resting.frozen = true; setTimeout(freeze, 0); } // from in here three.js would ask for the next picture all the same
}
renderer.setAnimationLoop(picture);
let warned = false;
for (const kind of ['error', 'unhandledrejection']) addEventListener(kind, e => {
  if (warned || reloading || !ours(e, location.origin)) return;
  warned = true; ui.toast({ kind: 'trouble', text: 'Something went wrong here. If the game behaves strangely, load it again.' });
});
completeStyles().catch(() => {}); // without a connection the page is as old as the rest
