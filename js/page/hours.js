// The light of the day, see world/pace.js, and what happened while the player was away.
import * as shelf from '../saves/shelf.js';
import { PACE, store } from './store.js';
import { town as daily } from '../saves/town.js';
import { visited } from '../saves/visit.js';
import { createPace } from '../world/pace.js';

const AWAY = 3 * 3600e3;

/** The hours here and outside. */
export function addHours(page) {
  const { sound, world, save, again, battles, changed, redraw } = page;

  const pace = createPace(store.get(PACE), daily ? null : page.game?.day);
  const keepPace = () => { if (!visited && !daily) store.set(PACE, pace.state); };
  function moveDay(dt) {
    if (visited || page.busy || page.resting || page.light) return;
    if (page.playing && !page.game.over && !page.game.finished) pace.pass(dt);
    world.setHour(pace.hour);
  }
  addEventListener('pagehide', keepPace);
  page.left = shelf.seen(); // when the player went away; asked before anything is saved again
  /** A word of welcome after some hours. When the kingdom was played last stands in the browser, not in the save. */
  function greet() {
    if (visited || daily) return;
    const seen = page.left;
    page.left = null; shelf.see();
    if (seen && Date.now() - seen >= AWAY && !page.game.over && !page.ui.isModal()) page.ui.showWelcome(page.game);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { keepPace(); battles.skip(); sound.hush(); if (page.playing) shelf.see(); return; }
    if (!page.busy && shelf.overtaken()) return again(page.playing);
    redraw();
    if (!page.playing) return;
    sound.wake();
    if (page.busy) return;
    page.left = shelf.seen();
    passTime(); greet();
  });
  /** Tells the rules the time outside: the ship of a long journey also comes home while nobody plays. */
  function passTime() {
    if (page.busy || page.resting || page.game.over || visited || daily) return;
    if (page.game.passTime(Date.now())) changed(); else if (page.game.voyages.some(v => v.kind === 'journey')) save(); // since when it was looked at
  }

  Object.assign(page, { pace, keepPace, moveDay, greet, passTime });
}
