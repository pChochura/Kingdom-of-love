// Behind the loading card: everything is drawn once, so that nothing is compiled during play.
import { language, tr } from '../language/lang.js';
import { TYPES } from '../rules/game.js';
import { lookOf } from '../world/models/all.js';
import { photograph } from '../world/thumbnails.js';

/** Photographs all there is and draws it once. */
export function addWarmUp(page) {
  const { world, figures3D, across, people, ground, resize, resetCamera, show, showPlans, discard, battles, redraw } = page;

  const thumbnails = photograph();
  resize();
  resetCamera();
  document.documentElement.lang = language; document.title = tr('Kingdom of Love');
  addEventListener('resize', () => { resize(); figures3D.recull(); across.recull(); redraw(); });
  // Draw one of everything, by day and by night, while the loading card is up: nothing is compiled during play.
  const samples = Object.keys(TYPES).map((type, i) => ({ type, x: i % 5 + 5, y: Math.floor(i / 5) + 6, level: 1 })).map(f => show(f, lookOf(f, page.game)));
  ground.sample();
  showPlans([{ type: 'House', x: 7, y: 7, level: 1 }]);
  figures3D.update(0, 0);
  people.warm(); battles.warm();
  world.warmUp();
  samples.forEach(discard); battles.rest();
  ground.clear();
  showPlans([]);

  Object.assign(page, { thumbnails });
}
