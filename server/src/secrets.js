// Random keys, hashes and comparing them.
const utf8 = new TextEncoder();

export const toBase64url = bytes => { let s = ''; for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b); return btoa(s).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, ''); };
/** Throws when the text is not base64url. */
export const fromBase64url = text => Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));

const random = bytes => toBase64url(crypto.getRandomValues(new Uint8Array(bytes)));
/** 22 letters: the name of something in the database. */
export const newId = () => random(16);
/** 43 letters: a secret nobody can guess. */
export const newToken = () => random(32);
export const isId = text => typeof text === 'string' && /^[\w-]{22}$/.test(text);
export const isToken = text => typeof text === 'string' && /^[\w-]{43}$/.test(text);

export const hash = async text => toBase64url(await crypto.subtle.digest('SHA-256', utf8.encode(text)));
/** A hash that only somebody with the key can make: without it, trying out every internet address would undo a hash. */
export async function keyedHash(key, text) {
  const k = await crypto.subtle.importKey('raw', utf8.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return toBase64url(await crypto.subtle.sign('HMAC', k, utf8.encode(text)));
}
/** Whether two secrets are the same. It takes as long whatever is in them, because their hashes are compared to the last letter. */
export async function same(a, b) {
  const [x, y] = await Promise.all([hash(a), hash(b)]);
  let different = 0;
  for (let i = 0; i < x.length; i++) different |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return different === 0;
}
