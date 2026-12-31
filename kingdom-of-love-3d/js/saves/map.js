// Which map this page begins with. main.js asks for this file before all others: whoever draws or counts land finds the right one there.
import { goodStart, useStart } from '../rules/land/lands.js';
import { town } from './town.js';
import { visited } from './visit.js';

const SAVE = 'kingdom-of-love';

/** The start of the kingdom this browser keeps, or of the one that is visited, or of the town of the day. Anything odd means the classic map; whether the rest can be read is up to Game. */
function kept() {
  if (town) return town.start;
  try { const { start } = visited ? visited.save : JSON.parse(localStorage.getItem(SAVE)); return goodStart(start) ? start : null; } catch { return null; }
}
useStart(kept());
