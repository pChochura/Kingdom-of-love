// App Store Connect: the key, the calls, and what both scripts look for there. Needs nothing but Node.
import { createPrivateKey, sign } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const HERE = dirname(fileURLToPath(import.meta.url)), APP = join(HERE, '../..');
export const BUNDLE = JSON.parse(readFileSync(join(APP, 'capacitor.config.json'), 'utf8')).appId;
export const VERSION = JSON.parse(readFileSync(join(APP, 'package.json'), 'utf8')).version;
export const KEY = process.env.APP_STORE_KEY || join(HERE, 'key.json');
/** The languages of the App Store, and the folder of each in the listing of Google Play. */
export const LANGUAGES = { 'en-US': 'en-US', pl: 'pl-PL' };
const ADDRESS = 'https://api.appstoreconnect.apple.com';

/** Something the person at the keyboard can do something about: told without a stack. */
export class Trouble extends Error {}
/** Runs a script, and tells what went wrong in a line or two. */
export const run = main => main().catch(e => { console.error(e instanceof Trouble ? `❌ ${e.message}` : e); process.exitCode = 1; });
export const pause = seconds => new Promise(done => setTimeout(done, seconds * 1000));

/** Reads { keyId, issuerId, privateKey } and the .p8 file it names. */
export function readKey(file) {
  if (!existsSync(file)) throw new Trouble(`Not found: ${file}\nSee scripts/app-store/README.md for the key.`);
  let key; try { key = JSON.parse(readFileSync(file, 'utf8')); } catch { throw new Trouble(`${file} is not valid JSON.`); }
  for (const name of ['keyId', 'issuerId', 'privateKey']) if (typeof key[name] !== 'string' || !key[name]) throw new Trouble(`${file} has no ${name}.`);
  const path = resolve(dirname(resolve(file)), key.privateKey);
  if (!existsSync(path)) throw new Trouble(`Not found: ${path}`);
  let secret; try { secret = createPrivateKey(readFileSync(path)); } catch { throw new Trouble(`${path} is not a private key.`); }
  return { id: key.keyId, issuer: key.issuerId, path, secret };
}

const part = o => Buffer.from(JSON.stringify(o)).toString('base64url');
function token({ id, issuer, secret }) {
  const now = Math.floor(Date.now() / 1000), text = `${part({ alg: 'ES256', kid: id, typ: 'JWT' })}.${part({ iss: issuer, iat: now, exp: now + 600, aud: 'appstoreconnect-v1' })}`;
  return `${text}.${sign('sha256', Buffer.from(text), { key: secret, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`;
}

/** Calls App Store Connect: api.get(path, query), and post, patch and delete with a body. */
export function connect(key) {
  async function call(method, path, body) {
    for (let again = 0; ; again++) {
      let answer;
      try { answer = await fetch(ADDRESS + path, { method, headers: { authorization: `Bearer ${token(key)}`, ...(body && { 'content-type': 'application/json' }) }, body: body && JSON.stringify(body) }); } catch (e) {
        if (method !== 'GET' || again === 4) throw new Trouble(`App Store Connect cannot be reached: ${e.cause?.message ?? e.message}`);
      }
      if (answer?.ok) return answer.status === 204 ? null : answer.json().catch(() => null);
      // Only questions are asked again: a change may have arrived.
      if (method === 'GET' && again < 4 && (!answer || answer.status === 429 || answer.status >= 500)) { await pause(2 ** again); continue; }
      const { errors = [] } = await answer.json().catch(() => ({})), said = errors.flatMap(e => [e, ...Object.values(e.meta?.associatedErrors ?? {}).flat()]).map(e => e.detail ?? e.title).join('\n   ');
      const hint = answer.status === 401 ? '\nAre keyId, issuerId and the .p8 file from the same key, and is the key still active?' : answer.status === 403 ? '\nDoes the key have the role it needs (see README.md), and are all agreements accepted in App Store Connect?' : '';
      throw new Trouble(`App Store Connect said no (${answer.status}): ${said || answer.statusText}${hint}`);
    }
  }
  return {
    get: (path, query) => call('GET', query ? `${path}?${new URLSearchParams(query)}` : path),
    post: (path, data) => call('POST', path, { data }), patch: (path, data) => call('PATCH', path, { data }), delete: path => call('DELETE', path),
  };
}

export async function findApp(api) {
  const { data } = await api.get('/v1/apps', { 'filter[bundleId]': BUNDLE }), app = data.find(a => a.attributes.bundleId === BUNDLE);
  if (!app) throw new Trouble(`This key sees no app ${BUNDLE} in App Store Connect.`);
  return app;
}

/** What can still be changed. Everything else is with Apple, or out. */
export const OPEN = ['PREPARE_FOR_SUBMISSION', 'DEVELOPER_REJECTED', 'REJECTED', 'METADATA_REJECTED', 'INVALID_BINARY'];
/** The versions in the App Store: { open: the one that can be changed, if any, first: nothing was ever out }. */
export async function versions(api, app) {
  const { data } = await api.get(`/v1/apps/${app.id}/appStoreVersions`, { 'filter[platform]': 'IOS', limit: 200 });
  return { open: data.find(v => OPEN.includes(v.attributes.appVersionState)), first: data.every(v => OPEN.includes(v.attributes.appVersionState)) };
}
/** Makes sure that there is an open version with this number, and returns it. */
export async function openVersion(api, app, open, versionString) {
  if (open?.attributes.versionString === versionString) return open;
  const attributes = { versionString };
  return (open ? await api.patch(`/v1/appStoreVersions/${open.id}`, { type: 'appStoreVersions', id: open.id, attributes })
    : await api.post('/v1/appStoreVersions', { type: 'appStoreVersions', attributes: { ...attributes, platform: 'IOS', releaseType: 'MANUAL' }, relationships: { app: { data: { type: 'apps', id: app.id } } } })).data;
}

/** A text of the listing, checked against Apple's limit. */
export function readText(file, limit) {
  if (!existsSync(file)) throw new Trouble(`Not found: ${file}`);
  const text = readFileSync(file, 'utf8').trim(), { length } = [...text];
  if (!length || length > limit) throw new Trouble(`${file} has ${length} characters, the limit is ${limit}.`);
  return text;
}
