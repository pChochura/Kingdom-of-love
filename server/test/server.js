// The real server, as it was built, on this computer: with an empty database and with keys made here in place of those of Google and Apple. It never uses the network.
import { readFile } from 'node:fs/promises';
import { convertV4MiniflareOptions, Miniflare, Response } from 'miniflare';

export const SECRETS = { ADMIN_SECRET: 'the-owner-of-the-game-only-in-tests', ADDRESS_KEY: 'a key for addresses, only in tests' };
export const CLIENTS = { google: 'game.apps.googleusercontent.com', apple: 'com.example.game' };
const ISSUERS = { google: 'https://accounts.google.com', apple: 'https://appleid.apple.com' };
const KEY_PLACES = { 'https://www.googleapis.com/oauth2/v3/certs': 'google', 'https://appleid.apple.com/auth/keys': 'apple' };

const RSA = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) };
const pair = () => crypto.subtle.generateKey(RSA, true, ['sign', 'verify']);
const keys = { google: await pair(), apple: await pair() }, stranger = await pair();
const p8 = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const pem = `-----BEGIN PRIVATE KEY-----\n${Buffer.from(await crypto.subtle.exportKey('pkcs8', p8.privateKey)).toString('base64').replace(/.{64}/g, '$&\n')}\n-----END PRIVATE KEY-----`;

const part = o => Buffer.from(JSON.stringify(o)).toString('base64url');
/** A token as Google or Apple would sign it. claims and header change parts of it; forged: signed by somebody else. */
export async function tokenOf(provider, { nonce, sub = 'player-1', forged = false, header = {}, ...claims }) {
  const now = Math.floor(Date.now() / 1000), text = `${part({ alg: 'RS256', kid: `${provider}-1`, ...header })}.${part({ iss: ISSUERS[provider], aud: CLIENTS[provider], sub, nonce, iat: now, exp: now + 3600, email: 'somebody@example.com', name: 'Some Body', ...claims })}`;
  return `${text}.${Buffer.from(await crypto.subtle.sign(RSA.name, (forged ? stranger : keys[provider]).privateKey, Buffer.from(text))).toString('base64url')}`;
}

/** Starts a server. limits: calls a minute; vars: other settings; port: for try.js. asked: every call it made to the world outside. */
export async function start({ limits = { READS: 1e6, WRITES: 1e6 }, vars = {}, port = 0 } = {}) {
  const asked = [], state = { away: false };
  async function outside(request) {
    const body = request.method === 'POST' ? Object.fromEntries(new URLSearchParams(await request.text())) : null, provider = KEY_PLACES[request.url];
    asked.push({ url: request.url, body });
    if (state.away) return new Response('', { status: 500 });
    if (provider) return Response.json({ keys: [{ ...await crypto.subtle.exportKey('jwk', keys[provider].publicKey), kid: `${provider}-1`, use: 'sig', alg: 'RS256' }] });
    if (request.url === 'https://appleid.apple.com/auth/token') return body.code === 'good-code' ? Response.json({ refresh_token: 'refresh-1' }) : new Response('{"error":"invalid_grant"}', { status: 400 });
    if (request.url === 'https://appleid.apple.com/auth/revoke') return new Response('');
    return new Response('', { status: 404 });
  }
  const mf = new Miniflare(convertV4MiniflareOptions({
    port, cf: false, modules: [{ type: 'ESModule', path: 'index.js', contents: await readFile(new URL('../.wrangler/built/index.js', import.meta.url), 'utf8') }],
    compatibilityDate: '2026-12-15', d1Databases: ['DB'], outboundService: outside,
    ratelimits: Object.fromEntries(Object.entries(limits).map(([name, limit]) => [name, { namespace_id: name, simple: { limit, period: 60 } }])),
    bindings: { ORIGINS: 'https://pchochura.github.io,https://localhost,capacitor://localhost,http://localhost:8000', GOOGLE_CLIENT_IDS: `other, ${CLIENTS.google}`, APPLE_CLIENT_IDS: CLIENTS.apple, APPLE_TEAM_ID: 'TEAM', APPLE_KEY_ID: 'KEY', APPLE_KEY: pem, ...SECRETS, ...vars },
  }));
  const url = await mf.ready, db = await mf.getD1Database('DB');
  const sql = (await readFile(new URL('../migrations/0001_start.sql', import.meta.url), 'utf8')).replace(/--.*$/gm, '');
  await db.batch(sql.split(/;\n/).filter(s => s.trim()).map(s => db.prepare(s)));

  /** Calls the server. Gives { status, body, headers }. as: what goes into Authorization. */
  async function call(method, path, { body, as, headers = {}, address = '192.0.2.1' } = {}) {
    const r = await mf.dispatchFetch(new URL(path, url), { method, headers: { 'CF-Connecting-IP': address, ...as && { Authorization: as }, ...body !== undefined && { 'Content-Type': 'application/json' }, ...headers }, ...body !== undefined && { body: typeof body === 'string' ? body : JSON.stringify(body) } });
    const bytes = Buffer.from(await r.arrayBuffer()), json = r.headers.get('Content-Type')?.startsWith('application/json');
    return { status: r.status, headers: r.headers, body: json ? JSON.parse(bytes) : bytes };
  }
  /** Signs a player in and gives what goes into Authorization. */
  async function signIn(sub = 'player-1', provider = 'google') {
    const { body: { nonce, proof } } = await call('POST', '/v1/account/begin');
    const { body } = await call('POST', '/v1/account/session', { body: { provider, proof, token: await tokenOf(provider, { nonce, sub }) } });
    return `Session ${body.session}`;
  }
  return { url, mf, db, call, signIn, asked, state, stop: () => mf.dispose() };
}

/** What a device sends: a new key every time. */
export const newDevice = () => `Device ${Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url')}`;
