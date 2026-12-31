// Plays a little in a real browser: npm run test:browser. Needs a connection, and once: npx playwright install --only-shell chromium
import assert from 'node:assert/strict';
import { Game, LANDS } from '../../js/rules/game.js';
import { copyOf, lateSave, saved } from '../player.mjs';
import { anew, awake, begin, button, checkAll, day, goOn, keptDay, night } from './page.mjs';

checkAll('the game', {
  async 'a new kingdom: build, sleep, and find it again after a reload'(browser) {
    const { p, faults } = await begin(browser);
    await button(p, 'Start a new kingdom').click();
    await anew(p, () => button(p, /^Start$/).click());
    assert.equal(await day(p), 1);
    const before = await p.evaluate(() => door.game.figures.length);
    await p.evaluate(() => { const [x, y] = door.game.places('House')[0]; door.game.place('House', x, y); });
    await p.evaluate(() => door.nextDay());
    await awake(p, 2);
    assert.equal(await keptDay(p), 2);
    await anew(p, () => p.reload());
    assert.equal(await day(p), 2);
    assert.ok(await p.evaluate(() => door.game.figures.length) > before);
    assert.deepEqual(faults, []);
  },
  async 'a night in a saved kingdom, with its news'(browser) {
    const { p, faults } = await goOn(browser, saved('young'));
    await night(p); await awake(p, 21);
    await p.getByText('Autumn begins').waitFor();
    assert.equal(await keptDay(p), 21);
    assert.deepEqual(faults, []);
  },
  async 'two quick taps press twice and are kept from zooming the page'(browser) {
    const { p, faults } = await goOn(browser, saved('young'), { hasTouch: true });
    const taps = await p.evaluate(() => {
      const box = document.createElement('dialog'), seen = window.taps = { clicks: 0, checks: 0, kept: [] };
      box.innerHTML = '<button style="width:150px;height:60px"><span>Press</span></button><label style="display:block;height:60px"><input type="checkbox">Choose</label><button disabled style="width:150px;height:60px">Not now</button><p style="height:60px">Words</p>';
      box.addEventListener('click', e => { if (e.target.closest('button')) seen.clicks++; }); box.addEventListener('change', () => { seen.checks++; });
      addEventListener('touchend', e => seen.kept.push(e.defaultPrevented));
      document.body.append(box); box.showModal();
      return [...box.children].map(e => { const r = e.getBoundingClientRect(); return [r.x + 40, r.y + 30]; });
    });
    for (const [x, y] of taps) {
      await p.touchscreen.tap(x, y); await p.touchscreen.tap(x, y);
      await p.waitForTimeout(600);
    }
    assert.deepEqual(await p.evaluate(() => window.taps), { clicks: 2, checks: 2, kept: [false, true, false, true, false, true, false, true] });
    assert.deepEqual(faults, []);
  },
  async 'a large kingdom late in the game, and a wonder to follow'(browser) {
    const { p, faults } = await goOn(browser, lateSave());
    await night(p); await awake(p, 51);
    await p.evaluate(() => door.showWonders());
    await button(p, 'Follow').click();
    await button(p, 'Following').waitFor();
    assert.deepEqual(faults, []);
  },
  async 'a kingdom on another map, at home and on a visit'(browser) {
    /** The lands of the page, and whether the world drew each of them. */
    const lands = p => p.evaluate(async () => { const { LANDS } = await import('/js/rules/land/lands.js'); return LANDS.map(l => [l.name, l.x, l.y, Boolean(door.world.centreOf(l))]); });
    const save = copyOf(new Game(null, 4242, 'normal', { id: 'random', seed: 77 })), mine = LANDS.map(l => [l.name, l.x, l.y, true]);
    const { p, context, faults } = await begin(browser, { save });
    assert.deepEqual(await lands(p), mine);
    const link = await p.evaluate(() => door.visitLinkFor('Ada'));
    await p.evaluate(() => localStorage.removeItem('kingdom-of-love')); // the visitor has no kingdom, so the map can only come from the link
    const guest = await context.newPage();
    await guest.goto(link); await guest.waitForFunction(() => window.door);
    await guest.getByText('Ada').first().waitFor();
    assert.deepEqual(await lands(guest), mine);
    assert.deepEqual(faults, []);
  },
  async 'on a phone nothing sticks out, and a day can be played'(browser) {
    const { p, faults } = await goOn(browser, saved('young'), { viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true });
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the page is wider than the screen');
    const box = await button(p, /^Next day/).boundingBox();
    assert.ok(box.x >= 0 && box.x + box.width <= 360 && box.y + box.height <= 640, JSON.stringify(box));
    await night(p); await awake(p, 21);
    assert.deepEqual(faults, []);
  },
  async 'in Polish'(browser) {
    const { p, faults } = await begin(browser, { save: saved('young'), locale: 'pl-PL' });
    await button(p, 'Graj dalej').or(button(p, 'Kontynuuj')).first().waitFor();
    assert.deepEqual(faults, []);
  },
  async 'looking around in the kingdom of somebody else changes nothing here'(browser) {
    const home = await begin(browser, { save: saved('young') }), link = await home.p.evaluate(() => door.visitLinkFor('Ada')), mine = await home.p.evaluate(() => localStorage.getItem('kingdom-of-love'));
    const p = await home.context.newPage();
    await p.goto(link); await p.waitForFunction(() => window.door);
    await p.getByText('Ada').first().waitFor();
    assert.equal(await button(p, /^Next day/).isVisible(), false);
    assert.equal(await p.evaluate(() => localStorage.getItem('kingdom-of-love')), mine);
    assert.deepEqual(home.faults, []);
  },
});
