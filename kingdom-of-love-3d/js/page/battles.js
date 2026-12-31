// Battles: decided at night, acted out in the morning.
import { BATTLES, store } from './store.js';
import { landAt } from '../rules/game.js';
import { createBattles } from '../world/battle/battles.js';

/** The scenes of battles. */
export function addBattles(page) {
  const { play, camera, world, crowd, people, controls, kingdoms, sync } = page;

  page.battlesShown = store.get(BATTLES) ?? true;
  const battles = createBattles({
    scene: crowd, world, people, camera, controls, play, ui: { showBattle: o => page.ui.showBattle(o) },
    figures: land => kingdoms().flatMap(k => k.figures).filter(f => landAt(f.x, f.y) === land),
    release: () => sync(),
    flash: view => { world.update(page.last / 1000, 0, view.x, view.z); return page.townView(640, view); },
  });
  /** One of last night's battles that was only told. */
  async function watchBattle(facts) {
    if (page.busy || page.resting || page.game.over) return;
    page.busy = true;
    try { page.tools.stop(); page.ui.closeBuild(); page.ui.setBusy(true); battles.prepare(facts); await battles.run(); } catch (error) { console.error(error); battles.drop(); page.game.batch(() => sync()); } finally { if (!page.reloading) { page.busy = false; page.ui.setBusy(false); } }
  }

  Object.assign(page, { battles, watchBattle });
}
