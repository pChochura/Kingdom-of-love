// After every change to the kingdom: what is drawn, saved and told, and how a kingdom ends.
import * as shelf from '../saves/shelf.js';
import { newsSound } from './sound.js';
import { GUIDED, store } from './store.js';
import { RANKS } from '../rules/game.js';
import { album, claimed, openAlbum, stamp, town as daily } from '../saves/town.js';

/** What follows from a change. */
export function addChanges(page) {
  const { play, save, sync, findUrgent } = page;

  /** report: the morning news after a night; without one, the player just did something. */
  function changed({ report } = {}) {
    if (page.game.guide && !page.game.taught && !store.get(GUIDED)) store.set(GUIDED, true); // she has shown it all
    page.game.batch(() => { sync(); page.ui.refresh(page.game); }); // both ask much of the same, and in a large kingdom every answer is dear
    if (!save()) return;
    page.tools.refresh();
    page.game.batch(findUrgent);
    const events = page.game.takeEvents();
    if (daily && (page.game.finished || page.game.over)) return endTown();
    if (events.some(e => e.kind === 'won')) openAlbum();
    if (report) page.ui.showReport(report, events); else events.forEach(e => page.ui.toast(e));
    const news = newsSound(events), won = events.some(e => e.kind === 'won'), wonders = events.some(e => e.kind === 'wonders');
    if (news && !won && !wonders && !page.game.over) play(news, report ? 0 : 0.4);
    if (won) end(true, wonders ? finale : undefined); else if (wonders && !page.game.over) finale();
    if (page.game.over) end(false);
  }
  function end(won, then = () => {}) {
    page.tools.stop();
    play(won ? 'won' : 'lost', 0.3);
    page.ui.showEnd({ won, game: page.game, onNew: (difficulty, start, old) => page.startNew({ difficulty, start, old }), onContinue: then });
  }
  /** All seven wonders stand. */
  function finale() { page.tools.stop(); play('won', 0.3); page.ui.showFinale(page.game); }
  /** A town of the day is over: into the album with it. */
  function endTown() {
    const { finished } = page.game;
    page.tools.stop();
    play(finished ? 'won' : 'lost', 0.3);
    page.ui.showTownEnd(page.game, finished ? stamp(daily.id, page.game.standing) : null);
  }
  /** A keepsake for seven stamps. The kingdom is saved with it first: a stamp must not be used up for nothing. Returns its type, or null. */
  function takeStampGift() {
    if (page.busy || !album().waiting || shelf.overtaken()) { play('error'); return null; }
    const type = page.game.takeStampGift();
    play('upgrade'); changed();
    if (!page.unsaved) claimed();
    return type;
  }
  /** Whoever once ruled a Kingdom of Love gets to see the towns of the day, also in a kingdom begun later. */
  function findAlbum() {
    if (album().open) return;
    const early = RANKS.filter(r => !r.win).map(r => r.name);
    if (page.game.won || page.game.old || shelf.list().some(k => k.rank && !early.includes(k.rank))) openAlbum();
  }
  /** After an order from a dialog: shows what came of it. */
  function act(worked) { if (!worked) return play('error'); play('upgrade'); changed(); }

  Object.assign(page, { changed, end, endTown, takeStampGift, findAlbum, act });
}
