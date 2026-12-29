// Tells Apple that a player deleted the account, as the App Store asks for: https://developer.apple.com/documentation/signinwithapplerestapi/revoke-tokens
// That takes a token of the player. None is ever stored: the game lets the player sign in once more, and the code from that is used up here.
import { clientsOf } from './identity.js';
import { toBase64url } from './secrets.js';

/** How this server proves to Apple who it is, for five minutes. */
async function clientSecret(client, env) {
  const part = o => toBase64url(new TextEncoder().encode(JSON.stringify(o))), now = Math.floor(Date.now() / 1000);
  const text = `${part({ alg: 'ES256', kid: env.APPLE_KEY_ID })}.${part({ iss: env.APPLE_TEAM_ID, iat: now, exp: now + 300, aud: 'https://appleid.apple.com', sub: client })}`;
  const pem = Uint8Array.from(atob(env.APPLE_KEY.replace(/-----[^-]+-----|\\n|\s/g, '')), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', pem, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  return `${text}.${toBase64url(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(text)))}`;
}
const ask = (what, form) => fetch(`https://appleid.apple.com/auth/${what}`, { method: 'POST', body: new URLSearchParams(form), signal: AbortSignal.timeout(8000) });

/** apple: { code, client, redirect } from signing in once more. Returns whether Apple took the permission back; the account is gone either way. */
export async function revoke(apple, env) {
  const { code, client, redirect } = apple ?? {}, short = t => typeof t === 'string' && t.length > 0 && t.length <= 1000;
  if (!short(code) || !clientsOf('apple', env).includes(client) || redirect !== undefined && !short(redirect) || !env.APPLE_KEY || !env.APPLE_KEY_ID || !env.APPLE_TEAM_ID) return false;
  try {
    const me = { client_id: client, client_secret: await clientSecret(client, env) };
    const answer = await ask('token', { ...me, code, grant_type: 'authorization_code', ...redirect && { redirect_uri: redirect } });
    if (!answer.ok) return false;
    const { refresh_token: token } = await answer.json();
    return short(token) && (await ask('revoke', { ...me, token, token_type_hint: 'refresh_token' })).ok;
  } catch { return false; }
}
