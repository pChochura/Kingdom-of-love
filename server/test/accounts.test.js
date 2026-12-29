import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { saveOf, sharing } from './samples.js';
import { newDevice, start, tokenOf } from './server.js';

let server, call;
before(async () => { server = await start(); call = server.call; });
after(() => server.stop());
const begin = async () => (await call('POST', '/v1/account/begin')).body;
const end = (provider, token, proof) => call('POST', '/v1/account/session', { body: { provider, token, proof } });

test('signing in with Google and Apple', async () => {
  for (const provider of ['google', 'apple']) {
    const { nonce, proof } = await begin(), token = await tokenOf(provider, { nonce, sub: 'same-subject' }), first = await end(provider, token, proof);
    assert.deepEqual([first.status, first.body.fresh], [201, true]);
    assert.equal((await end(provider, token, proof)).status, 401); // only once
    const as = `Session ${first.body.session}`;
    const { body } = await call('GET', '/v1/account', { as });
    assert.deepEqual([body.provider, body.shared, body.saved], [provider, 0, 0]);
    const again = await begin(), second = await end(provider, await tokenOf(provider, { nonce: again.nonce, sub: 'same-subject' }), again.proof);
    assert.equal(second.body.fresh, false);
    assert.equal((await call('DELETE', '/v1/account/session', { as })).status, 204); assert.equal((await call('GET', '/v1/account', { as })).status, 401);
    const other = `Session ${second.body.session}`;
    assert.equal((await call('DELETE', '/v1/account/sessions', { as: other })).status, 204); assert.equal((await call('GET', '/v1/account', { as: other })).status, 401);
  }
  assert.equal((await server.db.first('SELECT count(*) n FROM accounts')).n, 2);
});

test('tokens that are refused', async () => {
  const now = Math.floor(Date.now() / 1000), b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  const cases = { forged: { forged: true }, issuer: { iss: 'https://evil.example' }, audience: { aud: 'other-game' }, 'list of audiences': { aud: ['game.apps.googleusercontent.com'] }, expired: { exp: now - 120 }, 'no expiry': { exp: undefined }, 'text as expiry': { exp: 'never' }, 'from the future': { iat: now + 600 }, nonce: { nonce: 'x' }, 'no nonce': { nonce: undefined }, 'no subject': { sub: '' }, 'unknown key': { header: { kid: 'x' } }, 'no signature': { header: { alg: 'none' } }, 'other algorithm': { header: { alg: 'HS256' } } };
  for (const [name, change] of Object.entries(cases)) {
    const { nonce, proof } = await begin(), r = await end('google', await tokenOf('google', { nonce, ...change }), proof);
    assert.deepEqual([r.status, r.body.error], [401, 'bad_token'], name);
    // The sign-in itself is still good.
    if (name === 'forged') assert.equal((await end('google', await tokenOf('google', { nonce }), proof)).status, 201);
  }
  const { nonce, proof } = await begin(), good = await tokenOf('google', { nonce }), [h, , s] = good.split('.');
  assert.equal((await end('apple', good, proof)).status, 401); // a token of the other provider
  assert.equal((await end('google', `${h}.${b64({ sub: 'x' })}.${s}`, proof)).status, 401);
  for (const token of [null, 5, 'a.b', 'a.b.c', 'x'.repeat(6000), `${h}..${s}`]) assert.equal((await end('google', token, proof)).status, 401);
  assert.equal((await end('google', good, (await begin()).proof)).status, 401); // the proof of another sign-in
  assert.equal((await end('google', good, nonce.slice(1))).body.error, 'bad_proof');
  for (const provider of ['facebook', 'toString', null]) assert.equal((await end(provider, good, proof)).body.error, 'bad_provider');
  await server.db.all('UPDATE nonces SET expires = 1');
  assert.equal((await end('google', good, proof)).status, 401);
});

test('nothing is stored but the subject and hashes', async () => {
  const as = await server.signIn('private'), device = newDevice();
  await call('POST', '/v1/fair/kingdoms', { as: device, body: sharing() });
  const tables = ['accounts', 'sessions', 'nonces', 'kingdoms', 'bouquets', 'reports', 'quotas'], all = JSON.stringify(await Promise.all(tables.map(async t => await server.db.all(`SELECT * FROM ${t}`))));
  for (const secret of ['example.com', 'Some Body', '2001:db8', as.split(' ')[1], device.split(' ')[1]]) assert.ok(!all.includes(secret), secret);
});

test('what a device shared moves to the account', async () => {
  const device = newDevice(), as = await server.signIn('mover'), { body: { id } } = await call('POST', '/v1/fair/kingdoms', { as: device, body: sharing() });
  assert.deepEqual((await call('POST', '/v1/account/claim', { as, body: { device: device.split(' ')[1] } })).body, { moved: 1 });
  assert.deepEqual((await call('POST', '/v1/account/claim', { as, body: { device: device.split(' ')[1] } })).body, { moved: 0 });
  assert.equal((await call('PATCH', `/v1/fair/kingdoms/${id}`, { as: device, body: { name: 'x' } })).status, 404);
  assert.equal((await call('PATCH', `/v1/fair/kingdoms/${id}`, { as, body: { name: 'Moved' } })).body.name, 'Moved');
  assert.equal((await call('POST', '/v1/account/claim', { as, body: { device: 'x' } })).status, 400);
});

test('two devices never overwrite each other', async () => {
  const as = await server.signIn('saver'), path = '/v1/account/kingdoms', put = (id, version, day, name = 'Home') => call('PUT', `${path}/${id}`, { as, body: { version, name, save: saveOf({ day }), journal: [{ day, text: 'a day' }] } });
  const { status, body: { id, version } } = await call('POST', path, { as, body: { name: 'Home', save: saveOf() } });
  assert.deepEqual([status, version], [201, 1]);
  assert.equal((await call('POST', path, { as, body: { name: 'Home', save: saveOf() } })).body.id, id); // sent twice
  assert.equal((await put(id, 1, 5)).body.version, 2);
  assert.equal((await put(id, 1, 5)).body.version, 2); // sent twice
  const clash = await put(id, 1, 4);
  assert.deepEqual([clash.status, clash.body.error, clash.body.current.day, clash.body.kept.day, clash.body.kept.copyOf], [409, 'conflict', 5, 4, id]);
  assert.equal((await put(id, 1, 4)).body.kept.id, clash.body.kept.id); // sent twice: one copy
  const kept = (await call('GET', `${path}/${clash.body.kept.id}`, { as })).body;
  assert.deepEqual([kept.save.day, kept.journal[0].day], [4, 4]);
  // Many at once: one gets through, and every other one is kept.
  const all = await Promise.all([11, 12, 13, 14, 15].map(day => put(id, 2, day)));
  assert.equal(all.filter(r => r.status === 200).length, 1);
  const days = (await call('GET', path, { as })).body.kingdoms.map(k => k.day).sort((a, b) => a - b);
  assert.deepEqual(days, [4, 11, 12, 13, 14, 15]);
  assert.deepEqual([(await call('DELETE', `${path}/${id}?version=2`, { as })).status, (await call('DELETE', `${path}/${id}`, { as })).status, (await call('DELETE', `${path}/${id}?version=3`, { as })).status, (await call('DELETE', `${path}/${id}?version=3`, { as })).status], [409, 400, 204, 404]);
  assert.equal((await put(id, 3, 9)).status, 404);
  const other = await server.signIn('nosy'), theirs = `${path}/${clash.body.kept.id}`;
  assert.deepEqual([(await call('GET', theirs, { as: other })).status, (await call('PUT', theirs, { as: other, body: { version: 1, save: saveOf() } })).status, (await call('DELETE', `${theirs}?version=1`, { as: other })).status], [404, 404, 404]);
  assert.equal((await call('GET', path)).status, 401); assert.equal((await call('GET', path, { as: newDevice() })).status, 401);
});

test('many at the same moment: one goes on, the others are kept, and no flower gets lost', async () => {
  const as = await server.signIn('crowd'), path = '/v1/account/kingdoms', { body: { id } } = await call('POST', path, { as, body: { name: '', save: saveOf() } });
  const all = await Promise.all(Array.from({ length: 8 }, (_, i) => call('PUT', `${path}/${id}`, { as, body: { version: 1, name: '', save: saveOf({ day: i + 2 }), journal: [] } })));
  assert.deepEqual(all.map(r => r.status).sort(), [200, ...Array(7).fill(409)]);
  assert.equal((await call('GET', path, { as })).body.kingdoms.length, 8);
  const { body: shared } = await call('POST', '/v1/fair/kingdoms', { as, body: sharing() }), given = await Promise.all(Array.from({ length: 20 }, () => call('PUT', `/v1/fair/kingdoms/${shared.id}/bouquet`, { as: newDevice() })));
  assert.ok(given.every(r => r.status < 300)); assert.equal((await call('GET', `/v1/fair/kingdoms/${shared.id}`)).body.flowers, 20);
});

test('at most thirty saves, and a conflict then changes nothing', async () => {
  const as = await server.signIn('hoarder'), path = '/v1/account/kingdoms', add = day => call('POST', path, { as, body: { name: '', save: saveOf({ day }) } });
  const { body: first } = await add(1);
  for (let day = 2; day <= 30; day++) assert.equal((await add(day)).status, 201);
  assert.equal((await add(31)).body.error, 'full');
  await call('PUT', `${path}/${first.id}`, { as, body: { version: 1, name: '', save: saveOf({ day: 40 }) } });
  assert.equal((await call('PUT', `${path}/${first.id}`, { as, body: { version: 1, name: '', save: saveOf({ day: 41 }) } })).body.error, 'full');
  assert.equal((await call('GET', `${path}/${first.id}`, { as })).body.save.day, 40);
});

test('deleting an account removes everything, and tells Apple', async () => {
  const as = await server.signIn('leaver', 'apple'), { body: { id } } = await call('POST', '/v1/fair/kingdoms', { as, body: sharing() });
  await call('PUT', `/v1/fair/kingdoms/${id}/bouquet`, { as: newDevice() }); await call('POST', `/v1/fair/kingdoms/${id}/report`, { as: newDevice(), body: { reason: 'other' } });
  await call('POST', '/v1/account/kingdoms', { as, body: { save: saveOf() } });
  const { id: account } = await server.db.first("SELECT id FROM accounts WHERE subject = 'leaver'");
  assert.deepEqual((await call('POST', '/v1/account/delete', { as, body: { apple: { code: 'good-code', client: 'com.example.game' } } })).body, { appleRevoked: true });
  assert.deepEqual(server.asked.slice(-2).map(a => a.url), ['https://appleid.apple.com/auth/token', 'https://appleid.apple.com/auth/revoke']);
  assert.equal(server.asked.at(-1).body.token, 'refresh-1');
  const count = async (table, column, value) => (await server.db.first(`SELECT count(*) n FROM ${table} WHERE ${column} = ?`, value)).n;
  for (const [table, column, value] of [['accounts', 'id', account], ['sessions', 'account', account], ['saves', 'account', account], ['kingdoms', 'account', account], ['contents', 'kingdom', id], ['bouquets', 'kingdom', id], ['reports', 'kingdom', id]]) assert.equal(await count(table, column, value), 0, table);
  assert.equal((await call('GET', '/v1/account', { as })).status, 401);
  // Without a good code from Apple the account goes all the same.
  const second = await server.signIn('leaver', 'apple');
  assert.deepEqual((await call('POST', '/v1/account/delete', { as: second, body: { apple: { code: 'old-code', client: 'com.example.game' } } })).body, { appleRevoked: false });
  assert.deepEqual((await call('POST', '/v1/account/delete', { as: await server.signIn('g'), body: {} })).body, { appleRevoked: null });
});

test('a session goes on while it is used, and ends when it is not', async () => {
  const as = await server.signIn('sleeper'), set = expires => server.db.all("UPDATE sessions SET expires = ? WHERE account = (SELECT id FROM accounts WHERE subject = 'sleeper')", expires);
  await set(Date.now() + 86400000);
  assert.equal((await call('GET', '/v1/account', { as })).status, 200);
  assert.ok((await server.db.first("SELECT expires FROM sessions WHERE account = (SELECT id FROM accounts WHERE subject = 'sleeper')")).expires > Date.now() + 170 * 86400000);
  await set(Date.now() - 1);
  assert.equal((await call('GET', '/v1/account', { as })).status, 401);
});

test('when Google or Apple cannot be reached, or signing in is not set up', async () => {
  const fresh = await start({ vars: { APPLE_CLIENT_IDS: '' } });
  try {
    const { body: { nonce, proof } } = await fresh.call('POST', '/v1/account/begin'), body = { provider: 'google', proof, token: await tokenOf('google', { nonce }) };
    fresh.state.away = true;
    assert.equal((await fresh.call('POST', '/v1/account/session', { body })).body.error, 'provider_away');
    fresh.state.away = false;
    assert.equal((await fresh.call('POST', '/v1/account/session', { body })).status, 201);
    assert.equal((await fresh.call('POST', '/v1/account/session', { body: { ...body, provider: 'apple' } })).body.error, 'not_set_up');
  } finally { await fresh.stop(); }
});
