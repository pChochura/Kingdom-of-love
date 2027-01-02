// Breaks the game on purpose, in a real browser: whatever happens, no kingdom may be lost and the player has to be able to go on. See game.test.mjs.
import assert from 'node:assert/strict';
import { saved } from '../player.mjs';
import { anew, awake, begin, button, checkAll, day, goOn, keptDay, night } from './page.mjs';

checkAll('when something breaks', {
  async 'a night that fails halfway is taken back, and can be tried again'(browser) {
    const { p, faults } = await goOn(browser, saved('young')), money = await p.evaluate(() => door.game.money), kept = await p.evaluate(() => localStorage.getItem('kingdom-of-love'));
    await p.evaluate(() => { const { game } = door; game.nextDay = () => { game.day += 1; game.money = -5; throw new Error('broken on purpose'); }; });
    await night(p);
    await p.getByRole('dialog').getByText('Something went wrong').waitFor();
    assert.deepEqual(await p.evaluate(() => [door.game.day, door.game.money, door.busy]), [20, money, false]);
    assert.deepEqual(JSON.parse(await p.evaluate(() => localStorage.getItem('kingdom-of-love'))).figures, JSON.parse(kept).figures);
    await p.waitForFunction(() => document.querySelector('dialog .link-field')?.value.startsWith('http'));
    await p.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
    await night(p); await awake(p, 21);
    assert.equal(faults.length, 1, String(faults)); assert.match(faults[0], /broken on purpose/);
  },
  async 'a morning that cannot be shown does not cost the day'(browser) {
    const { p, faults } = await goOn(browser, saved('young'));
    await p.evaluate(() => { const { raiseLand } = door.world; door.world.raiseLand = () => { door.world.raiseLand = raiseLand; throw new Error('broken on purpose'); }; });
    await night(p); await awake(p, 21);
    assert.equal(await keptDay(p), 21);
    await p.getByText('Autumn begins').waitFor();
    assert.equal(faults.length, 1, String(faults));
  },
  async 'some pictures that fail are passed over, a world that no longer moves is told'(browser) {
    const { p } = await goOn(browser, saved('young'));
    await p.evaluate(() => { const { world } = door, { update } = world; window.calls = 0; world.update = (...a) => { if (++calls < 4) throw new Error('broken on purpose'); update(...a); }; });
    await p.waitForFunction(() => calls > 12);
    assert.equal(await p.getByRole('dialog').count(), 0);
    await p.evaluate(() => { door.world.update = () => { throw new Error('broken on purpose'); }; });
    await p.getByRole('dialog').getByText('The game can no longer draw your kingdom.').waitFor();
    await anew(p, () => p.getByRole('dialog').getByRole('button', { name: 'Load the game again' }).click());
    assert.equal(await day(p), 20);
  },
  async 'a window left behind by another one writes nothing any more'(browser) {
    const old = await goOn(browser, saved('young')), p = await old.context.newPage();
    await p.goto(browser.home); await p.waitForFunction(() => window.door);
    await button(p, 'Continue').click(); await night(p); await awake(p, 21); await p.getByText('Autumn begins').waitFor();
    const journal = await p.evaluate(() => localStorage.getItem('kingdom-of-love-journal'));
    await anew(old.p, () => old.p.evaluate(() => { door.nextDay(); }));
    assert.equal(await day(old.p), 21);
    assert.equal(await p.evaluate(() => localStorage.getItem('kingdom-of-love-journal')), journal);
  },
  async 'a kingdom that cannot be read is given out as a link, and opens once it can be read'(browser) {
    const broken = { ...saved('young'), figures: 'broken on purpose' }, { p, faults } = await begin(browser, { save: broken });
    await p.evaluate(save => {
      localStorage.setItem('kingdom-of-love-shelf-torn', '{"id":"torn","save":{"day":');
      localStorage.setItem('kingdom-of-love-shelf-mended', JSON.stringify({ id: 'mended', name: 'Mended', day: null, at: 1, save, journal: [] }));
    }, saved('young'));
    await button(p, 'Saved kingdoms').click();
    const unread = p.locator('.kingdom', { hasText: 'This kingdom cannot be read.' }), held = [];
    assert.equal(await unread.count(), 2);
    for (const i of [0, 1]) { // played last first: the torn one no longer knows when that was
      await unread.nth(i).getByRole('button', { name: 'Get a link' }).click();
      await p.waitForFunction(() => document.querySelector('dialog .link-field')?.value.startsWith('http'));
      held.push(await p.evaluate(async () => (await import('/js/saves/transfer.js')).readLink(document.querySelector('dialog .link-field').value)));
      await p.keyboard.press('Escape'); await p.locator('.link-field').waitFor({ state: 'detached' });
    }
    assert.deepEqual(held, [JSON.parse(JSON.stringify(broken)), '{"id":"torn","save":{"day":']);
    const kept = await p.evaluate(() => JSON.parse(localStorage.getItem('kingdom-of-love-shelf-mended')));
    assert.equal(kept.day, 20); assert.deepEqual(kept.save, JSON.parse(JSON.stringify(saved('young'))));
    await anew(p, () => p.locator('.kingdom', { hasText: 'Mended' }).getByRole('button', { name: 'Open' }).click());
    assert.equal(await day(p), 20);
    assert.deepEqual(faults, []);
  },
  async 'files that no longer belong to the game leave the store for playing offline'(browser) {
    const { p } = await begin(browser, { worker: true });
    await p.waitForFunction(async () => (await (await caches.open('kingdom-of-love')).keys()).some(r => r.url.endsWith('/js/main.js')));
    await p.evaluate(async () => (await caches.open('kingdom-of-love')).put('js/gone.js', new Response('old')));
    await anew(p, () => p.reload());
    await p.waitForFunction(async () => !(await (await caches.open('kingdom-of-love')).match('js/gone.js')));
    for (const name of ['/js/main.js', '/js/rules/game.js', '/js/world/models/nature.js', '/styles/base.css']) await p.waitForFunction(async name => (await caches.open('kingdom-of-love')).match(name).then(Boolean), name); // it is written anew just now
  },
  async 'the old address still runs the game, with its kingdom, and its links'(browser) {
    const old = 'kingdom-of-love-3d/', { p, faults } = await begin(browser, { save: saved('young') }, old), { day: kept } = saved('young');
    await button(p, 'Continue').click(); assert.equal(await day(p), kept);
    assert.equal(p.url(), browser.home + old); // an installed game that leaves its address is shown inside a browser
    const link = await p.evaluate(() => door.visitLinkFor('Somebody')); assert.ok(link.startsWith(browser.home + old + '#visit='));
    const friend = await begin(browser, {}, link.slice(browser.home.length)); assert.equal(await day(friend.p), kept); assert.deepEqual(friend.faults, []);
    assert.deepEqual(faults, []);
  },
});
