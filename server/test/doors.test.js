// What stands between the world and the server: origins, sizes, limits.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { placeOf } from '../src/limits.js';
import { weekOf } from '../src/calendar.js';
import { sharing } from './samples.js';
import { newDevice, start } from './server.js';

async function using(options, run) { const server = await start(options); try { await run(server); } finally { await server.stop(); } }

test('only the pages of the game are let in', () => using({}, async ({ call }) => {
  for (const Origin of ['https://pchochura.github.io', 'https://localhost', 'capacitor://localhost']) {
    const r = await call('OPTIONS', '/v1/fair/kingdoms', { headers: { Origin, 'Access-Control-Request-Method': 'POST' } });
    assert.deepEqual([r.status, r.headers.get('Access-Control-Allow-Origin'), r.headers.get('Vary')], [204, Origin, 'Origin']);
    assert.equal((await call('GET', '/v1/nowhere', { headers: { Origin } })).headers.get('Access-Control-Allow-Origin'), Origin); // the game can read errors too
  }
  for (const Origin of ['https://evil.example', 'null', 'http://pchochura.github.io', 'https://pchochura.github.io.evil.example']) {
    const r = await call('GET', '/v1/fair/calendar', { headers: { Origin } });
    assert.deepEqual([r.status, r.headers.get('Access-Control-Allow-Origin')], [403, null]);
  }
}));

test('odd calls', () => using({}, async ({ call }) => {
  const as = newDevice(), path = '/v1/fair/kingdoms', post = (body, headers) => call('POST', path, { as, body, headers });
  assert.equal((await post('{}', { 'Content-Type': 'text/plain' })).status, 415);
  for (const body of ['', '{', '[]', 'null', '"x"']) assert.equal((await post(body)).body.error, 'bad_json');
  assert.equal((await post('['.repeat(300000))).status, 400);
  assert.equal((await post(sharing({ save: '['.repeat(9) }))).body.error, 'bad_save');
  assert.equal((await post('x'.repeat(641 * 1024))).status, 413);
  assert.equal((await call('POST', '/v1/account/session', { body: 'x'.repeat(9000) })).status, 413);
  const wrong = await call('PUT', path); assert.deepEqual([wrong.status, wrong.headers.get('Allow')], [405, 'GET, POST']);
  for (const p of ['/', '/v1', '/v1/fair/kingdoms/x', '/v1/fair/kingdoms/%27%20OR%201', `/v1/fair/kingdoms/${'a'.repeat(22)}`]) assert.equal((await call('GET', p)).status, 404);
  for (const bad of ['Device', 'Device x', 'Bearer abc', `Device ${'a'.repeat(44)}`]) assert.equal((await call('GET', '/v1/fair/mine', { as: bad })).status, 401);
  const html = await post(sharing({ name: '<img src=x onerror=alert(1)>' }));
  assert.match(html.headers.get('Content-Type'), /^application\/json/); assert.equal(html.headers.get('X-Content-Type-Options'), 'nosniff');
}));

test('too many calls in a minute', () => using({}, async ({ call }) => {
  const left = 60000 - Date.now() % 60000; if (left < 20000) await new Promise(done => setTimeout(done, left + 50)); // all in one minute
  const get = address => call('GET', '/v1/fair/calendar', { address }), put = address => call('PUT', '/v1/fair/calendar', { address }), seen = [];
  for (let i = 0; i < 13; i++) seen.push(...await Promise.all(Array.from({ length: 25 }, () => get('2001:db8:1:2::1'))));
  assert.equal(seen.filter(r => r.status === 200).length, 300); assert.equal(seen.filter(r => r.status === 429).length, 25);
  const more = await get('2001:db8:1:2:9:9:9:9'), wait = Number(more.headers.get('Retry-After')); assert.deepEqual([more.status, more.body.error], [429, 'too_many']); assert.ok(wait > 0 && wait <= 60);
  assert.equal((await get('2001:db8:1:3::1')).status, 200);
  const sent = await Promise.all(Array.from({ length: 31 }, () => call('POST', '/v1/fair/kingdoms', { address: '192.0.2.9', as: newDevice(), body: {} })));
  assert.equal(sent.filter(r => r.status === 429).length, 1);
}));

test('too many deeds in a day, and forgetting the addresses after it', () => using({}, async ({ call, db }) => {
  const report = address => call('POST', `/v1/fair/kingdoms/${'a'.repeat(22)}/report`, { as: newDevice(), body: { reason: 'name' }, address });
  assert.equal((await report('203.0.113.5')).status, 404);
  await db.all('UPDATE quotas SET used = 29 WHERE expires % 86400000 = 0'); // as if it had done so all day
  assert.equal((await report('203.0.113.5')).status, 404);
  const over = await report('203.0.113.5'); assert.equal(over.status, 429); assert.ok(Number(over.headers.get('Retry-After')) <= 86400);
  assert.equal((await report('203.0.113.6')).status, 404);
  const rows = () => db.all('SELECT * FROM quotas');
  assert.equal((await rows()).filter(r => r.expires % 86400000 === 0).length, 2); assert.ok((await rows()).every(r => r.expires - Date.now() <= 86400000));
  await db.all('SELECT tidy()'); assert.ok((await rows()).length >= 2);
  await db.all('UPDATE quotas SET expires = 1'); await db.all('SELECT tidy()');
  assert.equal((await rows()).length, 0);
}));

test('visitors of the database itself see nothing', () => using({}, async ({ sql }) => {
  for (const role of ['anon', 'authenticated']) await assert.rejects(sql.begin(async t => { await t.unsafe(`SET LOCAL ROLE ${role}`); await t.unsafe('SELECT * FROM game.accounts'); }), /permission denied for schema game/);
  assert.deepEqual([...await sql.unsafe("SELECT relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'game' AND relkind = 'r' AND NOT relrowsecurity")], []);
}));

test('without its secrets the server stays shut', async () => {
  await using({ vars: { ADDRESS_KEY: '' } }, async ({ call }) => assert.equal((await call('GET', '/v1/fair/calendar')).body.error, 'not_set_up'));
  await using({ vars: { ADMIN_SECRET: '' } }, async ({ call }) => { for (const as of ['Admin ', 'Admin undefined', undefined]) assert.equal((await call('GET', '/v1/admin/reports', { as })).status, 401); });
});

test('addresses and weeks', () => {
  assert.equal(placeOf('192.0.2.1'), '192.0.2.1'); assert.equal(placeOf('2001:DB8::1'), '2001:db8:0:0'); assert.equal(placeOf('2001:0db8:0000:0001:2:3:4:5'), '2001:db8:0:1'); assert.equal(placeOf('::1'), '0:0:0:0');
  for (const [day, id] of [['2026-12-28', '2026-W53'], ['2027-01-03', '2026-W53'], ['2027-01-04', '2027-W01'], ['2024-12-30', '2025-W01'], ['2026-01-01', '2026-W01']]) assert.equal(weekOf(Date.parse(day)).id, id, day);
  assert.equal(new Date(weekOf(Date.parse('2026-12-28')).ends).toISOString(), '2027-01-04T00:00:00.000Z');
});
