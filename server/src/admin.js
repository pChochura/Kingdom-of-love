// What the owner of the game does: looks at reports, hides or removes kingdoms.
import { bad, missing } from './http.js';
import { CARD, cardOf, REASONS } from './fair.js';

const full = k => ({ ...cardOf(k), hidden: k.hidden === 1, reports: Object.fromEntries(REASONS.map(r => [r, k[`r_${r}`]])) });
const COUNTS = REASONS.map(r => `count(*) FILTER (WHERE r.reason = '${r}') AS r_${r}`).join(', ');

/** Kingdoms with reports, most reports first, 50 at most: those that are still to be seen, or those that are hidden already. */
export async function reports({ db, url }) {
  const hidden = url.searchParams.get('hidden') === 'true';
  const rows = hidden
    ? await db.all(`SELECT ${CARD}, ${COUNTS} FROM kingdoms k LEFT JOIN reports r ON r.kingdom = k.id WHERE k.hidden = 1 GROUP BY k.id ORDER BY k.changed DESC LIMIT 50`)
    : await db.all(`SELECT ${CARD}, ${COUNTS} FROM reports r JOIN kingdoms k ON k.id = r.kingdom WHERE k.hidden = 0 GROUP BY k.id ORDER BY count(*) DESC, k.id LIMIT 50`);
  return { kingdoms: rows.map(full) };
}
/** Everything about one kingdom, hidden or not. Its picture comes along, because hidden ones have no address. */
export async function look({ db, params }) {
  const k = await db.first(`SELECT ${CARD}, ${COUNTS}, c.save, c.type, c.picture FROM kingdoms k JOIN contents c ON c.kingdom = k.id LEFT JOIN reports r ON r.kingdom = k.id WHERE k.id = ? GROUP BY k.id, c.kingdom`, params.id);
  if (!k) throw missing();
  return { ...full(k), picture: `data:${k.type};base64,${k.picture}`, save: JSON.parse(k.save) };
}
export async function hide({ db, params }, { hidden }) {
  if (typeof hidden !== 'boolean') throw bad('bad_choice', 'hidden is true or false.');
  if (!await db.first('UPDATE kingdoms SET hidden = ? WHERE id = ? RETURNING id', Number(hidden), params.id)) throw missing();
}
export async function erase({ db, params }) { if (!await db.first('DELETE FROM kingdoms WHERE id = ? RETURNING id', params.id)) throw missing(); }
/** There was nothing wrong with it. */
export const dismiss = ({ db, params }) => db.all('DELETE FROM reports WHERE kingdom = ?', params.id);
