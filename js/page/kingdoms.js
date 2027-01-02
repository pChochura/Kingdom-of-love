// Another kingdom instead of this one: a new one, or one from the shelf.
import * as shelf from '../saves/shelf.js';
import { tx } from '../language/lang.js';
import { GUIDED, store } from './store.js';
import { Game, labelOf } from '../rules/game.js';
import { apart as aside, sameStart, startNow } from '../rules/land/lands.js';
import { portraitOf, purseOf } from '../rules/old.js';

/** Changing kingdoms. */
export function addKingdoms(page) {
  const { play, save, again, worthKeeping, swapGame, end } = page;

  /** How a kingdom looks today, for the save of the next one. id: of the one being played, or of one on the shelf. */
  function pastOf(id) {
    const now = shelf.playing(), k = id === now.id ? null : shelf.take(id);
    return k ? aside(() => portraitOf(new Game(k.save), k.name)) : id === now.id ? portraitOf(page.game, now.name) : null;
  }
  /** The only way a new kingdom begins. The one being played goes to the shelf. old: the id of the kingdom that lies across the sea, or null. retired: the one being played is left for good. */
  function startNew({ difficulty, start, old = null, retired = false } = {}) {
    if (page.busy) return;
    if (shelf.overtaken()) return again(false);
    let save, journal = [];
    try {
      const past = old && pastOf(old);
      if (old && !past) throw new Error('No such kingdom');
      save = JSON.parse(JSON.stringify(aside(() => past ? new Game(null, undefined, difficulty, { id: 'classic', ...start, old: true }, past) : new Game(null, undefined, difficulty, start))));
      if (!past && !store.get(GUIDED)) save.guide = { step: 0, told: [] };
      if (past) journal = [{ day: 1, season: 'Spring', money: 0, love: 0, population: 0, lines: [{ kind: 'friends', tone: 'good', weight: 2, text: tx`${past.name || 'Old Kingdom'} gives you $${purseOf(past.people)} for the beginning and an heirloom: ${labelOf(past.gift)}. It waits in the build menu.` }] }];
    } catch { play('error'); return page.ui.showUnreadable(() => page.game.over && end(false)); }
    settleIn({ save, journal }, { retired });
  }
  /** Another kingdom takes the place of the one being played. Every map is built when the page loads, so it loads anew; only islands of the open sea come and go during play, see world.syncLands(). then: what else to note when it worked. */
  function settleIn(next, { retired = false, then } = {}) {
    if (page.busy) return;
    if (shelf.overtaken()) return again(false);
    page.tools.stop();
    if (page.unsaved) save(); // the shelf takes what is saved
    if (shelf.keeps()) {
      if (!page.unsaved && shelf.swap(next, { picture: page.postcard(), retired })) { then?.(); return again(true); }
      return page.ui.showFull(worthKeeping() ? page.game : null, () => page.game.over && end(false));
    }
    // A private window: nothing would be left after loading anew.
    if (!sameStart(next.save.start, startNow())) return page.ui.showNotKept();
    const enter = () => { swapGame(new Game(JSON.parse(JSON.stringify(next.save)))); page.ui.clearJournal(); save(); page.startPlay(); };
    worthKeeping() ? page.ui.askUnkept(() => page.ui.showMove(true), enter) : enter();
  }
  /** Opens a kingdom from the shelf. */
  function openKingdom(id, close) {
    if (page.busy) return;
    if (shelf.overtaken()) return again(false);
    page.tools.stop();
    if (page.unsaved) save();
    if (page.unsaved || !shelf.open(id, page.postcard())) return page.ui.showUnreadable();
    close(); again(true);
  }

  Object.assign(page, { startNew, settleIn, openKingdom });
}
