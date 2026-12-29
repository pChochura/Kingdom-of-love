// Signing in and out, and deleting an account.
import { revoke } from './apple.js';
import { bad, Problem } from './http.js';
import { subjectOf } from './identity.js';
import { countToday } from './limits.js';
import { hash, isToken, newId, newToken } from './secrets.js';
import { player, SESSION_TIME } from './who.js';

const NONCE_TIME = 600000, MOST_SESSIONS = 20;

/** Begins a sign-in. nonce goes to Google or Apple and comes back inside their token; proof stays in the game. So a token that somebody else got hold of is of no use. */
export async function begin(call) {
  await countToday(call, 'signin');
  const proof = newToken(), nonce = await hash(proof);
  await call.db.all('INSERT INTO nonces (nonce, expires) VALUES (?, ?)', nonce, call.now + NONCE_TIME);
  return { nonce, proof };
}
/** Ends it, and makes the account if there is none. body: { provider, token, proof }. */
export async function signIn(call, { provider, token, proof }) {
  const { db, now } = call;
  if (!isToken(proof)) throw bad('bad_proof', 'This sign-in did not begin here.');
  const nonce = await hash(proof), subject = await subjectOf(provider, token, nonce, call);
  // Taking it away and looking whether it was there is one step, so it works once.
  if (!await db.first('DELETE FROM nonces WHERE nonce = ? AND expires > ? RETURNING nonce', nonce, now)) throw new Problem(401, 'bad_token', 'This sign-in took too long. Try again.');
  const session = newToken(), key = await hash(session), its = '(SELECT id FROM accounts WHERE provider = ? AND subject = ?)';
  const [made] = await db.batch([
    ['INSERT INTO accounts (id, provider, subject, created) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING RETURNING id', newId(), provider, subject, now],
    [`INSERT INTO sessions (token, account, expires) VALUES (?, ${its}, ?)`, key, provider, subject, now + SESSION_TIME],
    [`DELETE FROM sessions WHERE account = ${its} AND token NOT IN (SELECT token FROM sessions WHERE account = ${its} ORDER BY token = ? DESC, expires DESC LIMIT ${MOST_SESSIONS})`, provider, subject, provider, subject, key],
  ]);
  return { session, fresh: made.length > 0 };
}
export async function about(call) {
  const { id, provider, created } = await player(call);
  const { shared, saved } = await call.db.first('SELECT (SELECT count(*) FROM kingdoms WHERE account = ?1) AS shared, (SELECT count(*) FROM saves WHERE account = ?1) AS saved', id);
  return { provider, created: new Date(created).toISOString(), shared, saved };
}
export async function signOut(call) { await call.db.all('DELETE FROM sessions WHERE token = ?', (await player(call)).token); }
export async function signOutEverywhere(call) { await call.db.all('DELETE FROM sessions WHERE account = ?', (await player(call)).id); }

/** What a device shared belongs to the account from now on. */
export async function claim(call, { device }) {
  const { id } = await player(call);
  if (!isToken(device)) throw bad('bad_device', 'This is not the key of a device.');
  return { moved: (await call.db.all('UPDATE kingdoms SET account = ?, device = NULL WHERE device = ? RETURNING id', id, await hash(device))).length };
}
/** Removes the account; the database removes everything that belongs to it in the same step. */
export async function close(call, { apple }) {
  const { id, provider } = await player(call);
  await call.db.all('DELETE FROM accounts WHERE id = ?', id);
  return { appleRevoked: provider === 'apple' ? await revoke(apple, call.env) : null };
}
