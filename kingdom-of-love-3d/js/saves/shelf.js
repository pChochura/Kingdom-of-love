// Every kingdom of this browser. The one being played stands under the old key, as it always did; the others wait on the shelf, each under a key of its own.
// Nothing here ever deletes a kingdom by itself: a kingdom is written to the shelf and read back before another one takes its place.
import { Game, RANKS } from '../rules/game.js';
import { apart } from '../rules/land/lands.js';
import { visited } from './visit.js';
import { town } from './town.js';

const SAVE = 'kingdom-of-love', JOURNAL = 'kingdom-of-love-journal', SHELF = 'kingdom-of-love-shelf-';
const NOW = 'kingdom-of-love-now', SEEN = 'kingdom-of-love-seen'; // { id, name } of the kingdom being played, and when it was played last
const SPARE = 150000, LONGEST_NAME = 40; // letters that must stay free, so that the kingdom being played can always be saved

const away = Boolean(visited || town); // the page shows something else than the player's kingdom: that one stays as it is
const raw = key => { try { return localStorage.getItem(key); } catch { return null; } };
const parsed = text => { try { return JSON.parse(text); } catch { return null; } };
const drop = key => { if (!away) try { localStorage.removeItem(key); } catch { /* private window */ } };
/** Writes and reads back. When there is no room the browser leaves what was there. On a visit and in the town of the day nothing is written at all. */
const put = (key, text) => { if (away) return false; try { localStorage.setItem(key, text); return localStorage.getItem(key) === text; } catch { return false; } };
const roomy = () => { const ok = put(SHELF + 'room', ' '.repeat(SPARE)); drop(SHELF + 'room'); return ok; };
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const nameFrom = name => typeof name === 'string' ? name.trim().slice(0, LONGEST_NAME) : '';
/** Throws when a save cannot be played. */
const gameOf = save => Game.check(save);

/** Whether this browser keeps anything at all; one that is only full does. */
export const keeps = () => { if (put(SHELF + 'room', '1')) { drop(SHELF + 'room'); return true; } try { return localStorage.length > 0; } catch { return false; } };
export const readable = save => { try { gameOf(save); return true; } catch { return false; } };

// ---- the kingdom being played
let known = null; // the save as this page read or wrote it last
/** The save as it is kept, not checked. What is not even JSON comes back as its text. */
export function read() { known = raw(SAVE); return known === null ? null : parsed(known) ?? known; }
/** Whether another tab went on since: what this page knows is old then, and must not be written over it. */
export const overtaken = () => { const there = raw(SAVE); return !away && there !== null && there !== known; };
/** Saves the kingdom being played; a lost one is not kept. Returns 'saved', 'overtaken' or 'failed'. */
export function write(game) {
  if (overtaken()) return 'overtaken';
  if (game.over) { drop(SAVE); drop(NOW); known = null; return 'saved'; }
  const text = JSON.stringify(game);
  if (!put(SAVE, text)) return 'failed';
  known = text; see();
  return 'saved';
}
/** The id and the name of the kingdom being played. */
export function playing() {
  const now = parsed(raw(NOW));
  if (typeof now?.id === 'string' && now.id) return { id: now.id, name: nameFrom(now.name) };
  const fresh = { id: newId(), name: '' };
  put(NOW, JSON.stringify(fresh));
  return fresh;
}
/** The journal of the kingdom being played. */
export const journalNow = () => { const j = parsed(raw(JOURNAL)); return Array.isArray(j) ? j : []; };
export const see = () => { put(SEEN, String(Date.now())); };
/** When the kingdom was played last, or null. */
export const seen = () => { const at = Number(raw(SEEN)); return at > 0 ? at : null; };

// ---- the shelf
const keysOf = () => { try { return Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)).filter(k => k?.startsWith(SHELF) && k !== SHELF + 'room'); } catch { return []; } };
const entryOf = id => { const e = parsed(raw(SHELF + id)); return e && typeof e === 'object' && e.save ? e : null; };
function factsOf(save) {
  // The length of a year and the names of the ranks belong to its map.
  try { return apart(() => { const g = new Game(save); return { difficulty: g.difficulty, start: save.start ?? null, year: g.year, day: g.day, people: g.population, rank: RANKS[g.rank].name }; }); } catch { return { day: null }; }
}
const hopeless = new Set(); // ids of what this page has looked at again in vain
/** What could not be read when it came to the shelf may be readable today, in a newer version of the game: then it is noted, and it is a kingdom like any other. */
function lookAgain(id, e) {
  if (e.day > 0 || hopeless.has(id)) return e;
  const text = JSON.stringify(e), facts = factsOf(e.save);
  if (!(facts.day > 0)) { hopeless.add(id); return e; }
  const found = { ...JSON.parse(text), ...facts };
  put(SHELF + id, JSON.stringify(found));
  return found;
}
const count = n => Number.isFinite(n) ? n : 0;
/** What stands on the shelf, played last first: [{ id, name, difficulty, start, year, day, people, rank, retired, picture, at, damaged }]. damaged: it cannot be read, but it is not thrown away. */
export function list() {
  return keysOf().map(key => {
    const id = key.slice(SHELF.length), there = entryOf(id);
    if (!there) return { id, name: '', at: 0, picture: '', damaged: true };
    const e = lookAgain(id, there);
    return {
      id, name: nameFrom(e.name), difficulty: String(e.difficulty ?? ''), start: e.start ?? null, year: count(e.year), day: count(e.day), people: count(e.people), rank: typeof e.rank === 'string' ? e.rank : '',
      retired: e.retired === true, picture: typeof e.picture === 'string' && e.picture.startsWith('data:image/') ? e.picture : '', at: count(e.at), damaged: !(e.day > 0),
    };
  }).sort((a, b) => b.at - a.at);
}
/** Puts a kingdom on the shelf. Returns its id, or null when there is no room: then the shelf is as it was. spare: whether room for saving must be left. */
export function keep(save, { picture = '', journal = [], retired = false, id = newId(), name = '', at = Date.now(), spare = true } = {}) {
  const facts = factsOf(save);
  if (entryOf(id)?.day > (facts.day ?? 0)) id = newId(); // never an older state over a newer one
  const key = SHELF + id, before = raw(key);
  for (const p of picture ? [picture, ''] : ['']) // the picture is the first thing to do without
    if (put(key, JSON.stringify({ id, name: nameFrom(name), ...facts, retired, picture: p, at, save, journal })) && (!spare || roomy())) return id;
  if (raw(key) !== before) before === null ? drop(key) : put(key, before);
  return null;
}
/** A kingdom from the shelf with all that belongs to it: { id, name, at, retired, save, journal }, or null. It stays there until remove(). */
export function take(id) {
  const e = entryOf(id);
  return e && { id, name: nameFrom(e.name), at: count(e.at) || null, retired: e.retired === true, save: e.save, journal: Array.isArray(e.journal) ? e.journal : [] };
}
/** The save of a kingdom that cannot be read, just as it is kept, so that somebody can find out why. When not even its place on the shelf can be read, all the text that stands there. */
export const unread = id => entryOf(id)?.save ?? raw(SHELF + id);
/** Names a kingdom, on the shelf or being played. */
export function rename(id, name) {
  if (id === playing().id) return put(NOW, JSON.stringify({ id, name: nameFrom(name) }));
  const e = entryOf(id);
  return Boolean(e) && put(SHELF + id, JSON.stringify({ ...e, name: nameFrom(name) }));
}
export const remove = id => drop(SHELF + id);

/** The kingdom being played goes to the shelf, when there is one worth keeping. Returns its id, '' for none, null when there is no room. */
function shelve({ picture, retired, spare }) {
  const text = raw(SAVE), save = parsed(text) ?? text;
  if (text === null || save.day + save.figures?.length <= 2 && !save.old) return ''; // nothing was done in it yet
  return keep(save, { ...playing(), picture, retired, spare, journal: parsed(raw(JOURNAL)) ?? [], at: seen() ?? Date.now() });
}
/** A save this game cannot read makes room for a new one, but is kept. */
export function setAside() { if (shelve({})) { drop(SAVE); drop(NOW); known = null; } }
/**
 * Another kingdom takes the place of the one being played, which goes to the shelf. next: { save, journal, id, name, at }. Returns whether it worked; if not, nothing has changed.
 * The page has to be loaded again after that.
 */
export function swap({ save, journal = [], id = newId(), name = '', at = null }, { picture, retired, spare = true } = {}) {
  const old = raw(SAVE), now = raw(NOW), mine = shelve({ picture, retired, spare }), text = JSON.stringify(save);
  if (mine === null) return false;
  drop(NOW); // before the save: under the id of the old one the new one could later write over it
  if (!put(SAVE, text)) {
    if (raw(SAVE) !== old && old !== null) put(SAVE, old);
    if (now) put(NOW, now);
    if (mine && raw(SAVE) === old) remove(mine);
    return false;
  }
  put(NOW, JSON.stringify({ id, name })); put(JOURNAL, JSON.stringify(journal));
  at ? put(SEEN, String(at)) : drop(SEEN);
  return true;
}
/** Swaps a kingdom from the shelf with the one being played. */
export function open(id, picture) {
  const next = take(id);
  if (!next || !readable(next.save) || !swap(next, { picture, spare: false })) return false; // what leaves the shelf makes the room
  remove(id);
  return true;
}
