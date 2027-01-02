// Plays a little in a real browser: npm run test:browser. Needs a connection, and once: npx playwright install --only-shell chromium
import assert from 'node:assert/strict';
import { Game, LANDS } from '../../js/rules/game.js';
import { copyOf, lateSave, saved } from '../player.mjs';
import { anew, awake, begin, button, checkAll, day, goOn, keptDay, night } from './page.mjs';

/** A name on the map and the sign of the island in view tell about it, a tap on the land goes there. */
const namesTell = phone => async browser => {
  const { p, faults } = await goOn(browser, lateSave(), phone ? { viewport: { width: 375, height: 740 }, hasTouch: true, isMobile: true } : {});
  const title = name => p.locator('dialog[open] h2', { hasText: name }), press = (x, y) => phone ? p.touchscreen.tap(x, y) : p.mouse.click(x, y), shut = async () => { await p.keyboard.press('Escape'); await p.locator('dialog[open]').waitFor({ state: 'detached' }); };
  const settled = () => p.waitForFunction(() => !door.flying && [...document.querySelectorAll('.map-name:not([hidden])')].every(e => e.getBoundingClientRect().x > 0)); // with less motion the names are in the corner for one picture
  await p.locator('.here-sign', { hasText: 'Home' }).click(); await title('Home').waitFor();
  assert.equal(await p.locator('[data-k="go-there"]').count(), 0); await shut();
  await p.evaluate(() => door.toggleMap()); const sign = p.locator('.map-name.other', { hasText: 'Greenholm' }); await sign.waitFor(); await settled();
  const r = await sign.boundingBox(); await press(r.x + r.width / 2, r.y + r.height / 2); await title('Greenholm').waitFor(); assert.ok(await p.evaluate(() => door.mapped)); await shut(); assert.ok(await p.evaluate(() => door.mapped));
  await sign.focus(); await p.keyboard.press('Enter'); await title('Greenholm').waitFor();
  await p.locator('[data-k="go-there"]').click(); await p.locator('.here-sign', { hasText: 'Greenholm' }).waitFor();
  await p.evaluate(() => door.toggleMap()); await p.locator('.map-name', { hasText: 'Rosmere' }).waitFor(); await settled();
  const at = await p.evaluate(() => door.screenOf('Coral Cay')); await press(at.x, at.y - 4); await p.locator('.here-sign', { hasText: 'Coral Cay' }).waitFor(); assert.equal(await p.locator('dialog[open]').count(), 0);
  assert.deepEqual(faults, []);
};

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
  async 'every island has a page with its season, and new land has the look of it the same morning'(browser) {
    const { p, faults } = await goOn(browser, lateSave());
    const at = await p.evaluate(async () => {
      const { game } = door, { LANDS } = await import('/js/rules/game.js'), l = LANDS.find(o => o.kind === 'rich'), x = l.x + l.w, y = l.y + 3;
      game.figures.push({ type: 'Landing', x: l.landing.x, y: l.landing.y, level: 1 }); game.settle();
      game.clock = { year: game.year, land: l.name, season: 'winter' }; game.makeGround([0, 1, 2, 3, 4].map(i => ({ x: x + i, y }))); await door.nextDay();
      const { LOOK, PLACES } = await import('/js/world/figures.js'), { data } = LOOK.uPlaces.value.image, own = [0, 1, 2, 3, 4].map(i => Math.round(data[((y + PLACES / 2) * PLACES + x + i + PLACES / 2) * 4 + 3] / 2.55));
      return { name: l.name, own };
    });
    assert.deepEqual(at.own, [100, 100, 100, 50, 0]);
    await p.keyboard.press('Escape');
    await p.evaluate(() => door.showSea('mine'));
    await p.locator(`[data-k="go-island-${at.name}"]`).click();
    await p.getByText('Winter now').waitFor(); await p.getByText('Plants never age here', { exact: false }).waitFor();
    assert.deepEqual(faults, []);
  },
  'a name on the map tells about its island, a tap on the land goes there': namesTell(false),
  'the same with a finger on a phone': namesTell(true),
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
    // Each touch says itself when it was: where pictures take long, two real taps come too far apart to be quick.
    const hand = await p.context().newCDPSession(p), start = Date.now() / 1000;
    const touch = (type, touchPoints, after) => hand.send('Input.dispatchTouchEvent', { type, touchPoints, timestamp: start + after });
    for (const [i, [x, y]] of taps.entries()) for (const after of [i * 2, i * 2 + 0.2]) { await touch('touchStart', [{ x, y }], after); await touch('touchEnd', [], after + 0.05); }
    await p.waitForFunction(() => window.taps.kept.length === 8);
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
  async 'jetties on a crowded shore keep clear of each other'(browser) {
    const g = new Game(copyOf(lateSave())), coral = LANDS.find(l => l.kind === 'coral'), { x, y, size } = coral, arm = (x0, x1, y0, y1) => { const out = []; for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) out.push({ x: i, y: j }); return out; };
    if (!g.figureAt(coral.landing.x, coral.landing.y)) g.figures.push({ type: 'Landing', x: coral.landing.x, y: coral.landing.y, level: 1 });
    g.money = 1e9; const h = new Game(copyOf(g));
    h.makeGround([...arm(x - 3, x - 1, y, y + 1), ...arm(x + size, x + size + 2, y + 3, y + 3), ...arm(x, x, y + size, y + size + 2)]); h.nextDay(); h.money = 1e9; // three arms, with a corner between each two
    for (const t of arm(x - 3, x + size + 2, y, y + size + 2)) h.place('Pearlery', t.x, t.y);
    const { p, faults } = await goOn(browser, copyOf(h));
    const { all, alone, together } = await p.evaluate(async () => {
      const { JETTY, jettyOf, planJetties, tangled } = await import('/js/world/sea/jetties.js'), { shoreSides } = await import('/js/rules/kingdom.js');
      const shore = door.game.figures.filter(f => f.type === 'Pearlery' || f.type === 'Landing').filter(f => JETTY.has(f.type) && shoreSides(f.x, f.y).length);
      return { all: shore.length, alone: tangled(shore.map(f => jettyOf(f.x, f.y))), together: tangled([...planJetties(shore).values()]) };
    });
    assert.ok(all > 20 && alone > 5, `${all} jetties, ${alone} would cross`); assert.equal(together, 0);
    assert.deepEqual(faults, []);
  },
  async 'in Polish'(browser) {
    const { p, faults } = await begin(browser, { save: saved('young'), locale: 'pl-PL' });
    await button(p, 'Graj dalej').or(button(p, 'Kontynuuj')).first().waitFor();
    assert.deepEqual(faults, []);
  },
  async 'the example towns in "How to play" are drawn, and the kingdom stays as it was'(browser) {
    const { p, faults } = await goOn(browser, lateSave(), { viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true });
    const look = () => p.evaluate(async () => { const { LANDS } = await import('/js/rules/land/lands.js'); return JSON.stringify([door.game, LANDS.map(l => [l.name, l.x, l.y]), door.world.moment]); }), before = await look();
    await button(p, /^Menu/).click(); await button(p, /How to play/).click();
    await button(p, /Whole quarters/).click();
    const drawn = () => p.locator('.example-picture canvas').evaluate(c => { const { data } = c.getContext('2d').getImageData(0, 0, c.width, c.height); return new Set(Array.from({ length: 400 }, (_, i) => data.slice(i * 5760, i * 5760 + 3).join())).size; });
    await p.getByText('Mill: $2,269 a day').waitFor(); assert.ok(await drawn() > 50, 'the picture is empty');
    await button(p, 'Small pond').click(); await p.getByText('Mill: $210 a day').waitFor(); assert.ok(await drawn() > 50, 'the picture is empty');
    await p.getByRole('tab', { name: 'Market' }).click(); await p.getByText(/^Market: \$/).waitFor();
    assert.ok(await p.evaluate(() => { const paper = document.querySelector('.dialog-help .paper'); return paper.scrollWidth <= paper.clientWidth; }), 'the page is wider than the paper');
    assert.equal(await look(), before);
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
