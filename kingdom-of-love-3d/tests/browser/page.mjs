// The game in a real browser, for the checks in this folder. It comes from this folder, with three.js and the fonts from where players get them.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { chromium } from 'playwright';

/** Without a graphics card, as at GitHub, every picture takes long. */
const SLOW = Boolean(process.env.CI) || process.platform !== 'darwin';
const root = fileURLToPath(new URL('../..', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const FAR = ['cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'], kept = new Map(); // address -> what came from there, asked for once for all pages
/** Lets a check look into the game and break it. Only this server adds it; what players get has no such door. */
const DOOR = '\nwindow.door = { get game() { return page.game; }, get busy() { return page.busy; }, world: page.world, battles: page.battles, nextDay: page.nextDay, linkFor: () => page.orders.onLink(), visitLinkFor: async name => (await import("/js/saves/transfer.js")).visitLinkFor(page.game, name), get mapped() { return page.mapped; }, get flying() { return Boolean(page.flight); }, toggleMap: () => page.toggleMap(), screenOf: async name => { const { LANDS } = await import("/js/rules/game.js"), at = page.world.centreOf(LANDS.find(l => l.name === name)); return page.toScreen(at.x, 0, at.z); }, showSea: tab => page.ui.showSea(page.game, tab), showWonders: () => page.ui.showKingdom(page.game, "wonders") };\n';

async function open() {
  const server = createServer(async (req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/\/$/, '/index.html');
    try {
      let body = await readFile(join(root, path));
      if (path === '/js/main.js') body += DOOR;
      res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream' }).end(body);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  const browser = await chromium.launch({ args: SLOW ? ['--enable-unsafe-swiftshader'] : ['--use-angle=metal'] }), home = `http://127.0.0.1:${server.address().port}/`;
  /** A new player's page. faults: what went wrong on it, for assert.deepEqual(faults, []). */
  async function page({ save, worker = false, ...options } = {}) {
    const context = await browser.newContext({ locale: 'en-GB', viewport: { width: 900, height: 600 }, reducedMotion: 'reduce', deviceScaleFactor: SLOW ? 0.4 : 1, serviceWorkers: worker ? 'allow' : 'block', ...options }), faults = [];
    context.setDefaultTimeout(SLOW ? 120000 : 30000);
    await context.route(url => url.host !== new URL(home).host, async route => { // never the server that real players use
      const url = route.request().url();
      if (!FAR.includes(new URL(url).host)) return route.abort();
      if (!kept.has(url)) kept.set(url, fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 Chrome/140' } }).then(async r => ({ status: r.status, contentType: r.headers.get('content-type'), headers: { 'access-control-allow-origin': '*' }, body: Buffer.from(await r.arrayBuffer()) })));
      await kept.get(url).then(answer => route.fulfill(answer), () => route.abort()).catch(() => {}); // the page may be gone
    });
    if (save) await context.addInitScript(text => { if (!localStorage.getItem('kingdom-of-love')) localStorage.setItem('kingdom-of-love', text); }, JSON.stringify(save));
    const p = await context.newPage();
    p.on('pageerror', e => faults.push(String(e.stack))); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) faults.push(m.text()); });
    return { p, context, faults };
  }
  return { home, page, close: async () => { await browser.close(); server.close(); } };
}

// ---- for the checks
export const button = (p, name) => p.getByRole('button', { name }).first();
export const day = p => p.evaluate(() => door.game.day);
export const keptDay = p => p.evaluate(() => JSON.parse(localStorage.getItem('kingdom-of-love')).day);
export const awake = (p, n) => p.waitForFunction(n => !door.busy && door.game.day === n, n);
/** Opens the page and waits for the game. */
export async function begin(browser, options, address = '') {
  const page = await browser.page(options);
  await page.p.goto(browser.home + address);
  await page.p.waitForFunction(() => window.door);
  return page;
}
/** Goes on with a kingdom that was saved. */
export async function goOn(browser, save, options) { const page = await begin(browser, { save, ...options }); await button(page.p, 'Continue').click(); return page; }
/** Does something that loads the page anew, and waits for the game there. */
export async function anew(p, work) {
  await p.evaluate(() => { window.before = true; });
  await work();
  await p.waitForFunction(() => window.door && !window.before, null, { polling: 100 });
}
export const night = p => button(p, /^Next day/).click();

/** Runs the checks of a file, some at a time: { name: async browser => ... }. */
export const checkAll = (title, checks) => test(title, { concurrency: SLOW ? 1 : 2 }, async t => {
  const browser = await open();
  try { await Promise.all(Object.entries(checks).map(([name, check]) => t.test(name, { timeout: SLOW ? 300000 : 90000 }, async () => {
    const opened = [], page = async options => { const made = await browser.page(options); opened.push(made.context); return made; };
    try { await check({ ...browser, page }); } finally { await Promise.all(opened.map(c => c.close())); } // a page left open goes on drawing, and slows down all the others
  }))); } finally { await browser.close(); }
});
