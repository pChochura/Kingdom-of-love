// Ways to other places: links, visits, the World Fair, the town of today, and kingdoms saved online.
import { settled } from '../online/online.js';
import { fairAddress, fairIdIn } from '../online/remote.js';
import { Game } from '../rules/game.js';
import { apart as aside } from '../rules/land/lands.js';
import { holdsTown, today, town as daily, townAddress } from '../saves/town.js';
import { holdsKingdom, holdsVisit, readLink, readVisit, visitAddress } from '../saves/transfer.js';
import { visited } from '../saves/visit.js';

/** Leaving for elsewhere, and coming home. */
export function addLinks(page) {
  const { play, again, isKept, worthKeeping } = page;

  /** Goes to the town of today. It has a map of its own, so the page loads anew; the kingdom here is saved already. */
  function visitTown() {
    if (page.busy) return;
    const go = () => again(false, townAddress(today()));
    worthKeeping() && !isKept() ? page.ui.askUnkept(() => page.ui.showMove(true), go) : go();
  }
  /** Takes in the kingdom of a link. Nothing is replaced before the player says so. */
  async function bring(text) {
    if (fairIdIn(text)) return visitFair(fairIdIn(text));
    if (holdsVisit(text)) return visit(text);
    let brought;
    try { const saved = await readLink(text); brought = aside(() => { const g = new Game(saved); g.passTime(Date.now()); return g; }); } catch { play('error'); return page.ui.showBadLink(); }
    page.ui.askBring(brought, worthKeeping() && page.game, () => page.settleIn({ save: brought }));
  }
  /** Goes to look around in the kingdom of a link. That one is built when the page loads, so it loads anew; the kingdom here is saved already. */
  async function visit(text) {
    try { Game.check((await readVisit(text)).save ?? {}); } catch { play('error'); return page.ui.showBadLink(); }
    if (page.busy) return;
    const go = () => again(false, visitAddress(text));
    worthKeeping() && !isKept() ? page.ui.askUnkept(() => page.ui.showMove(true), go) : go();
  }
  /** Goes to look around in a kingdom of the World Fair. */
  function visitFair(id) {
    if (page.busy) return;
    const go = () => again(false, fairAddress(id));
    !visited && worthKeeping() && !isKept() ? page.ui.askUnkept(() => page.ui.showMove(true), go) : go();
  }
  /** Goes on with a kingdom that was saved online. behind: an older state of it on this device. Returns whether it can be read. */
  function openOnline({ save, journal, name, ...entry }, behind) {
    let brought;
    try { brought = aside(() => { const g = new Game(save); g.passTime(Date.now()); return g; }); } catch { play('error'); return false; }
    page.settleIn({ save: brought, journal, name }, { then: () => settled(entry, behind) });
    return true;
  }
  /** Home again. The address decides where the page is, see visit.js. */
  const leaveVisit = () => again(false, '');
  /** A link that was opened. It leaves the address at once: after a refresh it would bring back the old day. */
  function openLink(changedHash) {
    const { href } = location;
    if (visited || daily || changedHash && holdsTown(href)) return location.reload();
    if (holdsTown(href)) return history.replaceState(null, '', location.pathname + location.search); // the town of another day
    if (!holdsKingdom(href) && !holdsVisit(href) && !fairIdIn(href)) return;
    history.replaceState(null, '', location.pathname + location.search);
    if (!page.busy) bring(href);
  }
  addEventListener('hashchange', () => openLink(true));

  Object.assign(page, { visitTown, bring, visitFair, openOnline, leaveVisit, openLink });
}
