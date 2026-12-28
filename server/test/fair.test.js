import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { dataUrl, Game, jpeg, png, saveOf, sharing, webp } from './samples.js';
import { newDevice, SECRETS, start } from './server.js';

let server, call;
before(async () => { server = await start(); call = server.call; });
after(() => server.stop());
const share = async (as = newDevice(), more, address) => { const r = await call('POST', '/v1/fair/kingdoms', { as, body: sharing(more), address }); assert.equal(r.status, 201, JSON.stringify(r.body)); return r.body; };
const admin = `Admin ${SECRETS.ADMIN_SECRET}`;

test('a kingdom is shared, listed, visited, changed and removed', async () => {
  const as = newDevice(), save = saveOf({ day: 12, start: { id: 'random', seed: 77 }, figures: [{ type: 'House', x: 6, y: 7, level: 3, lodgers: 2 }] });
  const made = await share(as, { save, name: '  Zażółć 👩‍🌾 ' });
  assert.equal(made.name, 'Zażółć 👩‍🌾');
  assert.deepEqual([made.day, made.people, made.flowers, made.theme], [12, Game.check(save).population, 0, null]);
  assert.match(made.start, /^[2-9A-Z]{4}$/);
  assert.equal((await call('GET', '/v1/fair/kingdoms')).body.kingdoms[0].id, made.id);
  const seen = await call('GET', `/v1/fair/kingdoms/${made.id}`);
  assert.deepEqual(seen.body.save, save); Game.check(seen.body.save);
  assert.equal(seen.body.device, undefined);

  const picture = await call('GET', made.picture);
  assert.deepEqual(picture.body, png());
  assert.equal(picture.headers.get('Content-Type'), 'image/png'); assert.equal(picture.headers.get('X-Content-Type-Options'), 'nosniff'); assert.match(picture.headers.get('Content-Security-Policy'), /default-src 'none'.*sandbox/);

  const changed = await call('PATCH', `/v1/fair/kingdoms/${made.id}`, { as, body: { name: 'New name', picture: dataUrl(jpeg(), 'image/jpeg') } });
  assert.deepEqual([changed.status, changed.body.name, changed.body.day], [200, 'New name', 12]);
  assert.equal((await call('GET', made.picture)).headers.get('Content-Type'), 'image/jpeg');
  for (const other of [newDevice(), await server.signIn('other')]) {
    assert.equal((await call('PATCH', `/v1/fair/kingdoms/${made.id}`, { as: other, body: { name: 'Mine', picture: dataUrl(webp(), 'image/webp') } })).status, 404);
    assert.equal((await call('DELETE', `/v1/fair/kingdoms/${made.id}`, { as: other })).status, 404);
  }
  assert.equal((await call('GET', made.picture)).headers.get('Content-Type'), 'image/jpeg');
  assert.equal((await call('GET', '/v1/fair/mine', { as })).body.kingdoms.length, 1);
  assert.equal((await call('DELETE', `/v1/fair/kingdoms/${made.id}`, { as })).status, 204);
  assert.equal((await call('GET', `/v1/fair/kingdoms/${made.id}`)).status, 404); assert.equal((await call('GET', made.picture)).status, 404);
  assert.equal((await server.db.prepare('SELECT count(*) n FROM contents WHERE kingdom = ?').bind(made.id).first()).n, 0);
});

test('people and islands are counted like in the game, whatever the sender says', async () => {
  const save = saveOf({ figures: [{ type: 'Landing', x: 25, y: 3, level: 2 }, { type: 'Landing', x: 43, y: -15, level: 1 }] }); // Greenholm, and Rosmere of the rivals
  const made = await share(undefined, { save: { ...save, people: 9999 }, people: 9999, islands: 50, flowers: 500, hidden: 0 });
  assert.deepEqual([made.people, made.islands, made.flowers], [1 + 5 + 3, 1, 0]);
});

test('bouquets: one for each kingdom and device', async () => {
  const { id } = await share(), as = newDevice(), path = `/v1/fair/kingdoms/${id}/bouquet`;
  for (let i = 0; i < 2; i++) assert.deepEqual((await call('PUT', path, { as })).body, { flowers: 1, given: true });
  assert.equal((await call('PUT', path, { as: newDevice() })).body.flowers, 2);
  for (let i = 0; i < 2; i++) assert.deepEqual((await call('DELETE', path, { as })).body, { flowers: 1, given: false });
  assert.equal((await call('PUT', path)).status, 401);
  assert.equal((await call('PUT', `/v1/fair/kingdoms/${'x'.repeat(22)}/bouquet`, { as })).status, 404);
});

test('lists: order, filters and pages without gaps', async () => {
  const now = Date.now(), rows = Array.from({ length: 60 }, (_, i) => server.db.prepare(`INSERT INTO kingdoms (id, device, name, day, people, islands, start, theme, flowers, created, changed) VALUES (?, 'x', 'n', 1, 1, 0, 'winter', '2020-W01', ?, ?, 1)`).bind(`list${String(i).padStart(18, '0')}`, i % 7 + 10, now - Math.floor(i / 3)));
  await server.db.batch(rows);
  for (const sort of ['new', 'flowers']) {
    const seen = [];
    for (let after = '', pages = 0; after !== null; pages++) {
      assert.ok(pages < 4);
      const { body } = await call('GET', `/v1/fair/kingdoms?sort=${sort}&start=winter&theme=2020-W01${after && `&after=${after}`}`);
      seen.push(...body.kingdoms); after = body.next;
    }
    assert.equal(new Set(seen.map(k => k.id)).size, 60); assert.equal(seen.length, 60);
    assert.ok(seen.every((k, i) => !i || (sort === 'new' ? seen[i - 1].created >= k.created : seen[i - 1].flowers >= k.flowers)));
  }
  assert.equal((await call('GET', '/v1/fair/kingdoms?start=great')).body.kingdoms.length, 0);
  for (const wrong of ['sort=people', 'sort=toString', 'after=abc', 'after=WzEsMl0', 'start=nowhere', "start=' OR 1=1 --"]) assert.equal((await call('GET', `/v1/fair/kingdoms?${wrong}`)).status, 400, wrong);
  assert.equal((await call('GET', "/v1/fair/kingdoms?theme=' OR 1=1 --")).body.kingdoms.length, 0);
  await server.db.prepare("DELETE FROM kingdoms WHERE device = 'x'").run();
});

test('themes and the map of the month: from the calendar or from the owner', async () => {
  const { body } = await call('GET', '/v1/fair/calendar');
  assert.match(body.week.id, /^\d{4}-W\d\d$/); assert.ok(body.week.theme.en && body.week.theme.pl); assert.match(body.month.start, /^[2-9A-Z]{4}$/); assert.ok(new Date(body.week.ends) > new Date());
  const made = await share(undefined, { theme: body.week.id });
  assert.deepEqual((await call('GET', `/v1/fair/kingdoms?theme=${body.week.id}`)).body.kingdoms.map(k => k.id), [made.id]);
  assert.equal((await call('POST', '/v1/fair/kingdoms', { as: newDevice(), body: sharing({ theme: '2020-W01' }) })).body.error, 'theme_over');
  const at = p => `/v1/admin/calendar/${p}`, theme = { en: 'Snow', pl: 'Śnieg' };
  assert.equal((await call('PUT', at(body.week.id), { as: admin, body: { theme } })).status, 204);
  assert.equal((await call('PUT', at(body.month.id), { as: admin, body: { start: 'abcd' } })).status, 204);
  const chosen = (await call('GET', '/v1/fair/calendar')).body;
  assert.deepEqual([chosen.week.theme, chosen.month.start], [theme, 'ABCD']);
  assert.equal((await call('GET', at('').slice(0, -1), { as: admin })).body.chosen.length, 2);
  assert.equal((await call('DELETE', at(body.month.id), { as: admin })).status, 204);
  assert.equal((await call('GET', '/v1/fair/calendar')).body.month.start, body.month.start);
  assert.equal((await call('PUT', at('2026-13'), { as: admin, body: { start: 'ABCD' } })).status, 400);
  assert.equal((await call('PUT', at('2026-12'), { as: admin, body: { theme } })).status, 400);
});

test('reports, and what the owner can do about them', async () => {
  const as = newDevice(), made = await share(as), path = `/v1/admin/kingdoms/${made.id}`, report = (reason, who = newDevice()) => call('POST', `/v1/fair/kingdoms/${made.id}/report`, { as: who, body: { reason } });
  const angry = newDevice();
  assert.equal((await report('name', angry)).status, 204); assert.equal((await report('picture', angry)).status, 204); assert.equal((await report('name')).status, 204);
  assert.equal((await report('<b>')).status, 400);
  const queue = async (q = '') => (await call('GET', `/v1/admin/reports${q}`, { as: admin })).body.kingdoms;
  assert.deepEqual((await queue()).map(k => [k.id, k.reports]), [[made.id, { name: 1, picture: 1, other: 0 }]]);
  assert.equal((await call('PATCH', path, { as: admin, body: { hidden: true } })).status, 204);
  for (const p of ['', '/picture']) assert.equal((await call('GET', `/v1/fair/kingdoms/${made.id}${p}`)).status, 404);
  assert.ok(!(await call('GET', '/v1/fair/kingdoms')).body.kingdoms.some(k => k.id === made.id));
  assert.equal((await call('PUT', `/v1/fair/kingdoms/${made.id}/bouquet`, { as })).status, 404);
  assert.equal((await queue()).length, 0); assert.equal((await queue('?hidden=true'))[0].id, made.id);
  assert.equal((await call('PATCH', `/v1/fair/kingdoms/${made.id}`, { as, body: { name: 'Better' } })).body.hidden, true);
  const full = (await call('GET', path, { as: admin })).body;
  assert.equal(full.picture, dataUrl(png())); assert.ok(full.save.figures);
  await call('PATCH', path, { as: admin, body: { hidden: false } }); assert.equal((await queue()).length, 1);
  assert.equal((await call('DELETE', `${path}/reports`, { as: admin })).status, 204); assert.equal((await queue()).length, 0);
  assert.equal((await call('DELETE', path, { as: admin })).status, 204); assert.equal((await call('GET', path, { as: admin })).status, 404);
  for (const no of [undefined, 'Admin wrong', `Admin ${SECRETS.ADMIN_SECRET}x`, `Device ${SECRETS.ADMIN_SECRET}`, as]) for (const [m, p] of [['GET', '/v1/admin/reports'], ['GET', path], ['DELETE', path], ['GET', '/v1/admin/calendar']]) assert.equal((await call(m, p, { as: no })).status, 401);
});

test('names, saves and pictures that are refused', async () => {
  const refused = async (more, code) => { const r = await call('POST', '/v1/fair/kingdoms', { as: newDevice(), body: sharing(more) }); assert.deepEqual([r.status, r.body.error], [400, code], JSON.stringify(more).slice(0, 80)); };
  for (const name of ['', '   ', 5, null, 'x'.repeat(41), 'a\u202eb', 'a\u200bb', 'a\nb', 'see http://x.y', 'WWW.x.y', `a${'\u0301'.repeat(9)}`]) await refused({ name }, 'bad_name');
  const s = saveOf(), f = s.figures[0], many = n => ({ ...s, figures: Array(n).fill(f) });
  for (const save of [null, [], 'x', {}, { ...s, version: 1 }, { ...s, day: 0 }, { ...s, day: 1.5 }, { ...s, figures: [] }, { ...s, figures: [null] }, { ...s, figures: [{ ...f, type: '<img>' }] }, { ...s, figures: [{ ...f, x: '1' }] }, { ...s, figures: [{ ...f, level: 0 }] }, { ...s, figures: [{ ...f, lodgers: -5 }] }, many(5001),
    { ...s, start: { id: 'random', seed: -1 } }, { ...s, start: { id: 'moon' } }, { ...s, junk: 'x'.repeat(256 * 1024) }]) await refused({ save }, 'bad_save');
  const good = png(), p = b => dataUrl(b), cut = good.subarray(0, -1), wrongLength = webp(); wrongLength[4]++;
  for (const picture of [null, 'https://x.y/z.png', 'data:image/svg+xml;base64,PHN2Zz4=', 'data:text/html;base64,PGI+', p(Buffer.from('<html>')), p(cut), p(Buffer.concat([good, Buffer.from('<script>')])), dataUrl(good, 'image/jpeg'), dataUrl(jpeg().subarray(0, -2), 'image/jpeg'), dataUrl(wrongLength, 'image/webp'), p(png(20, 20)), p(png(2000, 100)), p(Buffer.concat([good.subarray(0, 33), Buffer.alloc(210 * 1024)])), p(good).replace('png;', 'png;charset=x;')]) await refused({ picture }, 'bad_picture');
  assert.equal((await share(undefined, { picture: dataUrl(webp(), 'image/webp') })).name, 'Rosewood');
  // Strange keys are data like any other.
  const save = JSON.parse(JSON.stringify(s).replace('{', '{"__proto__":{"day":5},'));
  assert.equal((await share(undefined, { save })).day, 1);
});

test('at most twenty kingdoms, also when many come at once', async () => {
  const as = newDevice(), all = await Promise.all(Array.from({ length: 25 }, () => call('POST', '/v1/fair/kingdoms', { as, body: sharing(), address: '198.51.100.7' })));
  assert.equal(all.filter(r => r.status === 201).length, 20); assert.ok(all.filter(r => r.status !== 201).every(r => r.status === 409 && r.body.error === 'full'));
});
