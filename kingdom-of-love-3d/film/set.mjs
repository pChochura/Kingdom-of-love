// The film set: the real game in a real browser, with a clock that only moves when the film asks for the next picture. So a film never stutters, and the same script gives the same film.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('..', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const FAR = ['cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'], MINE = '127.0.0.1';
/** Lets the director in. Only this server adds it; what players get has no such door. */
const DOOR = '\nimport { direct } from "/film/director.js"; window.film = direct(page);\n';
export const WIDE = 540, HIGH = 960, SHARP = 2; // a phone held upright: 1080 by 1920 pixels, with words as large as on a phone

/** Before the game loads: time stands still between two pictures, and chance always falls the same way. */
function standStill({ save, seed, language }) {
  if (save) localStorage.setItem('kingdom-of-love', save); localStorage.setItem('kingdom-of-love-language', language);
  let now = 1000, queue = [], nr = 0, n = seed;
  performance.now = () => now;
  window.requestAnimationFrame = f => { queue.push([++nr, f]); return nr; };
  window.cancelAnimationFrame = id => { queue = queue.filter(([i]) => i !== id); };
  Math.random = () => { n = n + 0x6D2B79F5 | 0; let t = Math.imul(n ^ n >>> 15, 1 | n); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const born = new Map(); // what moves by CSS follows the same clock
  window.tick = ms => {
    now += ms; const list = queue; queue = [];
    for (const [, f] of list) f(now);
    for (const a of document.getAnimations()) { if (!born.has(a)) { born.set(a, now); a.pause(); } a.currentTime = now - born.get(a); }
  };
}

export async function openSet() {
  const server = createServer(async (req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/\/$/, '/index.html');
    try {
      let body = await readFile(join(root, path));
      if (path === '/js/main.js') body += DOOR;
      if (path === '/js/world/world.js') body = String(body).replace('return { get night()', 'return { inner: world, get night()'); // the director also steers the ships
      if (path === '/js/world/people.js') body = String(body).replace('return { sync, update, warm, outside,', 'return { all: people, carts: carts.all, sync, update, warm, outside,').replace('return { sync, update, warm };', 'return { all: carts, sync, update, warm };'); // and the villagers and the carts
      if (path === '/js/sound/sound.js') body += '\nexport { createBand, SOUNDS };\n'; // for the music of the film, see score.js
      res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream' }).end(body);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise(done => server.listen(0, MINE, done));
  const browser = await chromium.launch({ args: ['--use-angle=metal'] });
  /** A page with this kingdom on it, ready to be filmed. Without a kingdom it stays at the title. */
  async function load(save, { seed = 7, language = 'en', width = WIDE, height = HIGH, sharp = SHARP, phone = false } = {}) {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: sharp, isMobile: phone, hasTouch: phone, locale: 'en-GB', serviceWorkers: 'block' });
    await context.route(url => url.hostname !== MINE && !FAR.includes(url.hostname), route => route.abort()); // never the server that real players use
    await context.addInitScript(standStill, { save: save && JSON.stringify(save), seed, language });
    const p = await context.newPage();
    p.on('pageerror', e => console.error('page:', String(e.stack).slice(0, 400)));
    await p.goto(`http://${MINE}:${server.address().port}/`);
    await p.waitForFunction(() => window.film, null, { polling: 100 });
    await p.evaluate(() => document.fonts.ready);
    if (save) await p.evaluate(() => { film.begin(); film.run(4); });
    return p;
  }
  return { load, close: async () => { await browser.close(); server.close(); } };
}
