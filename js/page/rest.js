// Rest: the town falls asleep, and after a while nothing is drawn at all, so that the phone cools down.
import * as shelf from '../saves/shelf.js';
import { reducedMotion } from './device.js';

/** Falling asleep and waking up. */
export function addRest(page) {
  const { sound, canvas, renderer, world, controls, flyTo, isAway, save, again, isKept } = page;

  const TWILIGHT = 3, LINGER = 5; // seconds until it is dark, and that the lights may still flicker
  page.light = null; // on its way: { from, to, age, time }
  page.resting = null; // { age }, frozen: nothing is drawn any more
  /** Where the evening begins now: in the morning the light finds its own way there, see leaveDay() in sky/day.js. */
  const dusk = () => world.moment > 0.5 ? 0 : world.moment;
  function rest() {
    if (page.busy || page.game.over) return;
    page.tools.stop(); page.ui.closeBuild(); save(); sound.hush(TWILIGHT);
    if (!page.playing) return; // another tab has gone on, and this page loads anew
    page.playing = false; page.left = Date.now();
    controls.enabled = false;
    if (isAway() || page.mapped) flyTo(0, 0);
    page.resting = { age: 0, frozen: false };
    page.light = { from: dusk(), to: 0.5, age: 0, time: reducedMotion ? 0 : TWILIGHT };
    page.ui.showRest(isKept());
  }
  function wake() {
    const from = page.light?.time ? page.light.from + (page.light.to - page.light.from) * page.light.age / page.light.time : 0.5; // woken in the twilight, the sun goes back
    page.light = { from, to: from < 0.32 || dusk() ? dusk() : world.moment || 1, age: 0, time: reducedMotion ? 0 : 1.6 };
    const { frozen } = page.resting;
    page.resting = null; page.playing = true; sound.wake();
    controls.enabled = true;
    if (frozen) { page.last = performance.now(); renderer.setAnimationLoop(page.picture); }
    if (shelf.overtaken()) return again(true);
    page.passTime(); page.greet();
  }
  function moveLight(dt) {
    page.light.age = Math.min(page.light.time, page.light.age + dt);
    const { from, to, age, time } = page.light, k = time ? age / time : 1;
    if (k === 1) page.light = null;
    world.setTime(k === 1 && to === 1 ? 0 : from + (to - from) * k);
  }
  const freeze = () => { if (page.resting?.frozen) renderer.setAnimationLoop(null); };
  /** The sleeping picture once more, after something took it from the screen. */
  const redraw = () => { if (page.resting?.frozen) world.render(); };
  canvas.addEventListener('webglcontextrestored', () => setTimeout(redraw, 0));

  Object.assign(page, { TWILIGHT, LINGER, rest, wake, moveLight, freeze, redraw });
}
