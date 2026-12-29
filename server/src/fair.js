// The World Fair: kingdoms that everybody can look at.
import { bad, missing, Problem } from './http.js';
import { countToday } from './limits.js';
import { weekOf } from './calendar.js';
import { bytesOf, readPicture } from './pictures.js';
import { readName, readSave, startFrom } from './saves.js';
import { fromBase64url, hash, newId, toBase64url } from './secrets.js';
import { deviceKey, sharer } from './who.js';

const PAGE = 24, MOST_SHARED = 20; // of one device or account
export const REASONS = ['name', 'picture', 'other'];

export const CARD = 'k.id, k.name, k.day, k.people, k.islands, k.start, k.theme, k.flowers, k.hidden, k.created, k.changed';
const time = ms => new Date(ms).toISOString();
/** What everybody sees of a kingdom. picture: where it is, without the address of the server. */
export const cardOf = k => ({ id: k.id, name: k.name, day: k.day, people: k.people, islands: k.islands, start: k.start, theme: k.theme, flowers: k.flowers, picture: `/v1/fair/kingdoms/${k.id}/picture?v=${k.changed}`, created: time(k.created), changed: time(k.changed) });

// ---- looking around
const ORDERS = { new: ['created', 'id'], flowers: ['flowers', 'created', 'id'] };
const markOf = values => toBase64url(new TextEncoder().encode(JSON.stringify(values)));
function readMark(text, order) {
  try {
    const values = JSON.parse(new TextDecoder().decode(fromBase64url(text)));
    if (Array.isArray(values) && values.length === order.length && values.every((v, i) => order[i] === 'id' ? typeof v === 'string' : Number.isSafeInteger(v))) return values;
  } catch { /* below */ }
  throw bad('bad_page', 'There is no such page.');
}
/** A page of kingdoms: { kingdoms, next: the mark of the next page or null }. */
export async function list({ db, url }) {
  const ask = url.searchParams, order = Object.hasOwn(ORDERS, ask.get('sort') ?? 'new') && ORDERS[ask.get('sort') ?? 'new'];
  if (!order) throw bad('bad_sort', 'Sort by new or flowers.');
  const where = ['k.hidden = 0'], values = [], only = (sql, ...v) => { where.push(sql); values.push(...v); };
  if (ask.has('theme')) only('k.theme = ?', ask.get('theme').slice(0, 10));
  if (ask.has('start')) { const start = startFrom(ask.get('start')); if (!start) throw bad('bad_start', 'There is no such map.'); only('k.start = ?', start); }
  if (ask.has('after')) only(`(${order.map(c => `k.${c}`)}) < (${order.map(() => '?')})`, ...readMark(ask.get('after'), order));
  const rows = await db.all(`SELECT ${CARD} FROM kingdoms k WHERE ${where.join(' AND ')} ORDER BY ${order.map(c => `k.${c} DESC`)} LIMIT ${PAGE + 1}`, ...values);
  const page = rows.slice(0, PAGE);
  return { kingdoms: page.map(cardOf), next: rows.length > PAGE ? markOf(order.map(c => page.at(-1)[c])) : null };
}
/** One kingdom with its save, to walk around in. */
export async function visit({ db, params }) {
  const k = await db.first(`SELECT ${CARD}, c.save FROM kingdoms k JOIN contents c ON c.kingdom = k.id WHERE k.id = ? AND k.hidden = 0`, params.id);
  if (!k) throw missing();
  return { ...cardOf(k), save: JSON.parse(k.save) };
}
export async function picture({ db, params }) {
  const c = await db.first('SELECT c.type, c.picture FROM contents c JOIN kingdoms k ON k.id = c.kingdom WHERE k.id = ? AND k.hidden = 0', params.id);
  if (!c) throw missing();
  return { type: c.type, bytes: bytesOf(c.picture) };
}

// ---- one's own
/** A kingdom can be made for the theme of the week as long as the week lasts. */
function readTheme(theme, now) {
  if (theme === null || theme === undefined) return null;
  if (theme !== weekOf(now).id) throw bad('theme_over', 'This is not the theme of the week.');
  return theme;
}
export async function mine(call) {
  const { column, value } = await sharer(call);
  return { kingdoms: (await call.db.all(`SELECT ${CARD} FROM kingdoms k WHERE k.${column} = ? ORDER BY k.created DESC, k.id`, value)).map(k => ({ ...cardOf(k), hidden: k.hidden === 1 })) };
}
export async function publish(call, body) {
  const { db, now } = call, owner = await sharer(call);
  const name = readName(body.name), { text, facts } = readSave(body.save), { type, base64 } = readPicture(body.picture), theme = readTheme(body.theme, now), id = newId();
  await countToday(call, 'publish');
  const [made] = await db.batch([
    [`INSERT INTO kingdoms (id, ${owner.column}, name, day, people, islands, start, theme, created, changed) SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
      WHERE (SELECT count(*) FROM kingdoms WHERE ${owner.column} = ?) < ${MOST_SHARED} RETURNING *`, id, owner.value, name, facts.day, facts.people, facts.islands, facts.start, theme, now, now, owner.value],
    ['INSERT INTO contents (kingdom, save, type, picture) SELECT id, ?, ?, ? FROM kingdoms WHERE id = ?', text, type, base64, id],
  ]);
  if (!made.length) throw new Problem(409, 'full', `At most ${MOST_SHARED} kingdoms can be shared. Remove one first.`);
  return cardOf(made[0]);
}
/** Changes what is in the body and leaves the rest. Flowers, reports and whether it is hidden stay. */
export async function change(call, body) {
  const { db, now, params } = call, owner = await sharer(call), set = { changed: now }, content = {};
  if (body.name !== undefined) set.name = readName(body.name);
  if (body.save !== undefined) { const { text, facts } = readSave(body.save); content.save = text; Object.assign(set, facts); }
  if (body.picture !== undefined) { const { type, base64 } = readPicture(body.picture); Object.assign(content, { type, picture: base64 }); }
  if (body.theme !== undefined) set.theme = readTheme(body.theme, now);
  // The names of the columns are written above, never by the sender.
  const update = columns => Object.keys(columns).map(c => `${c} = ?`).join(', '), its = `id = ? AND ${owner.column} = ?`;
  const [changed] = await db.batch([
    [`UPDATE kingdoms SET ${update(set)} WHERE ${its} RETURNING *`, ...Object.values(set), params.id, owner.value],
    ...Object.keys(content).length ? [[`UPDATE contents SET ${update(content)} WHERE kingdom = (SELECT id FROM kingdoms WHERE ${its})`, ...Object.values(content), params.id, owner.value]] : [],
  ]);
  if (!changed.length) throw missing();
  return { ...cardOf(changed[0]), hidden: changed[0].hidden === 1 };
}
export async function remove(call) {
  const owner = await sharer(call);
  if (!await call.db.first(`DELETE FROM kingdoms WHERE id = ? AND ${owner.column} = ? RETURNING id`, call.params.id, owner.value)) throw missing();
}

// ---- flowers and reports
/** One bouquet for each kingdom and device: giving it again changes nothing. */
export async function bouquet(call, given) {
  const { db, params } = call, giver = await hash(`bouquet ${params.id} ${deviceKey(call)}`);
  if (given) await countToday(call, 'bouquet');
  const [, found] = await db.batch([
    given ? ['INSERT INTO bouquets (kingdom, giver) SELECT id, ? FROM kingdoms WHERE id = ? AND hidden = 0 ON CONFLICT DO NOTHING', giver, params.id] : ['DELETE FROM bouquets WHERE giver = ? AND kingdom = ?', giver, params.id],
    ['SELECT flowers FROM kingdoms WHERE id = ? AND hidden = 0', params.id],
  ]);
  if (!found.length) throw missing();
  return { flowers: found[0].flowers, given };
}
/** Tells the owner of the game. There is no room for words, so that nobody writes about anybody. */
export async function report(call, { reason }) {
  const { db, params, now } = call, key = deviceKey(call);
  if (!REASONS.includes(reason)) throw bad('bad_reason', `The reason is one of: ${REASONS.join(', ')}.`);
  await countToday(call, 'report');
  if (!await db.first('SELECT id FROM kingdoms WHERE id = ? AND hidden = 0', params.id)) throw missing();
  await db.all('INSERT INTO reports (kingdom, reporter, reason, created) SELECT id, ?, ?, ? FROM kingdoms WHERE id = ? ON CONFLICT (kingdom, reporter) DO UPDATE SET reason = excluded.reason', await hash(`report ${params.id} ${key}`), reason, now, params.id);
}
