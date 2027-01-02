// Pictures of towns and islands for pages, reports and friends.
import * as THREE from 'three';
import * as shelf from '../saves/shelf.js';
import { tr } from '../language/lang.js';
import { clampTo } from './camera.js';
import { LANDS, SIZE } from '../rules/game.js';
import { EXAMPLES, withExample } from '../rules/examples.js';
import { ALWAYS, landOf, landsFor } from '../rules/land/lands.js';
import { visitLinkFor } from '../saves/transfer.js';
import { drawCard, factsOf } from '../ui/pages/share.js';

/** Pictures drawn with the scene. */
export function addPictures(page) {
  const { canvas, renderer, camera, world, figures3D, across, resize, showMapped } = page;

  /** The town on a canvas of its own, 1.6 times as wide as high. What is on the screen stays: both are drawn before anything is shown. */
  function townView(width, { x = 0, z = 0.5, far = 19, yaw = 0 } = {}) {
    const at = camera.position.clone(), turn = camera.quaternion.clone(), view = document.createElement('canvas');
    const draw = () => { camera.updateProjectionMatrix(); figures3D.cull(camera); across.cull(camera); world.render(); };
    view.width = width; view.height = width / 1.6;
    try {
      showMapped(() => 0);
      camera.aspect = 1.6; camera.position.set(Math.sin(yaw) * 0.74, 0.67, Math.cos(yaw) * 0.74).multiplyScalar(far).add(new THREE.Vector3(x, 0, z)); camera.lookAt(x, 0, z);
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
    page.tools.stop();
    try {
      renderer.setPixelRatio(1); renderer.setSize(1200, 750, false); world.resize(1200, 750);
      world.update(page.last / 1000, 0, 0, 0); // light and shadows over the town, wherever the player looks
      return use(townView(1200, { far: 19 * clampTo(LANDS[0].size / SIZE, [0.8, 1.3]) }));
    } catch (e) { console.warn('No picture of the kingdom.', e); return ''; } finally { resize(); world.render(); }
  }
  /** What others get to see: { image, link }. */
  function toShow() {
    const { name } = shelf.playing(), link = visitLinkFor(page.game, name);
    return { image: largeView(view => drawCard(view, name || tr(page.game.title), factsOf(page.game))), link };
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

  const drawn = new Map(), KEPT = 4; // example and view -> its picture; a phone has little room for them
  /** View n of an example in "How to play": { image: canvas, labels, type, money, love }, or null when it cannot be drawn. See rules/examples.js. */
  function exampleView(id, n) {
    const key = `${id} ${n}`, example = EXAMPLES[id];
    if (!drawn.has(key)) {
      try {
        const made = withExample(example, example.views[n], town => ({ ...world.townPicture(town, 960, 600, example.measure === 'love'), type: town.focus.type, money: town.money, love: town.love }));
        if (drawn.size >= KEPT) drawn.delete(drawn.keys().next().value);
        drawn.set(key, made);
      } catch (e) { console.warn('No picture of this example.', e); return null; } finally { world.render(); }
    }
    return drawn.get(key);
  }

  Object.assign(page, { exampleView, townView, postcard, largeView, toShow, viewOf, islandView });
}
