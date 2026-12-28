// Whether a token really comes from Google or Apple, was made for this game and for this sign-in.
// https://developers.google.com/identity/gsi/web/guides/verify-google-id-token
// https://developer.apple.com/documentation/signinwithapple/verifying-a-user
import { bad, Problem } from './http.js';
import { fromBase64url } from './secrets.js';

const PROVIDERS = {
  google: { issuers: ['https://accounts.google.com', 'accounts.google.com'], keys: 'https://www.googleapis.com/oauth2/v3/certs', clients: 'GOOGLE_CLIENT_IDS' },
  apple: { issuers: ['https://appleid.apple.com'], keys: 'https://appleid.apple.com/auth/keys', clients: 'APPLE_CLIENT_IDS' },
};
const KEYS_LAST = 3600000, ASK_AGAIN = 60000, SKEW = 60; // the clocks of two servers may differ by a minute

const cache = new Map(); // address -> { at, keys }
/** The published key with this id. Keys change now and then, so an unknown one is looked up again, but not at every false token. */
async function keyWith(id, address) {
  const known = cache.get(address), age = Date.now() - (known?.at ?? -Infinity), found = known?.keys.find(k => k.kid === id);
  if (found && age < KEYS_LAST || known && age < ASK_AGAIN) return found;
  try {
    const answer = await fetch(address, { signal: AbortSignal.timeout(5000) });
    if (!answer.ok) throw new Error('No keys');
    const { keys } = await answer.json();
    if (!Array.isArray(keys)) throw new Error('No keys');
    cache.set(address, { at: Date.now(), keys });
    return keys.find(k => k.kid === id);
  } catch { throw new Problem(503, 'provider_away', 'Google or Apple cannot be reached. Try again later.'); }
}

export const clientsOf = (provider, env) => (env[PROVIDERS[provider].clients] ?? '').split(',').map(c => c.trim()).filter(Boolean);

/** Returns the subject: who this is to the provider. nonce: the one this sign-in began with. Throws when anything is not right. */
export async function subjectOf(provider, token, nonce, { env, now }) {
  if (!Object.hasOwn(PROVIDERS, provider)) throw bad('bad_provider', 'Sign in with google or apple.');
  const { issuers, keys } = PROVIDERS[provider], clients = clientsOf(provider, env), wrong = () => new Problem(401, 'bad_token', 'This sign-in is not valid. Try again.');
  if (!clients.length) throw new Problem(503, 'not_set_up', 'Signing in this way is not set up yet.');
  if (typeof token !== 'string' || token.length > 5000 || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token)) throw wrong();
  const [head, body, signature] = token.split('.'), read = part => JSON.parse(new TextDecoder().decode(fromBase64url(part)));
  let header, claims, sign;
  try { header = read(head); claims = read(body); sign = fromBase64url(signature); } catch { throw wrong(); }
  // The token does not choose how it is checked: both sign with RS256 only.
  if (header?.alg !== 'RS256' || typeof header.kid !== 'string' || !claims || typeof claims !== 'object') throw wrong();
  const jwk = await keyWith(header.kid, keys);
  if (jwk?.kty !== 'RSA') throw wrong();
  const key = await crypto.subtle.importKey('jwk', { kty: 'RSA', n: jwk.n, e: jwk.e }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  if (!await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, sign, new TextEncoder().encode(`${head}.${body}`))) throw wrong();
  const seconds = now / 1000;
  if (!issuers.includes(claims.iss) || !clients.includes(claims.aud) || !(claims.exp > seconds - SKEW) || !(claims.iat <= seconds + SKEW) || claims.nonce !== nonce) throw wrong();
  if (typeof claims.sub !== 'string' || !claims.sub || claims.sub.length > 255) throw wrong();
  return claims.sub;
}
