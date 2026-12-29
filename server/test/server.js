// The real server, as it was built, on this computer: in Deno, with an empty Postgres and with keys made here in place of those of Google and Apple.
// It uses the network only once, when Deno fetches the client of Postgres.
import { spawn } from 'node:child_process';
import { mkdtemp, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { json } from 'node:stream/consumers';
import { fileURLToPath } from 'node:url';
import EmbeddedPostgres from 'embedded-postgres';
import postgres from 'postgres';
import { databaseOn } from '../src/database.js';

const deno = fileURLToPath(new URL('../node_modules/.bin/deno', import.meta.url));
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

const free = () => new Promise(done => { const s = createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => done(port)); }); });
let cluster, count = 0;
/** One Postgres for all servers of a test file, with the two roles that Supabase gives to visitors. */
const postgresHere = () => cluster ??= (async () => {
  const port = await free(), dir = await mkdtemp(join(tmpdir(), 'kingdom-'));
  const pg = new EmbeddedPostgres({ databaseDir: join(dir, 'db'), port, password: 'tests', persistent: false, initdbFlags: ['--encoding=UTF8', '--locale=C'], onLog() {}, onError() {} });
  await pg.initialise(); await pg.start();
  const at = name => `postgres://postgres:tests@127.0.0.1:${port}/${name}`, main = postgres(at('postgres'));
  await main.unsafe('CREATE ROLE anon; CREATE ROLE authenticated');
  return { pg, at, main };
})();

/** Starts a server. vars: other settings; port: for try.js. asked: every call it made to the world outside. */
export async function start({ vars = {}, port = 0 } = {}) {
  const asked = [], state = { away: false };
  async function outside({ url, method, body: text }) {
    const body = method === 'POST' ? Object.fromEntries(new URLSearchParams(text)) : null, provider = KEY_PLACES[url];
    asked.push({ url, body });
    if (state.away) return [500, {}];
    if (provider) return [200, { keys: [{ ...await crypto.subtle.exportKey('jwk', keys[provider].publicKey), kid: `${provider}-1`, use: 'sig', alg: 'RS256' }] }];
    if (url === 'https://appleid.apple.com/auth/token') return body.code === 'good-code' ? [200, { refresh_token: 'refresh-1' }] : [400, { error: 'invalid_grant' }];
    return [url === 'https://appleid.apple.com/auth/revoke' ? 200 : 404, {}];
  }
  const world = createServer(async (request, response) => {
    const [status, body] = await outside(await json(request));
    response.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
  });
  await new Promise(done => world.listen(0, '127.0.0.1', done));

  const { pg, at, main } = await postgresHere(), name = `kingdom${++count}`;
  await main.unsafe(`CREATE DATABASE ${name}`);
  const sql = postgres(at(name), { connection: { search_path: 'game' }, onnotice() {} }), db = databaseOn(sql);
  await sql.unsafe(await readFile(new URL('../supabase/migrations/20261229000001_start.sql', import.meta.url), 'utf8'));

  const edge = spawn(deno, ['run', '--quiet', '--no-config', '--no-lock', '--node-modules-dir=none', '--allow-all', fileURLToPath(new URL('edge.js', import.meta.url))], { stdio: ['ignore', 'pipe', 'inherit'], env: {
    ...process.env, PORT: String(port), OUTSIDE: `http://127.0.0.1:${world.address().port}`, SUPABASE_DB_URL: at(name),
    ORIGINS: 'https://pchochura.github.io,https://localhost,capacitor://localhost,http://localhost:8000', GOOGLE_CLIENT_IDS: `other, ${CLIENTS.google}`, APPLE_CLIENT_IDS: CLIENTS.apple, APPLE_TEAM_ID: 'TEAM', APPLE_KEY_ID: 'KEY', APPLE_KEY: pem, ...SECRETS, ...vars,
  } });
  const url = await new Promise((done, failed) => {
    edge.once('exit', () => failed(new Error('The server did not start.')));
    let said = ''; edge.stdout.on('data', d => { const found = /port (\d+)/.exec(said += d); if (found) done(`http://127.0.0.1:${found[1]}`); });
  });

  let calls = 0;
  /** Calls the server. Gives { status, body, headers }. as: what goes into Authorization. address: another one every time, so that only the tests of the limits meet them. */
  async function call(method, path, { body, as, headers = {}, address = `2001:db8:${(++calls).toString(16)}::1` } = {}) {
    const r = await fetch(`${url}/kingdom${path}`, { method, headers: { 'CF-Connecting-IP': address, ...as && { Authorization: as }, ...body !== undefined && { 'Content-Type': 'application/json' }, ...headers }, ...body !== undefined && { body: typeof body === 'string' ? body : JSON.stringify(body) } });
    const bytes = Buffer.from(await r.arrayBuffer());
    return { status: r.status, headers: r.headers, body: r.headers.get('Content-Type')?.startsWith('application/json') ? JSON.parse(bytes) : bytes };
  }
  /** Signs a player in and gives what goes into Authorization. */
  async function signIn(sub = 'player-1', provider = 'google') {
    const { body: { nonce, proof } } = await call('POST', '/v1/account/begin');
    const { body } = await call('POST', '/v1/account/session', { body: { provider, proof, token: await tokenOf(provider, { nonce, sub }) } });
    return `Session ${body.session}`;
  }
  running++;
  return { url, sql, db, call, signIn, asked, state, async stop() {
    edge.kill(); world.close(); await sql.end();
    if (--running === 0) { cluster = undefined; await main.end(); await pg.stop(); }
  } };
}
let running = 0;

/** What a device sends: a new key every time. */
export const newDevice = () => `Device ${Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url')}`;
