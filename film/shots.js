// The film: one take, without a cut. view(t) is where the camera is at second t, during(t) what the director does meanwhile, LINES what is said.
// Only the seven wonders melt into each other. For that the film is recorded in two passes, which differ in nothing but the island they are at: 0 sees the first, third, fifth and seventh, 1 those between.
// The camera goes the same way around the middle of each, so the wonder stays where it is in the picture while everything around it changes. A pass moves on to its next island while only the other one is seen.
// Spots are those of the scene: the heart monument of the town stands at 0,0, and z grows towards the south.
import { ISLANDS } from './islands.js';

const smooth = (a, b, t) => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
const between = (a, b, k) => Object.fromEntries(Object.keys(a).map(n => [n, a[n] + (b[n] - a[n]) * k]));
/**
 * A way of the camera through [second, view], without a jerk anywhere. Values that a later point leaves out stay as they were.
 * calm: it never goes further than its points, so it can linger between two that are close together.
 */
function way(points, calm = false) {
  const all = []; for (const [t, v] of points) all.push([t, { fov: 40, ...all.at(-1)?.[1], ...v }]);
  const rise = (i, k) => (all[i + 1][1][k] - all[i][1][k]) / (all[i + 1][0] - all[i][0]);
  const slope = (i, k) => {
    if (calm) { if (!i || i === all.length - 1) return 0; const a = rise(i - 1, k), b = rise(i, k); return a * b > 0 ? 2 * a * b / (a + b) : 0; }
    const a = all[Math.max(0, i - 1)], b = all[Math.min(all.length - 1, i + 1)]; return (b[1][k] - a[1][k]) / (b[0] - a[0]);
  };
  return t => {
    let i = 0; while (i < all.length - 2 && t > all[i + 1][0]) i++;
    const [t0, a] = all[i], [t1, b] = all[i + 1], h = t1 - t0, s = Math.max(0, Math.min(1, (t - t0) / h)), out = {};
    for (const k in a) out[k] = (2 * s ** 3 - 3 * s * s + 1) * a[k] + (s ** 3 - 2 * s * s + s) * h * slope(i, k) + (3 * s * s - 2 * s ** 3) * b[k] + (s ** 3 - s * s) * h * slope(i + 1, k);
    return out;
  };
}

// ---------- when
/** The second each part begins; arrive: at each of the islands. */
const STAND = 2.4, FIRST = 26.4;
export const CUES = { growing: 0, dawn: 16.8, people: 19.2, away: 24, wonders: FIRST, heart: 45.6, arrive: ISLANDS.map((_, i) => FIRST + i * STAND) };
export const SECONDS = 52.8, TITLE = 47.6;
/** What the sign says below the title, and whether the film opens with it: for so many seconds, over the finished city, which then melts into the first few houses. */
export const EDITIONS = { short: { pitch: 'Play free in your browser', lead: 0 }, store: { pitch: 'Build your own kingdom', lead: 2.4 } };
/** How long one wonder takes to melt into the next. */
export const MELT = 0.6;
/** The island of a pass at a second. */
const isleAt = (t, pass) => { let i = pass; while (i + 2 < ISLANDS.length && t > CUES.arrive[i + 1] + MELT + 0.1) i += 2; return i; };
/** Which pass is seen at a second, and when the second one is: [from, to], with a melt at both ends. */
export const passAt = t => t < 0 ? 'opening' : t < FIRST ? 0 : Math.min(ISLANDS.length - 1, Math.floor((t - FIRST) / STAND)) % 2;
export const SECOND = CUES.arrive.flatMap((from, i) => i % 2 ? [[from, from + STAND + MELT]] : []);

// ---------- where
const growing = way([[0, { x: 0, y: 0.3, z: 10, far: 17, high: 1.43, yaw: -0.5 }], [2.4, { x: 0, y: 0.4, z: 7, far: 11.5, high: 1.34, yaw: -0.36 }], [5, { x: 0.2, y: 0.4, z: 3, far: 8, high: 1.25, yaw: -0.15, fov: 42 }], [8.6, { x: 0, y: 0.3, z: 1.2, far: 13, high: 1.1, yaw: 0.2, fov: 45 }], [12.6, { x: 0, y: 0.1, z: -0.6, far: 19.5, high: 1.02, yaw: 0.52, fov: 46 }], [16.8, { x: 0, y: 0.3, z: 0.4, far: 15, high: 1.1, yaw: 0.8, fov: 44 }], [19.6, { x: 2, y: 0.4, z: 3, far: 10, high: 1.2, yaw: 0.8, fov: 42 }]]);
/** Where two villagers meet, in front of the market; when one of them sets out, and when they are there. */
const MEET = [4, 5.3], OUT = 18.2, MET = 20.6;
/** Along with the one who walks. */
function street(t) {
  const left = MET - Math.max(OUT, t), k = smooth(19, 24, t);
  return { x: MEET[0] - 0.26 * (left + Math.sqrt(left * left + 0.1)), y: 0.56, z: MEET[1] - 0.2, far: 3.9 - 0.9 * k, high: 1.4, yaw: 0.5 - 0.55 * k, fov: 40 };
}
const mid = ({ at: [x, z], size: [w, h] }) => ({ x: x + (w % 2 ? 0 : 0.5), z: z + (h % 2 ? 0 : 0.5) });
/** Around the middle of a wonder, whichever it is. */
const round = way([[FIRST, { x: 0, y: 0.6, z: 0, far: 13, high: 1.06, yaw: 0.1 }], [35, { y: 0.9, far: 14, yaw: 0.4 }], [44, { y: 1.1, far: 15.5, yaw: 0.7 }]], true);
const wonder = (t, pass) => { const v = round(t), m = mid(ISLANDS[isleAt(t, pass)]); return { ...v, x: v.x + m.x, z: v.z + m.z }; };
const home = way([[43, { x: -4, y: 1, z: 1, far: 11, high: 1.2, yaw: 0.8 }], [46.1, {}], [47.8, { x: 0, y: 1.15, z: 0, far: 4.4, high: 1.42, yaw: 1.3 }], [SECONDS, { y: 1.7, far: 5.2, high: 1.46, yaw: 1 }]], true);
/** The finished city before the film begins, in the seconds before 0: back from the heart to the shore, and from there on along with the camera of the film. */
function opening(t) {
  if (t >= 0) return growing(t);
  const a = growing(0), b = growing(0.05), before = Object.fromEntries(Object.keys(a).map(k => [k, a[k] + (b[k] - a[k]) * 20 * t]));
  return between({ x: 0, y: 2.2, z: 0, far: 12 - 0.3 * (t + 2.4), high: 1.15, yaw: -0.5, fov: 40 }, before, smooth(-2, 0, t));
}
export function view(t, pass = 0) {
  if (pass === 'opening') return opening(t);
  if (t < 22) return between(growing(t), street(t), smooth(16.4, 19.6, t));
  if (t < 35) return between(street(t), wonder(t, pass), smooth(23.7, 26.6, t));
  return between(wonder(t, pass), home(t), smooth(43.4, 46.3, t));
}

// ---------- what happens
/** From then on: the season, and the weather that comes with it. */
const YEAR = [[6.4, 'summer'], [9, 'autumn'], [11.6, 'winter'], [16.6, 'spring'], [44, 'summer', 'fair']];
/** The season and the weather over each island. */
const OVER = [['spring'], ['summer'], ['summer', 'heat'], ['autumn', 'wind'], ['autumn', 'rain'], ['winter', 'cold'], ['spring', 'storm']];
/** The hour of the day, 0 to 1, at a second: [second, hour]. After the first night it goes on until the evening. */
const HOURS = [[18.6, 0], [20.4, 0.28], [26, 0.34], [31, 0.55], [34, 0.68], [38, 0.74], [41, 0.9], [60, 0.9]];
const hourAt = t => { let i = 0; while (i < HOURS.length - 2 && t > HOURS[i + 1][0]) i++; const [[a, from], [b, to]] = [HOURS[i], HOURS[i + 1]]; return from + (to - from) * Math.max(0, Math.min(1, (t - a) / (b - a))); };

export function begin(film, pass) {
  if (pass === 'opening') { film.season('summer'); film.light(0.34); film.thinSteam(); film.noClouds(); film.look(view(-2.4, pass)); film.run(10); return { pass }; }
  film.season('spring'); film.grow(0); film.light(0.06); film.thinSteam(); film.look(view(0)); film.run(8);
  Object.assign(film.page.world.inner.mist, { much: 0.5, age: 0, left: 1, lifted: false });
  return { season: 0, frame: 0, pass, isle: 0 };
}
export function during(t, s, film) {
  if (s.pass === 'opening') return;
  const { mist, momentOf } = film.page.world.inner, next = YEAR[s.season];
  if (next && t > next[0]) { s.season++; film.weather(next[2] ?? 'fair'); film.season(next[1], true); }
  const isle = t < FIRST ? 0 : isleAt(t, s.pass), there = isle !== s.isle;
  if (there) { s.isle = isle; film.weather(OVER[isle][1] ?? 'fair'); film.season(OVER[isle][0]); }
  if (t < 7) mist.left = 1 - smooth(1.5, 6, t);
  const k = (t - 4.8) / 8.2; if (k > 0 && k < 1.03 && s.frame++ % 4 === 0) film.grow(Math.min(1, k ** 1.15));
  // the light: a long day while the town grows, a night, a quick dawn, and the day of the journey, with a storm at its end
  if (t < 13) film.light(0.06 + 0.84 * smooth(3, 13, t));
  else if (t < 16.2) film.light(0.9, momentOf(0.9) + (0.34 - momentOf(0.9)) * smooth(13, 15.4, t));
  else if (t < HOURS[0][0]) film.light(0, 0.34 + (momentOf(0) - 0.34) * smooth(16.2, HOURS[0][0], t));
  else { const evening = s.isle === ISLANDS.length - 1 ? 1 - smooth(43.8, 46.2, t) : 0, h = hourAt(t); if (evening > 0) film.light(h, momentOf(h) + (0.15 - momentOf(h)) * evening); else film.light(h); }
  if (there) { film.look(view(t, s.pass)); film.run(6); } // nobody sees it: time for the snow to fall
  if (t > 16.4 && !s.clear) { s.clear = true; film.noClouds(); }
  // the street
  if (t >= OUT && !s.walker) Object.assign(s, film.meet(MEET, MET - OUT));
  if (s.walker && t < 24.5) s.alone();
  if (t >= OUT && t < 20 && !s.cart) s.cart = film.cart(MEET[0] + 1.5 - 0.42 * (t - OUT), 4.9);
  if (t >= MET && !s.talking) { s.talking = true; s.talk(); }
}

// ---------- what is said
const by = who => s => s[who] && { x: s[who].x, y: s[who].y + s[who].size * 0.24, z: s[who].z };
/** Somebody on an island, so far from the middle of its wonder. */
const over = (i, x, y, z) => { const m = mid(ISLANDS[i]); return () => ({ x: m.x + x, y, z: m.z + z }); };
export const LINES = [
  { from: 1, to: 3.6, icon: 'heart', text: 'One small island.\nJust right for us!', near: [0.5, 0.5] }, { from: 5.2, to: 7.6, icon: 'home', text: 'We need more houses!', near: [0.6, 0.45] },
  { from: 8.6, to: 11, icon: 'people', text: 'So many new faces!', near: [0.55, 0.5] }, { from: 12.4, to: 15, icon: 'winter', text: 'Did you see the snow?', near: [0.5, 0.55] },
  ...[['walker', 'sheaf', 'I brought you bread!'], ['waiting', 'heart', 'Aww, I loaf you!'], ['walker', 'sheaf', 'That was crumby.']].map(([who, icon, text], i) => ({ from: MET + 0.1 + i * 1.1, to: MET + 1.15 + i * 1.1, icon, text, size: 0.8, at: by(who) })),
  { from: 26.5, to: 28.5, icon: 'ship', text: 'Come and see our\nseven wonders!', at: over(0, 0, 1.9, 0) },
  { from: 39, to: 40.8, icon: 'heart', text: 'May I have\nthis dance?', at: over(5, 0.1, 0.25, 2.7) },
  { from: 41.4, to: 43.5, icon: 'star', text: 'All seven are ours!', at: over(6, 0, 0.3, 3) },
];
