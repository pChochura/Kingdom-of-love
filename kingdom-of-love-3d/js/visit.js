// Looking around in the kingdom of somebody else. Whether this page does that is decided here and nowhere else, once, while it loads: by its address.
// Nothing about a visit is kept anywhere, so a reload stays there, and the way home is the address without it.
// While `visited` is set, shelf.js writes nothing, main.js hands the interface no orders, and tools.js only selects.
import { holdsVisit, readVisit } from './transfer.js';
import { fairIdIn, fairKingdom } from './remote.js';

/** Whether an address leads to the test battles of Warlord, see trial.js. */
export const holdsTrial = text => text.endsWith('#battle');

async function arrive() {
  const here = globalThis.location?.href ?? '', id = fairIdIn(here); // the rules also run without a page
  if (holdsTrial(here)) return { name: '', save: null, trial: true };
  if (id) try { return await fairKingdom(id); } catch (e) { return { name: '', save: null, missing: e.code === 'not_found' ? 'gone' : 'away' }; }
  if (!holdsVisit(here)) return null;
  try { return await readVisit(location.href); } catch { return { name: '', save: null }; }
}
/** null at home, else what is shown here: { name, save }, for the test battles of Warlord only trial: true, and from the World Fair also its card, or why it is missing: 'gone' or 'away'. Nobody has checked it: the save is up to new Game(), the name to nameFrom() in shelf.js. A save that cannot be read is null. */
export const visited = await arrive();
