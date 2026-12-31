// Every picture: how often one is drawn, and what moves in it.
import { clampTo } from './camera.js';
import { apart } from './pointing.js';
import { SAVER, store } from './store.js';
import { steady } from '../trouble.js';
import { HANDHELD } from '../world/kit.js';
import { spotOf } from '../world/models/all.js';

/** The pictures, one after another. */
export function addFrames(page) {
  const { canvas, renderer, camera, world, figures3D, across, influence, people, controls, toScreen, onScreen, moveFlight, distance, goneOf, moveMap, leaving,
    growing, animateFigures, battles, notePrices, pointAway, TWILIGHT, LINGER, moveLight, freeze, moveDay, trouble, ui, pops, tools, ambience,
    surroundings } = page;

  const SAVER_RATE = { moving: 30, looking: 20, behind: 10 }, FULL_RATE = HANDHELD ? { moving: 60, looking: 30, behind: 15 } : { moving: Infinity, looking: 60, behind: 30 }; // pictures a second
  page.saver = false; // whether fewer pictures are drawn
  let RATE;
  function setSaver(on) { page.saver = on; RATE = on ? SAVER_RATE : FULL_RATE; world.setSaving(on); ui.setSaver(on); }
  setSaver(store.get(SAVER) === true);
  let awake = 0; // until when the player counts as busy with the map
  const stir = () => { awake = performance.now() + 400; };
  // Not for a mere tap: just then the graphics chip has a menu to draw.
  for (const e of ['pointermove', 'wheel']) canvas.addEventListener(e, e2 => { if (e !== 'pointermove' || e2.buttons) stir(); }, { passive: true });
  controls.addEventListener('change', () => { if (!controls.autoRotate) stir(); });
  function rateNow(now) {
    if (page.resting) return RATE.looking;
    if (page.busy || page.flight || page.light || page.fading || growing.size || leaving.size || world.rising || now < awake) return RATE.moving;
    return ui.isModal() && !controls.autoRotate ? RATE.behind : RATE.looking;
  }
  page.last = performance.now(); // when the last picture was drawn
  let due = 0;
  /** Every picture goes through here. When none works any more, the player hears of it instead of looking at a world that stands still. */
  const picture = steady(frame, () => { renderer.setAnimationLoop(null); trouble('The game can no longer draw your kingdom.', { stuck: true }); });
  function frame(now) {
    if (ui.coversWorld()) return; // nothing to see: leave the whole machine to the menu
    const rate = rateNow(now), gap = 1000 / rate;
    due = Math.min(due, page.last + gap);
    if (now < due - 1.5) return;
    due = Math.max(due + gap, now);
    const dt = clampTo((now - page.last) / 1000, [0, 0.1]), t = now / 1000;
    page.last = now;
    controls.dampingFactor = 1 - 0.92 ** (dt * 120); // glides equally far and long at any rate
    controls.update(dt);
    const { target } = controls;
    if (page.flight) moveFlight(dt);
    if (page.light) moveLight(dt);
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
    if (!page.mapped) onScreen(influence.labels, 0.9, l => ui.setLabels(apart(l)));
    page.outside = null;
    pops.frame(dt, { on: page.playing && !page.busy && !page.mapped && tools.idle && !ui.isModal() && !page.game.over, far: distance() > 21 });
    world.update(t, dt, target.x, target.z);
    if (tools.holding) world.liftMist();
    people.update(t, dt, { gone: goneOf, night: world.passing || page.resting || page.light ? world.night : 0, // nobody goes to bed only because it is evening
      season: page.game.season.id, x: target.x, z: target.z });
    figures3D.cull(camera); across.cull(camera);
    world.render(rate);
    if (page.resting && (page.resting.age += dt) > TWILIGHT + LINGER) { page.resting.frozen = true; setTimeout(freeze, 0); } // from in here three.js would ask for the next picture all the same
  }
  renderer.setAnimationLoop(picture);

  Object.assign(page, { setSaver, picture });
}
