// The virtual camera, inside the page. It moves after everything of the game has moved, so it may go where no player can. What it changes, it changes only in this page: nothing is ever saved.
import { h, icon } from '/js/ui/dom.js';
import { growth } from './city.js';
import { begin, during, EDITIONS, LINES, MELT, SECONDS, TITLE, view as viewAt } from './shots.js';

export const RATE = 60;
const SIZE = 1.75; // of a bubble, beside one in the game: a film is watched from further away

export function direct(page) {
  const { camera, controls, battles, figures3D, pace, world, people } = page;
  let view = { x: 0, y: 0, z: 0, far: 20, high: 0.9, yaw: 0.4, fov: 40 }, pose = null, hour = 0.3, night = null, fast = false, sky = { id: 'fair', severity: 0, day: 1, length: 1, k: 0 };
  /** view: { x, y, z } looked at, far: from how far, high: 0 from above to 1.57 along the ground, yaw: from which side, fov: how wide. */
  const aim = () => {
    if (pose) return stand();
    controls.target.set(view.x, view.y, view.z);
    camera.position.setFromSphericalCoords(view.far, view.high, view.yaw).add(controls.target); camera.lookAt(controls.target);
    if (camera.fov !== view.fov) { camera.fov = view.fov; camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld();
  };
  /** pose: { at: [x, y, z], yaw, pitch, roll, fov }. The game goes on asking what is looked at: for the shadows, the weather around it, and the map, which it must not open. */
  function stand() {
    camera.position.set(...pose.at); camera.rotation.set(pose.pitch, pose.yaw, pose.roll, 'YXZ');
    const { target } = controls; camera.getWorldDirection(target); target.multiplyScalar(target.y < 0 ? Math.max(0.5, Math.min(34, camera.position.y / -target.y)) : 12).add(camera.position);
    if (camera.fov !== pose.fov) { camera.fov = pose.fov; camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld();
  }
  const moved = battles.frame, cull = figures3D.cull, render = world.render;
  battles.frame = dt => { moved(dt); film.each?.(dt); film.own = { x: controls.target.x, z: controls.target.z, far: camera.position.distanceTo(controls.target), yaw: Math.atan2(camera.position.x - controls.target.x, camera.position.z - controls.target.z) }; aim(); if (night !== null) world.setTime(night); };
  figures3D.cull = c => { aim(); cull(c); };
  world.render = rate => { if (!fast) render(rate); };
  Object.defineProperty(pace, 'hour', { get: () => hour });

  // ---- words over the picture: bubbles of the villagers and the sign of the title, both as the game has them
  const words = document.createElement('div'), pitch = h('p', { class: 'pitch' }), title = h('div', { class: 'film-title title' },
    h('div', { class: 'sign board' }, h('h1', {}, h('span', {}, 'Kingdom '), h('span', { class: 'of-love' }, 'of L', icon('heart', 'title-heart'), 've'))), pitch);
  words.id = 'film';
  let at = 0, said = [];
  const bounce = k => k >= 1 ? 1 : 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;
  /** Who stands closest to a place on the screen, 0 to 1 from its left and its top. */
  const closest = ([sx, sy]) => [...film.folk()].map(([id, p]) => { const q = page.toScreen(p.x, p.y, p.z); return [id, Math.hypot(q.x / innerWidth - sx, (q.y / innerHeight - sy) * 1.8)]; }).sort((a, b) => a[1] - b[1])[0]?.[0];
  /** LINES of the film: { from, to, icon, text, size: 1 is usual, near: where on the screen to look for somebody, or at(state, film): a spot of the scene }. */
  function write(t) {
    for (const s of said) {
      const { line } = s, size = SIZE * (line.size ?? 1), on = t >= line.from && t < line.to;
      s.el.hidden = !on; if (!on) continue;
      if (line.near && !s.id) s.id = closest(line.near);
      const spot = line.at ? line.at(film.state) : film.folk().get(s.id); if (spot) s.spot = spot; // indoors by now: it stays where it was
      if (!s.spot) { s.el.hidden = true; continue; }
      const p = page.toScreen(s.spot.x, s.spot.y + 0.03, s.spot.z), half = s.el.offsetWidth * size / 2 + 22, x = Math.max(half, Math.min(innerWidth - half, p.x)), room = s.el.offsetWidth / 2 - 18; // the tip stays on the bubble
      s.el.style.setProperty('--tip', `${Math.max(-room, Math.min(room, (p.x - x) / size))}px`);
      s.el.style.transform = `translate3d(${x}px, ${p.y}px, 0) translate(-50%, -100%) scale(${size * Math.max(0.01, bounce(Math.min(1, (t - line.from) / 0.3)) * Math.min(1, (line.to - t) / 0.15))})`;
    }
    if (t >= TITLE && !title.isConnected) words.append(title); // it swings in by itself
  }

  const film = {
    page,
    begin() {
      Object.defineProperty(page.game, 'weather', { get: () => sky }); // the weather is the director's
      Object.defineProperty(page.game, 'bordered', { get: () => [] }); // no dashed lines on the sea
      page.startPlay(); page.busy = false; controls.enabled = false; controls.minDistance = 0.1; controls.enableDamping = false;
      document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/film/film.css' })); document.body.append(words);
    },
    look(v) { pose = null; view = { ...view, ...v }; },
    /** Puts the camera at a spot of its own, turned and tilted as it likes, see stand(). */
    stand(p) { pose = p; },
    /** each(dt): what the one who films wants to do before every picture. */ each: null,
    light(h, n = null) { hour = h; night = n; },
    /** What the weather is from the next season() on, see WEATHER in the rules. */
    weather(id, severity = 2) { sky = { ...sky, id, severity }; },
    /** The kingdom on a day of this season, in the weather of the director. slowly: one season turns into the other. */
    season(id, slowly = false) { const { game } = page; do game.day = game.day % 200 + 1; while (game.season.id !== id || game.seasonDay !== 3); page.sync(slowly); page.growing.clear(); },
    /** Lets time go by. Only the last second is drawn. */
    run(seconds) { const n = Math.round(seconds * RATE); for (let i = 0; i < n; i++) { fast = i < n - RATE; tick(1000 / RATE); } fast = false; },

    // ---- who and what can be followed
    folk: () => people.outside(page.game),
    /** No cloud drifts in front of the camera. */
    noClouds() { world.inner.cloudy.visible = false; },
    /** Only a little steam over the hot springs. */
    thinSteam() { for (const s of world.inner.steam) { const { set } = s; s.set = (x, z, far, much) => set.call(s, x, z, far, much * 0.08); } },
    /** Brings a cart with a load to x on the road at z, on its way to the west. False as long as there is none. */
    cart(x, z) {
      for (const c of people.carts) if (c.route && c.load) for (let i = 1; i < c.trip.unload; i++) if (Math.abs(c.trip.x[i] - x) < 0.05 && Math.abs(c.trip.z[i] - z) < 0.4 && c.trip.x[i + 1] < c.trip.x[i]) { Object.assign(c, { at: i, timer: 0, full: 1, speed: 0.4, held: 0, leaving: false }); return true; }
      return false;
    },
    /** Somebody walks along to a spot, [x, z], for so many seconds, and somebody else waits there: { walker, waiting, talk() }. */
    meet([x, z], seconds) {
      const WALK = 4, DO = 5, TALK = 6, BASKET = 3, STRAW = 1, SCARF = 3, free = people.all.filter(p => p.used && p.id && !p.child && !p.soldier && !p.leaving && p.town.lands[0].name === 'Home');
      const walker = free.find(p => p.woman), waiting = free.find(p => !p.woman), pace = 0.52;
      const still = { scale: 0.01, inside: null, vigil: false, z, gz: z, wz: z, steps: 0, step: 0, target: null, enter: null, sink: null, partner: null, tool: 0, hold: 0, load: 0, motion: 0, shy: 99, idleNow: false };
      Object.assign(walker, still, { hat: SCARF, x: x - 0.14 - pace * seconds, gx: x - 0.14, wx: x - 0.14, yaw: Math.PI / 2, pace, state: WALK, stay: 99, tool: BASKET, hold: BASKET, faceX: x + 1, faceZ: z });
      Object.assign(waiting, still, { hat: STRAW, x: x + 0.14, gx: x + 0.14, yaw: -2.6, state: DO, timer: 99, faceX: x - 0.3, faceZ: z - 0.5 });
      return { walker, waiting, /** Whoever else comes along in front of these two slips away. */ alone() {
        for (const p of people.all) if (p !== walker && p !== waiting && p.used && p.state !== 0 && Math.abs(p.x - walker.x) < 1.3 && Math.abs(p.z - z) < 0.27) { p.scale -= 0.16; if (p.scale < 0.1) Object.assign(p, { scale: 0, state: 0, timer: 8 }); }
      }, talk() { for (const [p, o] of [[walker, waiting], [waiting, walker]]) Object.assign(p, { state: TALK, partner: o, timer: 99, back: DO }); } };
    },
    /** The town on its way from a few houses, 0, to the whole city, 1. */
    grow(k) {
      const { game, shown, growing } = page, old = new Map([...shown].map(([f, e]) => [f, e.level])), home = f => f.x > -3 && f.x < 17 && f.y > -3 && f.y < 17;
      film.plan ??= growth(game.figures.filter(home)); film.isles ??= game.figures.filter(f => !home(f));
      game.figures = [...film.plan(k).map(([f, level]) => { f.level = level; return f; }), ...film.isles];
      game.recount(); game.batch(() => page.sync(k > 0));
      for (const f of game.figures) { const e = shown.get(f); if (old.has(f) && old.get(f) !== e.level && growing.has(e.body)) growing.set(e.body, 0.16); } // a house that is raised does not begin from nothing
    },

    // ---- the film, see shots.js
    /** Gets everything ready for the first picture of a pass. Returns how many there are. */
    open(pass = 0, edition = 'short') {
      const { lead } = EDITIONS[edition]; pitch.textContent = EDITIONS[edition].pitch;
      if (pass === 'opening') { pitch.remove(); words.replaceChildren(title); at = -lead; film.state = begin(film, pass); return Math.round((lead + MELT) * RATE); }
      said = LINES.map(line => ({ line, el: h('div', { class: 'pop says', hidden: true }, icon(line.icon), h('span', { class: 'pop-text' }, line.text)) })); words.replaceChildren(...said.map(s => s.el)); film.state = begin(film, pass); return Math.round(SECONDS * RATE);
    },
    /** The next picture. */
    next() { during(at, film.state, film); film.look(viewAt(at, film.state.pass)); tick(1000 / RATE); write(at); at += 1 / RATE; },
    /** Goes on by so many pictures that nobody sees. */
    skip(n) { for (let i = 0; i < n; i++) { fast = i < n - 3; film.next(); } fast = false; },
  };
  return film;
}
