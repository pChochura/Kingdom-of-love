// How often one address may do something. The database throws away what has run out, see tidy() in supabase/migrations.
import { Problem } from './http.js';
import { keyedHash } from './secrets.js';

const MINUTE = 60000, DAY = 86400000;
/** What one address may do. Many players can share an address, so these are generous. */
const A_MINUTE = { read: 300, write: 30 };
const A_DAY = { publish: 40, bouquet: 300, report: 30, signin: 100 };

const tooMany = seconds => new Problem(429, 'too_many', 'That was too much at once. Try again later.', {}, { 'Retry-After': String(seconds) });

/** The address as it is counted. Whoever has one IPv6 address has a whole block of them, so those count by their first half. */
export function placeOf(address) {
  if (!address.includes(':')) return address;
  const [head, tail] = address.toLowerCase().split('::'), front = head ? head.split(':') : [], back = tail ? tail.split(':') : [];
  const all = tail === undefined ? front : [...front, ...Array(Math.max(0, 8 - front.length - back.length)).fill('0'), ...back];
  return all.slice(0, 4).map(g => g.replace(/^0+(?=.)/, '')).join(':');
}

/** Counts something that an address does, and says no when it is too much. The address itself is not stored, and what is stored goes soon after the time is over. */
async function count({ db, env, address, now }, what, most, time) {
  const n = Math.floor(now / time), ends = (n + 1) * time, key = await keyedHash(env.ADDRESS_KEY, `${time} ${n} ${what} ${placeOf(address)}`);
  const { used } = await db.first('INSERT INTO quotas (key, used, expires) VALUES (?, 1, ?) ON CONFLICT (key) DO UPDATE SET used = quotas.used + 1 RETURNING used', key, ends);
  if (used > most) throw tooMany(Math.ceil((ends - now) / 1000));
}
/** Every call counts in its minute. */
export const slowDown = call => { const kind = call.request.method === 'GET' ? 'read' : 'write'; return count(call, kind, A_MINUTE[kind], MINUTE); };
/** Some deeds count in the day too. */
export const countToday = (call, deed) => count(call, deed, A_DAY[deed], DAY);
