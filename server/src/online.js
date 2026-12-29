// Kingdoms saved online. Each has a version that goes up by one with every change. Whoever changes one says which version they had; when that is not the
// newest, another device went on in between, and what came in is kept as a kingdom of its own. Nothing is ever written over.
import { bad, missing, Problem } from './http.js';
import { LONGEST_JOURNAL, privateName, readSave, textOf } from './saves.js';
import { hash, newId } from './secrets.js';
import { player } from './who.js';

const MOST_SAVED = 30;
const FIELDS = 'id, version, name, day, people, islands, start, retired, copy_of, created, changed';
const entryOf = s => ({ id: s.id, version: s.version, name: s.name, day: s.day, people: s.people, islands: s.islands, start: s.start, retired: s.retired === 1, copyOf: s.copy_of, created: new Date(s.created).toISOString(), changed: new Date(s.changed).toISOString() });
const isVersion = n => Number.isInteger(n) && n > 0 && n < 1e9;

/** body: { name, save, journal, retired }, as the shelf of the game keeps them. */
async function read(body) {
  const { text, facts } = readSave(body.save), name = privateName(body.name), retired = Number(body.retired === true), journal = body.journal ?? [];
  if (!Array.isArray(journal)) throw bad('bad_journal', 'The journal has to be a list.');
  const content = `{"save":${text},"journal":${textOf(journal, LONGEST_JOURNAL, 'bad_journal')}}`;
  return { name, ...facts, retired, content, digest: await hash(JSON.stringify([name, retired, content])) };
}
/** A new entry, unless the same one is there already because a call was sent twice. */
async function add({ db, now }, account, s, copyOf = null) {
  const id = newId();
  const [made, twin] = await db.batch([
    [`INSERT INTO saves (id, account, version, name, day, people, islands, start, retired, digest, copy_of, created, changed, content) SELECT ?1, ?2, 1, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?11, ?12
      WHERE (SELECT count(*) FROM saves WHERE account = ?2) < ${MOST_SAVED} AND NOT EXISTS (SELECT 1 FROM saves WHERE account = ?2 AND digest = ?9 AND copy_of IS NOT DISTINCT FROM ?10) RETURNING ${FIELDS}`,
    id, account, s.name, s.day, s.people, s.islands, s.start, s.retired, s.digest, copyOf, now, s.content],
    [`SELECT ${FIELDS} FROM saves WHERE account = ? AND digest = ? AND copy_of IS NOT DISTINCT FROM ? LIMIT 1`, account, s.digest, copyOf],
  ]);
  const entry = made[0] ?? twin[0];
  if (!entry) throw new Problem(409, 'full', `At most ${MOST_SAVED} kingdoms can be saved. Remove one first.`);
  return entryOf(entry);
}

export async function listSaves(call) { return { kingdoms: (await call.db.all(`SELECT ${FIELDS} FROM saves WHERE account = ? ORDER BY changed DESC, id`, (await player(call)).id)).map(entryOf) }; }
export async function openSave(call) {
  const s = await call.db.first(`SELECT ${FIELDS}, content FROM saves WHERE id = ? AND account = ?`, call.params.id, (await player(call)).id);
  if (!s) throw missing();
  return { ...entryOf(s), ...JSON.parse(s.content) };
}
export async function addSave(call, body) { return add(call, (await player(call)).id, await read(body)); }
/** body.version: the one this device had. */
export async function changeSave(call, body) {
  const { db, now, params } = call, { id: account } = await player(call);
  if (!isVersion(body.version)) throw bad('bad_version', 'Say which version this device had.');
  const s = await read(body);
  const [changed, there] = await db.batch([
    [`UPDATE saves SET version = version + 1, name = ?, day = ?, people = ?, islands = ?, start = ?, retired = ?, digest = ?, changed = ?, content = ? WHERE id = ? AND account = ? AND version = ? RETURNING ${FIELDS}`,
      s.name, s.day, s.people, s.islands, s.start, s.retired, s.digest, now, s.content, params.id, account, body.version],
    [`SELECT ${FIELDS}, digest FROM saves WHERE id = ? AND account = ?`, params.id, account],
  ]);
  if (changed.length) return entryOf(changed[0]);
  if (!there.length) throw missing();
  if (there[0].digest === s.digest) return entryOf(there[0]); // this very call came before, and its answer got lost
  throw new Problem(409, 'conflict', 'Another device played on. Both kingdoms are kept.', { current: entryOf(there[0]), kept: await add(call, account, s, params.id) });
}
/** Removes one, but not when another device went on with it. */
export async function removeSave(call) {
  const { db, params, url } = call, { id: account } = await player(call), version = Number(url.searchParams.get('version'));
  if (!isVersion(version)) throw bad('bad_version', 'Say which version this device had.');
  const [gone, there] = await db.batch([
    ['DELETE FROM saves WHERE id = ? AND account = ? AND version = ? RETURNING id', params.id, account, version],
    [`SELECT ${FIELDS} FROM saves WHERE id = ? AND account = ?`, params.id, account],
  ]);
  if (gone.length) return;
  if (!there.length) throw missing();
  throw new Problem(409, 'conflict', 'Another device played on, so nothing was removed.', { current: entryOf(there[0]) });
}
