// Looking around in the kingdom of somebody else. Whether this page does that is decided here and nowhere else, once, while it loads: by its address.
// Nothing about a visit is kept anywhere, so a reload stays there, and the way home is the address without it.
// While `visited` is set, shelf.js writes nothing, main.js hands the interface no orders, and tools.js only selects.
import { holdsVisit, readVisit } from './transfer.js';

async function arrive() {
  if (!holdsVisit(globalThis.location?.href ?? '')) return null; // the rules also run without a page
  try { return await readVisit(location.href); } catch { return { name: '', save: null }; }
}
/** null at home, else what is shown here: { name, save }. Nobody has checked it: the save is up to new Game(), the name to nameFrom() in shelf.js. A save that cannot be read is null. */
export const visited = await arrive();
