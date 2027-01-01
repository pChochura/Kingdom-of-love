// The map: from far enough away only the islands are drawn, with their names. The town in the middle of the screen stays the longest, so that it can be seen whole from above.
import * as THREE from 'three';
import { clampTo } from './camera.js';
import { reducedMotion } from './device.js';
import { LANDS, landAt } from '../rules/game.js';
import { visited } from '../saves/visit.js';
import { HOME } from '../world/measures.js';

/** How far a spot of the scene is from the tiles of a land. */
const offLand = (l, { x, z }) => Math.hypot(Math.max(l.x - HOME - x, 0, x - (l.x + l.w - 1 - HOME)), Math.max(l.y - HOME - z, 0, z - (l.y + l.h - 1 - HOME)));

/** The map, and what goes and comes back on the way there. */
export function addMap(page) {
  const { play, camera, world, crowd, figures3D, across, controls, CLOSE, STEEP, toScreen, groundAt, drift, flyTo, distance, glide } = page;

  /** How far the camera may wander: over every land. */
  const reachOf = () => ({ x: [Math.min(...LANDS.map(l => l.x)) - HOME, Math.max(...LANDS.map(l => l.x + l.w - 1)) - HOME], z: [Math.min(...LANDS.map(l => l.y)) - HOME, Math.max(...LANDS.map(l => l.y + l.h - 1)) - HOME] });
  page.reach = reachOf();
  page.mapped = false; // whether the map is open
  const FADE = [CLOSE * 1.25, CLOSE * 1.6]; // between which distances the other towns go
  const gone = new Map(); // land -> how far its town is gone and it is wild again, 0 to 1
  const goneOf = land => gone.get(land) ?? 0;
  page.fading = false; // whether towns are on their way
  let centre = LANDS[0], hold = CLOSE * 2, others = 0; // centre: the land whose town stays, until the view is `hold` away; others: how far the rest is gone
  let farBefore = 0, outward = false; // the distance of the last picture, and whether the view moves away
  let before = null; // where the player looked before the button of the map was pressed: { x, z, far }
  const middleOfAll = () => ({ x: (page.reach.x[0] + page.reach.x[1]) / 2, z: (page.reach.z[0] + page.reach.z[1]) / 2 });
  /** From how far away these lands fit on the screen around a spot, seen the way the player looks now. */
  const eyeX = new THREE.Vector3(), eyeY = new THREE.Vector3(), eyeZ = new THREE.Vector3(), corner = new THREE.Vector3();
  function viewOver(lands, { x, z }) {
    const up = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 0.8, side = up * camera.aspect * 1.1; // the bars at the top and the bottom take more room than the sides
    camera.matrixWorld.extractBasis(eyeX, eyeY, eyeZ);
    let far = CLOSE;
    for (const l of lands) for (const cx of [l.x - 3, l.x + l.w + 2]) for (const cz of [l.y - 3, l.y + l.h + 2]) {
      corner.set(cx - HOME - x, 0, cz - HOME - z);
      far = Math.max(far, corner.dot(eyeZ) + Math.max(Math.abs(corner.dot(eyeX)) / side, Math.abs(corner.dot(eyeY)) / up));
    }
    return far;
  }
  const wholeView = () => viewOver(LANDS, middleOfAll());
  const closestLand = p => LANDS.reduce((a, b) => offLand(b, p) < offLand(a, p) ? b : a);
  /** Which town stays: the one in the middle of the screen. On the way out it is settled once it begins to go, or it would trade places with the next one as the view moves to the middle of all land. */
  function findCentre(far, whole) {
    const spot = page.flight?.to ?? controls.target, leaving = page.flight?.far ? page.flight.far() > far : outward && far > hold;
    if (!LANDS.includes(centre)) centre = LANDS[0];
    if (!leaving) { const l = closestLand(spot); if (offLand(l, spot) < 4) centre = l; }
    const middle = { x: centre.x + (centre.w - 1) / 2 - HOME, z: centre.y + (centre.h - 1) / 2 - HOME };
    hold = Math.max(FADE[1], Math.min(Math.max(CLOSE * 2.1, viewOver([centre], middle) * 1.3), whole * 0.72)); // well after all of it is on the screen, but the last quarter belongs to the map
  }
  /** Before every picture. Zooming out draws the view to the middle of all land, so that in the end everything is in it. */
  function moveMap(dt) {
    const far = distance(), whole = wholeView(), most = controls.maxDistance = Math.max(whole, page.flight ? far : 0), mid = middleOfAll();
    if (Math.abs(far - farBefore) > 0.01) outward = far > farBefore;
    farBefore = far; findCentre(far, whole);
    const out = clampTo((far - hold) / Math.max(1, most - hold), [0, 1]);
    const reach = k => page.reach[k].map(v => v + (mid[k] - v) * out), { target } = controls;
    drift.set(clampTo(target.x, reach('x')), 0, clampTo(target.z, reach('z'))).sub(target);
    target.add(drift); camera.position.add(drift);
    controls.maxPolarAngle = THREE.MathUtils.lerp(...STEEP, THREE.MathUtils.smoothstep(far, CLOSE, CLOSE * 1.6));
    controls.zoomSpeed = far > hold ? 2.5 : 1; controls.zoomToCursor = page.mapped && (!outward || far > hold); // towards the island under the pointer, but away from the one in the middle
    if (page.mapped ? far < CLOSE * 1.25 : far > CLOSE * 1.4) {
      page.mapped = !page.mapped;
      if (page.mapped) { if (page.tools.selected) page.tools.stop(); page.ui.setLabels([]); } else { before = null; page.ui.setNames([]); }
      page.ui.setMap(page.mapped);
    }
    // The towns go as the view moves away and come back as it returns, so the player can stop anywhere on the way. Never faster than in 0.9 seconds.
    const step = reducedMotion ? 1 : dt / 0.9, still = k => reducedMotion ? Math.round(k) : k, toward = (is, want) => is + clampTo(want - is, [-step, step]);
    const wild = still(THREE.MathUtils.smoothstep(far, ...FADE)), last = still(clampTo((far - hold) / (hold * 0.25), [0, 1]));
    let changed = others !== wild;
    others = toward(others, wild); page.fading = others !== wild;
    for (const l of LANDS) { const is = goneOf(l), want = l === centre ? Math.min(last, wild) : wild, k = toward(is, want); if (k !== want) page.fading = true; if (k !== is) { gone.set(l, k); changed = true; } }
    for (const l of gone.keys()) if (!LANDS.includes(l)) gone.delete(l);
    if (changed) showMapped();
    if (page.mapped) page.ui.setNames(names());
    page.ui.setHere(inView());
  }
  /** Draws every town as far as it is gone, see gone. of(land): something else instead, for a moment. */
  function showMapped(of = goneOf) {
    const at = (x, y) => of(landAt(x, y) ?? closestLand({ x: x - HOME, z: y - HOME })), k = of(centre);
    figures3D.recede(at); across.recede(at); world.setMapped(of, of === goneOf ? others : 0, k);
    crowd.visible = k < 0.5; crowd.position.y = -4 * k;
  }
  const isMine = l => l === LANDS[0] || page.game.isSettled(l) || Boolean(l.rival) && page.game.lands.includes(l.name);
  const seasonOn = l => isMine(l) ? page.game.seasonAt(l).id : '', wordsFor = l => l === LANDS[0] && visited ? 'First island' : l.name;
  /** The land that the view is on, as long as its own name is not on the map; null over open sea. */
  const inView = () => offLand(centre, controls.target) < 4 && (!page.mapped || goneOf(centre) <= 0.5) ? { land: centre, text: wordsFor(centre), season: seasonOn(centre) } : null;
  /** The names on the map: home, then the player's islands, the newest first, then all others. Where two would overlap the earlier one stays. */
  function names() {
    const [home, ...rest] = LANDS, own = rest.filter(isMine).reverse();
    return [home, ...own, ...rest.filter(l => !own.includes(l))].filter(l => (l !== centre || goneOf(l) > 0.5) && world.centreOf(l)).map(l => {
      const { x, front } = world.centreOf(l), p = toScreen(x, 0, front); // along the shore, so that the land can be seen
      return { land: l, text: wordsFor(l), kind: l === home ? 'home' : isMine(l) ? 'mine' : 'other', season: seasonOn(l), x: p.x, y: p.y, visible: p.visible };
    }).filter(n => n.visible);
  }
  /** The island that a tap beside the names means: the nearest one. */
  function landFor(x, y) {
    const p = groundAt(x, y), best = p && closestLand(p);
    return best && offLand(best, p) < distance() * 0.04 ? best : null;
  }
  /** Opens the map, or goes back to where the player was. */
  function toggleMap() {
    if (page.busy) return;
    play('select');
    if (page.mapped) { if (!before) return flyTo(0, 0); const { x, z, far } = before; return glide(x, z, () => far); }
    const { x, z } = middleOfAll();
    before = { x: controls.target.x, z: controls.target.z, far: Math.min(distance(), CLOSE) };
    glide(x, z, wholeView);
  }

  Object.assign(page, { reachOf, goneOf, moveMap, showMapped, isMine, landFor, toggleMap });
}
