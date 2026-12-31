// The kingdom that is played on this page: loading it, saving it, and loading the page anew.
import * as shelf from '../saves/shelf.js';
import { playedOn } from '../online/online.js';
import { RESUME, store } from './store.js';
import { openTown } from '../rules/daily/rescue.js';
import { Game } from '../rules/game.js';
import { startNow } from '../rules/land/lands.js';
import { keepTown, keptTown, town as daily } from '../saves/town.js';
import { visited } from '../saves/visit.js';

/** The kingdom being played. */
export function addPlaying(page) {
  function loadGame() {
    if (daily) try { return openTown(daily, keptTown(daily.id)); } catch { return openTown(daily); }
    if (visited) try { const g = visited.save && new Game(visited.save); if (g) g.guide = null; return g; } catch { return null; } // the matchmaker has nothing to teach here
    const saved = shelf.read();
    if (!saved) return null;
    try { return new Game(saved); } catch { shelf.setAside(); return null; } // a new kingdom would write over it
  }
  const loaded = loadGame();
  page.game = loaded ?? new Game(null, undefined, 'normal', { id: 'classic', ...startNow(), old: undefined }); // the map of a save that cannot be read stays, but no old kingdom without its town
  page.busy = false;
  page.reloading = false; // reloading: the page is about to load anew
  page.unsaved = false; // the browser had no room for the last save
  /** Returns false when another tab went on with this kingdom: then the page loads anew, and nothing more of it may be written. */
  function save() {
    if (visited) return true;
    if (daily) { keepTown(daily.id, page.game); return true; }
    const how = shelf.write(page.game);
    if (how === 'overtaken') { again(page.playing); return false; }
    if (how === 'failed' && !page.unsaved && shelf.keeps()) page.ui.toast({ kind: 'unsaved', text: 'This browser has no room left to save your kingdom. Take it along as a link: Menu, Move to another browser.' });
    page.unsaved = how === 'failed';
    playedOn(page.game);
    return true;
  }
  /** Loads the page anew. on: go on playing at once instead of at the title. address: where to, when that changes. */
  function again(on, address) {
    try { sessionStorage.setItem(RESUME, on ? '1' : ''); } catch { /* then it starts at the title */ }
    page.playing = false; page.busy = page.reloading = true; // nothing more is noted for the kingdom that was played here
    page.ui.afterBack(() => {
      // The Back button leads out of a visit, but not into it again.
      if (address !== undefined) history[visited || daily ? 'replaceState' : 'pushState'](null, '', location.pathname + location.search + address);
      location.reload();
    });
  }
  /** Whether this browser really holds the kingdom as it is now. */
  const isKept = () => JSON.stringify(store.get('kingdom-of-love')) === JSON.stringify(page.game);
  const worthKeeping = () => !page.game.over && (page.game.day + page.game.figures.length > 2 || Boolean(page.game.old)); // whoever just retired goes on there

  Object.assign(page, { loaded, save, again, isKept, worthKeeping });
}
