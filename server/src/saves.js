// Looks at a save from outside. Whether it keeps the rules is up to Game.check in the game, which every visitor's game asks again before it shows a kingdom.
// What the lists show about a kingdom is counted here, with the game's own tables, and never taken from the sender.
import { TYPES, roomIn } from '../../kingdom-of-love-3d/js/rules/kingdom.js';
import { codeOf, goodStart, landsFor, seedOf, STARTS } from '../../kingdom-of-love-3d/js/rules/land/lands.js';
import { bad } from './http.js';

export const LONGEST_SAVE = 256 * 1024, LONGEST_JOURNAL = 64 * 1024; // bytes
const LONGEST_NAME = 40; // as in the game
const MOST_FIGURES = 5000;

const whole = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;
const sizeOf = text => new TextEncoder().encode(text).length;
/** The text of something that came as JSON, when it is not too long. */
export function textOf(value, most, code) {
  let text;
  try { text = JSON.stringify(value); } catch { throw bad(code, 'This is nested too deeply.'); }
  if (sizeOf(text) > most) throw bad(code, `This is longer than ${most} bytes.`);
  return text;
}

/** The start of a kingdom as one word: the id of the map, or the code of a random one. */
const startOf = start => !start ? 'classic' : start.id === 'random' ? codeOf(start.seed) : start.id;
/** The same from what somebody typed, or null. */
export const startFrom = text => STARTS.some(s => s.id === text && s.id !== 'random') ? text : seedOf(text) === null ? null : codeOf(seedOf(text));

/** Checks the outline of a save. Returns { text, facts: { day, people, islands, start } }. */
export function readSave(s) {
  const ok = test => { if (!test) throw bad('bad_save', 'This is not a kingdom this server can read.'); };
  ok(s && typeof s === 'object' && !Array.isArray(s) && whole(s.version, 2, 99) && typeof s.difficulty === 'string' && s.difficulty.length <= 20 && whole(s.day, 1, 1e9));
  ok(goodStart(s.start) && Array.isArray(s.figures) && whole(s.figures.length, 1, MOST_FIGURES));
  const rivals = new Set(landsFor(s.start).lands.filter(l => l.rival).map(l => `${l.landing.x},${l.landing.y}`));
  let people = 0, islands = 0;
  for (const f of s.figures) {
    ok(f && typeof f.type === 'string' && /^\w{1,40}$/.test(f.type) && whole(f.x, -1000, 1000) && whole(f.y, -1000, 1000) && whole(f.level, 1, 100) && (f.lodgers === undefined || whole(f.lodgers, 1, 1000)));
    if (Object.hasOwn(TYPES, f.type)) people += roomIn(f);
    if (f.type === 'Landing' && !rivals.has(`${f.x},${f.y}`)) islands++;
  }
  return { text: textOf(s, LONGEST_SAVE, 'bad_save'), facts: { day: s.day, people, islands, start: startOf(s.start) } };
}

const HIDDEN = /[\p{Cc}\p{Co}\p{Zl}\p{Zp}]|(?!\u200d)\p{Cf}/u; // control letters and those that turn or hide text; emoji need the joiner
const plain = name => typeof name === 'string' ? name.toWellFormed().normalize('NFC').trim() : '';
/** The name everybody will see, exactly as it was sent but for spaces around it. */
export function readName(name) {
  const text = plain(name);
  if (!text || text.length > LONGEST_NAME || HIDDEN.test(text) || /\p{M}{4}/u.test(text) || /:\/\/|www\./i.test(text)) throw bad('bad_name', `A name has 1 to ${LONGEST_NAME} letters, and no links.`);
  return text;
}
/** The name of a kingdom only its owner sees: may be empty, and an odd one is no reason to refuse the kingdom. */
export const privateName = name => plain(name).replace(new RegExp(HIDDEN, 'gu'), '').slice(0, LONGEST_NAME).toWellFormed();
