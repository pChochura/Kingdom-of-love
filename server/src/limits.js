// How often one address may do something, and throwing away what has run out.
import { Problem } from './http.js';
import { keyedHash } from './secrets.js';

const DAY = 86400000;
/** What one address may do in a day. Many players can share an address, so these are generous. */
const A_DAY = { publish: 40, bouquet: 300, report: 30, signin: 100 };

const tooMany = seconds => new Problem(429, 'too_many', 'That was too much at once. Try again later.', {}, { 'Retry-After': String(seconds) });

/** The address as it is counted. Whoever has one IPv6 address has a whole block of them, so those count by their first half. */
export function placeOf(address) {
  if (!address.includes(':')) return address;
  const [head, tail] = address.toLowerCase().split('::'), front = head ? head.split(':') : [], back = tail ? tail.split(':') : [];
  const all = tail === undefined ? front : [...front, ...Array(Math.max(0, 8 - front.length - back.length)).fill('0'), ...back];
  return all.slice(0, 4).map(g => g.replace(/^0+(?=.)/, '')).join(':');
}

/** Counts a call in the minute; the provider keeps this count in memory only. */
export async function slowDown({ request, allowed, address }) {
  if (!await allowed(request.method === 'GET' ? 'READS' : 'WRITES', placeOf(address))) throw tooMany(60);
}
/** Counts a deed in the day. The address itself is not stored, and what is stored goes when the day is over. */
export async function countToday({ db, env, address, now }, deed) {
  const day = Math.floor(now / DAY), key = await keyedHash(env.ADDRESS_KEY, `${day} ${deed} ${placeOf(address)}`);
  const { used } = await db.first('INSERT INTO quotas (key, used, expires) VALUES (?, 1, ?) ON CONFLICT (key) DO UPDATE SET used = used + 1 RETURNING used', key, (day + 1) * DAY);
  if (used > A_DAY[deed]) throw tooMany(Math.ceil(((day + 1) * DAY - now) / 1000));
}

/** Runs every hour. */
export const tidy = (db, now = Date.now()) => db.batch(['quotas', 'nonces', 'sessions'].map(table => [`DELETE FROM ${table} WHERE expires <= ?`, now]));
