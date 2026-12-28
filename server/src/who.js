// Who is calling. A device has a secret key it made itself, a player who signed in has a session, the owner of the game has a secret.
import { Problem } from './http.js';
import { hash, isToken, same } from './secrets.js';

export const SESSION_TIME = 180 * 86400000;
const nobody = (code, message) => new Problem(401, code, message);

function shown(request, kind) {
  const [, word, secret] = /^(\w+) (\S{1,200})$/.exec(request.headers.get('Authorization') ?? '') ?? [];
  return word === kind ? secret : null;
}
/** The key of the device that calls. */
export function deviceKey({ request }) {
  const key = shown(request, 'Device');
  if (!isToken(key)) throw nobody('no_device', 'This needs the key of the device.');
  return key;
}
/** The player who signed in: { id, provider, subject, created, token }. A session that is used goes on. */
export async function player({ request, db, now }) {
  const secret = shown(request, 'Session'), token = isToken(secret) && await hash(secret);
  const found = token && await db.first('SELECT a.id, a.provider, a.subject, a.created, s.expires FROM sessions s JOIN accounts a ON a.id = s.account WHERE s.token = ? AND s.expires > ?', token, now);
  if (!found) throw nobody('no_session', 'Sign in again.');
  if (found.expires < now + SESSION_TIME / 2) await db.all('UPDATE sessions SET expires = ? WHERE token = ?', now + SESSION_TIME, token);
  return { ...found, token };
}
/** Whose kingdoms at the fair these are: { column, value } for SQL. column is one of two words from here, never from outside. */
export async function sharer(call) {
  if (shown(call.request, 'Session')) return { column: 'account', value: (await player(call)).id };
  return { column: 'device', value: await hash(deviceKey(call)) };
}
/** Lets only the owner of the game through. */
export async function onlyOwner({ request, env }) {
  const secret = shown(request, 'Admin');
  if (!(env.ADMIN_SECRET?.length >= 32) || !secret || !await same(secret, env.ADMIN_SECRET)) throw nobody('no_admin', 'This is for the owner of the game.');
}
