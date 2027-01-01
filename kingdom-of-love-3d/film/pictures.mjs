// The pictures for the stores, in both languages and both sizes: node film/pictures.mjs kingdom.json folder [names of some pictures]
// They come out as folder/<store>/<language>/1-town.jpg and so on. Unlike in the film, the interface stays where it is, and people only say what they say in the game, see js/rules/feelings.js.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { city } from './city.js';
import { ISLANDS, withIslands } from './islands.js';
import { openSet } from './set.mjs';

const [file, out, ...only] = process.argv.slice(2);
/** Google takes up to 1:2 and eight pictures, Apple wants the very size of its largest iPhone. */
const STORES = { 'play-store': { width: 432, height: 768, sharp: 2.5 }, 'app-store': { width: 440, height: 956, sharp: 3 } }, LANGUAGES = ['en', 'pl'];
const isle = type => { const { at: [x, z], size: [w, h] } = ISLANDS.find(i => i.type === type); return { x: x + (w % 2 ? 0 : 0.5), z: z + (h % 2 ? 0 : 0.5) }; };
/** view: from the middle of an island, or of the town. night: 0.5 is midnight. wait: seconds before the picture, here until the heart has turned to the front. says: [line, icon, where on the screen to look for somebody]. */
const PICTURES = {
  '1-town': { season: 'spring', hour: 0.2, wait: 11, view: { x: 0, y: 1.1, z: 0.4, far: 8, high: 1.24, yaw: 1.15 }, says: [['Everything is in bloom.', 'spring', [0.5, 0.72]]] },
  '2-neighbours': { season: 'summer', hour: 0.3, meet: [4, 5.3], view: { x: 3.8, y: 0.75, z: 5.1, far: 4.6, high: 1.34, yaw: 0.1 }, says: [['Meet me at the inn later!', 'heart', 'walker']] },
  '3-treehouse': { season: 'autumn', weather: 'wind', hour: 0.6, at: 'GreatTreehouse', view: { y: 1, far: 13, high: 1.1, yaw: 0.4 }, says: [['Look at the colours of the leaves!', 'autumn', [0.5, 0.68]]] },
  '4-ice-palace': { season: 'winter', weather: 'cold', hour: 0.3, at: 'IcePalace', view: { y: 1, far: 11.5, high: 1.14, yaw: 0.85 }, says: [['Snowball fight, anyone?', 'winter', [0.35, 0.7]]] },
  '5-plan': { season: 'summer', hour: 0.3, plan: 'Sawmill', view: { y: 0, far: 10, high: 0.95, yaw: 0.85 } },
  '6-storm-palace': { season: 'spring', weather: 'storm', hour: 0.9, night: 0.2, at: 'StormPalace', view: { y: 1.2, far: 16, high: 1.08, yaw: 0.6 } },
  '7-winter-night': { season: 'winter', weather: 'cold', hour: 0.9, night: 0.36, view: { x: 0, y: 1, z: 1, far: 15, high: 1.05, yaw: -0.5 }, says: [['Snow outside, warm inside.', 'home', [0.5, 0.66]]] },
  '8-starts': { title: true },
};
// The city of the film was built at once and never played, so what it would need and how its love would change by tomorrow says nothing: that stays hidden.
const STYLE = `.hud .delta, .hud .needs { display: none !important; } .pops { visibility: hidden; } #film { position: fixed; inset: 0; overflow: hidden; pointer-events: none; } #film .pop.says > * { animation: none; } #film .pop.says { animation: none; max-width: 250px; font-size: 17px; translate: -50% -100%; } #film .pop.says::before { translate: var(--tip, 0) 0; }`;

/** The header of the page in the App Store, and the picture in its search results: the town alone, without words, so they fit every language. Apple may cut off all but the middle, and the heart stands there. */
const BANNERS = {
  header: { type: 'png', size: { width: 1920, height: 823 }, hour: 0.9, view: { x: 0, y: 1.05, z: 0, far: 5.5, high: 1.38, yaw: 1, fov: 36 } },
  search: { type: 'jpeg', size: { width: 1920, height: 1280 }, hour: 0.2, view: { x: 0, y: 1, z: 0.3, far: 9, high: 1.2, yaw: 1, fov: 36 } },
};

/** Runs in the page: gets everything ready for one picture. */
async function arrange({ season, weather = 'fair', hour, night = null, wait = 7, view, at, plan, meet, says = [] }) {
  const { page } = film, { tr } = await import('/js/language/lang.js'), { h, icon } = await import('/js/ui/dom.js'), { HOME } = await import('/js/world/measures.js');
  page.tools.stop(); document.getElementById('film').replaceChildren();
  film.weather(weather); film.season(season); film.light(hour, night); film.noClouds(); film.thinSteam();
  let middle = at ?? { x: 0, z: 0 }, pair = null;
  if (plan) {
    // beside many trees, and far from others of its kind
    const trees = s => page.game.figures.reduce((n, f) => n + (Math.max(Math.abs(f.x - s.x), Math.abs(f.y - s.y)) < 4 ? f.type === plan ? -9 : /Tree|Conifer/.test(f.type) ? 1 : 0 : 0), 0), [spot] = page.game.spots(plan).filter(s => Math.hypot(s.x - HOME, s.y - HOME) < 9).sort((a, b) => trees(b) - trees(a));
    page.tools.startPlacing(plan, spot); middle = { x: spot.x - HOME, z: spot.y - HOME };
  }
  film.look({ fov: 40, ...view, x: (view.x ?? 0) + middle.x, z: (view.z ?? 0) + middle.z });
  film.run(wait); // for the snow to fall, and for people to come out
  if (meet) { pair = film.meet(meet, 2); film.run(2); pair.talk(); for (let i = 0; i < 30; i++) { pair.alone(); film.run(1 / 60); } }
  for (const [line, sign, who] of says) {
    const spots = pair ? [pair[who]] : [...film.folk().values()], near = s => { const q = page.toScreen(s.x, s.y, s.z); return pair ? 0 : Math.hypot(q.x / innerWidth - who[0], (q.y / innerHeight - who[1]) * 1.5) + (q.y / innerHeight < who[1] - 0.12 ? 9 : 0); }; // rather further down than in front of what the picture is about
    const s = spots.sort((a, b) => near(a) - near(b))[0]; if (!s) throw new Error(`Nobody is there to say: ${line}`);
    const p = page.toScreen(s.x, s.y + (pair ? s.size * 0.24 : 0.03), s.z), el = h('div', { class: 'pop says' }, icon(sign), h('span', { class: 'pop-text' }, tr(line)));
    document.getElementById('film').append(el);
    const half = el.offsetWidth / 2, x = Math.max(half + 14, Math.min(innerWidth - half - 14, p.x));
    el.style.transform = `translate3d(${x}px, ${p.y}px, 0)`; el.style.setProperty('--tip', `${Math.max(18 - half, Math.min(half - 18, p.x - x))}px`);
  }
}

const town = withIslands(city(JSON.parse(await readFile(file, 'utf8')))), save = { ...town, money: 48250, rank: 6, guest: null, nextVisitDay: 9999, nextWishDay: 9999 }, set = await openSet();
const wanted = Object.entries(PICTURES).filter(([name]) => !only.length || only.includes(name));
await Promise.all(Object.entries(STORES).flatMap(([store, size]) => LANGUAGES.map(async language => {
  const folder = join(out, store, language), shoot = async (p, name) => writeFile(join(folder, `${name}.jpg`), await p.screenshot({ type: 'jpeg', quality: 93 }));
  await mkdir(folder, { recursive: true });
  const views = wanted.filter(([, v]) => !v.title);
  if (views.length) {
    const p = await set.load(save, { language, phone: true, ...size });
    await p.evaluate(() => document.querySelector('link[href="/film/film.css"]').remove()); await p.addStyleTag({ content: STYLE });
    for (const [name, v] of views) { await p.evaluate(arrange, { ...v, at: v.at && isle(v.at) }); await shoot(p, name); }
  }
  for (const [name] of wanted.filter(([, v]) => v.title)) { // what somebody new sees first
    const p = await set.load(null, { language, phone: true, ...size }), wait = () => p.evaluate(async () => { for (let i = 0; i < 250; i++) { tick(1000 / 30); await new Promise(r => setTimeout(r, 16)); } });
    await wait(); await p.evaluate(() => document.querySelector('.title .btn-rose').click()); await wait(); if (store === 'app-store') await p.addStyleTag({ content: '.title-small { visibility: hidden; }' }); // an iPhone has no online kingdoms yet, see js/online/config.js
    await shoot(p, name);
  }
})));
await Promise.all(Object.entries(BANNERS).filter(([name]) => !only.length || only.includes(name)).map(async ([name, { type, size, ...v }]) => {
  const p = await set.load(save, { ...size, sharp: 2 }); await p.evaluate(arrange, { season: 'spring', wait: 11, ...v });
  await mkdir(join(out, 'app-store'), { recursive: true }); await writeFile(join(out, 'app-store', `${name}.${type === 'png' ? 'png' : 'jpg'}`), await p.screenshot({ type, ...(type === 'jpeg' && { quality: 93 }) }));
}));
await set.close();
