// Between the title and the game.
import { reducedMotion } from './device.js';
import { town as daily } from '../saves/town.js';

/** Starting to play, and going back to the title. */
export function addTitle(page) {
  const { sound, controls, resetCamera, endTown, startNew, greet, ui, tools } = page;

  page.playing = false; // not at the title
  function startPlay() {
    page.playing = true; sound.wake();
    ui.hideTitle();
    controls.autoRotate = false; page.flight = null;
    controls.enabled = true;
    resetCamera();
    if (daily) { page.game.finished || page.game.over ? endTown() : page.game.untouched && ui.showTown(daily, true); return; }
    page.game.guide?.step === 0 ? ui.showStory() : greet();
  }
  function showTitle(hasSave) {
    page.playing = false;
    tools.stop(); ui.closeBuild();
    controls.enabled = false;
    controls.autoRotate = !reducedMotion;
    ui.showTitle({ hasSave, onContinue: startPlay, onNew: (difficulty, start, old) => startNew({ difficulty, start, old }) });
  }

  Object.assign(page, { startPlay, showTitle });
}
