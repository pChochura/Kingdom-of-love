// Where the Town of the Day stands: which one belongs to a date, whether this page shows it, and what the browser keeps of it. Decided once, while the page loads, by its
// address, as a visit is (see visit.js). The town has a place of its own in the browser: while `town` is set, shelf.js writes nothing, so the player's kingdom cannot be touched.
import { TOWNS } from '../rules/daily/towns.js';
import { RESCUE_DAYS } from '../rules/daily/rescues.js';

const MARK = '#town=', KEPT = 'kingdom-of-love-town', ALBUM = 'kingdom-of-love-stamps';
/** So many stamps bring a keepsake. */
export const STAMPS = 7;
const get = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
const put = (key, value) => { try { const text = JSON.stringify(value); localStorage.setItem(key, text); return localStorage.getItem(key) === text; } catch { return false; } };

// ---- which town. A day begins at midnight where the player is, so it needs no server and no connection.
const two = n => String(n).padStart(2, '0');
export const today = (now = new Date()) => `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
/** Days since 1970 of a date as '2026-12-29', or null when there is no such date. */
function numberOf(id) {
  const at = typeof id === 'string' && /^\d{4}-\d\d-\d\d$/.test(id) ? Date.parse(id + 'T00:00:00Z') : NaN;
  return Number.isFinite(at) && new Date(at).toISOString().startsWith(id) ? at / 86400000 : null;
}
/** The town of a date, an empty field and a rescue by turns: { id, season, seed, start } and what towns.js or rescues.js says; null when there is no such date. */
export function townOn(id) {
  const n = numberOf(id);
  if (n === null) return null;
  const list = n % 2 ? RESCUE_DAYS : TOWNS, k = Math.floor(n / 2), { map, ...t } = list[(k % list.length + list.length) % list.length];
  return { id, ...t, start: { id: 'random', seed: map } };
}

// ---- the town in the browser: { id, save }
const kept = () => { const k = get(KEPT); return numberOf(k?.id) !== null && k.save ? k : null; };
/** How a town stood when it was left, not checked, or null. */
export const keptTown = id => { const k = kept(); return k?.id === id ? k.save : null; };
export const keepTown = (id, save) => put(KEPT, { id, save });
export const dropTown = () => { try { localStorage.removeItem(KEPT); } catch { /* private window */ } };

export const townAddress = id => MARK + id;
export const holdsTown = text => text.includes(MARK);
/** The town this page shows, or null: the one of today, or the one that was begun before midnight. */
export const town = (() => {
  const here = globalThis.location?.hash ?? ''; // the rules also run without a page
  if (!holdsTown(here)) return null;
  const id = here.slice(MARK.length);
  return id === today() || keptTown(id) ? townOn(id) : null;
})();

// ---- the album: { open, stamps: { date: { hearts, value } }, claimed }. open: whether this player gets to see the towns. claimed: keepsakes taken for stamps.
export function album() {
  const a = get(ALBUM), stamps = {};
  for (const [id, s] of Object.entries(a?.stamps && typeof a.stamps === 'object' ? a.stamps : {}))
    if (numberOf(id) !== null && [1, 2, 3].includes(s?.hearts) && Number.isFinite(s.value)) stamps[id] = { hearts: s.hearts, value: s.value };
  const count = Object.keys(stamps).length, claimed = Number.isInteger(a?.claimed) && a.claimed > 0 ? a.claimed : 0;
  return { open: a?.open === true, stamps, count, claimed, waiting: Math.max(0, Math.floor(count / STAMPS) - claimed) };
}
const write = ({ open, stamps, claimed }) => put(ALBUM, { open, stamps, claimed });
export const openAlbum = () => write({ ...album(), open: true });
/** Puts a finished town into the album; the better result stays. Returns { best, isNew, kept }. */
export function stamp(id, { hearts, value }) {
  const a = album(), was = a.stamps[id], better = !was || hearts > was.hearts || hearts === was.hearts && value > was.value, best = better ? { hearts, value } : was;
  return { best, isNew: !was, kept: better ? write({ ...a, stamps: { ...a.stamps, [id]: best } }) : true };
}
/** Notes that a keepsake was taken for seven stamps. */
export const claimed = () => { const a = album(); return a.waiting > 0 && write({ ...a, claimed: a.claimed + 1 }); };
