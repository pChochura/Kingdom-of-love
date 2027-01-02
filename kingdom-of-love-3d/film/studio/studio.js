// The Studio over the running game: fly, keep points, and the camera goes from one to the next. See film/README.md.
import { h } from '/js/ui/dom.js';
import { Game } from '/js/rules/game.js';
import { holdsKingdom, readLink } from '/js/saves/transfer.js';
import { createFlight } from './fly.js';
import { createMarks } from './marks.js';
import { LONGEST, MOVES, PACES, poseAt, SEASONS, secondsOf, SHAPES, shotFrom, towards, WEATHERS } from './shot.js';
import { createStage } from './stage.js';

const DRAFT = 'studio-draft', GUIDES = 'studio-guides', GAP = 3, LEAST = 0.1, DEG = 180 / Math.PI;
const NAMES = { smooth: 'Curve', straight: 'Line', cut: 'Cut', even: 'Even', start: 'Soft start', stop: 'Soft stop', both: 'Soft both', dry: 'Dry spell', cold: 'Cold snap', heat: 'Heatwave' };
const nameOf = id => NAMES[id] ?? id[0].toUpperCase() + id.slice(1), clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v)), cents = v => Math.round(v * 100) / 100;
const clock = hour => `${String(Math.floor(hour) % 24).padStart(2, '0')}:${String(Math.floor(hour % 1 * 60)).padStart(2, '0')}`;

/** Asks the server of the Studio, see film/studio.mjs. */
async function ask(what, body) {
  const r = await fetch('/studio/' + what, body === undefined ? {} : { method: 'POST', body: JSON.stringify(body) }).catch(() => { throw new Error('The Studio was closed in the terminal. Start it again: npm run studio'); });
  const answer = await r.json(); if (!r.ok) throw new Error(answer.error); return answer;
}
const kept = (key, or) => { try { return JSON.parse(localStorage.getItem(key)) ?? or; } catch { return or; } };

export async function openStudio(film) {
  const { page } = film, { camera, renderer, world } = page;
  await new Promise(done => document.head.append(h('link', { rel: 'stylesheet', href: '/film/studio/studio.css', onload: done, onerror: done }))); // the picture is measured beside the panel
  film.begin(); for (const d of document.querySelectorAll('dialog[open]')) d.close(); // a greeting would slow the picture down
  const stage = createStage(film);

  // ---- the shot, and the way back
  let shot = shotFrom(kept(DRAFT)), chosen = null, t = 0, playing = false, through = false, picking = false, looped = false, clean = false; // through: seen through the camera of the shot, or from the free one
  let before = [], after = [], last = JSON.stringify(shot);
  /** Something has changed. Changes of the same thing that follow closely are one step back. */
  let sort = '', when = 0;
  function changed(kind = '') {
    const text = JSON.stringify(shot); if (text === last) return draw();
    if (!kind || kind !== sort || performance.now() - when > 900) { before.push(last); if (before.length > 200) before.shift(); }
    after = []; last = text; sort = kind; when = performance.now(); localStorage.setItem(DRAFT, text); draw();
  }
  function step(from, to) { if (!from.length) return; to.push(last); last = from.pop(); shot = shotFrom(JSON.parse(last)); sort = ''; localStorage.setItem(DRAFT, last); if (typeof chosen === 'number' && chosen >= shot.points.length || chosen === 'aim' && !shot.aim) chosen = null; t = Math.min(t, secondsOf(shot)); draw(true); }
  function open(next) { shot = next; chosen = null; t = 0; playing = false; if (shot.points.length) enter(); else leave(); changed(); draw(true); }

  // ---- the page: the picture, the panel beside it and the seconds below
  const over = h('div', { class: 'over' }), frame = h('div', { class: 'frame' }, h('i', { class: 'thirds' }), h('i', { class: 'shorts' }, h('b', {}), h('b', {}), h('b', {}))), hint = h('p', { class: 'st-hint' });
  const side = h('div', { class: 'st-side' }), below = h('div', { class: 'below' }), root = h('div', { id: 'studio' }, over, frame, hint, side, below); document.body.append(root);
  const flight = createFlight(over, { free: () => !marks.busy, onMove: leave, onClick: press });
  const marks = createMarks({ scene: world.inner.scene, camera, over, onDrag: pull, onDrop: () => changed() });
  if (shot.points[0]) flight.set(poseAt(shot, 0)); else { const v = camera.position.toArray(), to = towards(v, page.controls.target.toArray()); flight.set({ at: v, ...to, roll: 0, fov: 40 }); }

  /** Into the camera of the shot. What is left of the flight must not throw it out again. */
  function enter() { through = true; flight.rest(); }
  /** Out of the camera of the shot, into the free one, which starts right there. */
  function leave() { if (playing && !through) return; if (through && shot.points.length) flight.set(poseAt(shot, t)); if (through || playing) { through = playing = false; drawBelow(); } }
  const spotOf = e => { const r = over.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2]; };
  function press(e) {
    if (picking) { const at = marks.ground(...spotOf(e)); if (!at) return say('That is the sky. Choose something on the ground.'); picking = false; shot.aim = at.map(cents); chosen = 'aim'; leave(); return changed(); }
    if (through) return; const hit = marks.at(...spotOf(e)); if (typeof hit === 'number') return choose(hit, false); chosen = hit; draw();
  }
  function pull(what, at) { if (what === 'aim') shot.aim = at; else if (shot.points[what]) shot.points[what].at = at; marks.draw(shot, chosen); }
  /** see: whether to look through the camera there. */
  function choose(i, see = true) { chosen = i; playing = false; t = shot.points[i].t; if (see) enter(); draw(); }

  const view = () => { const { at, yaw, pitch, roll, fov } = through && poseAt(shot, t) || flight.pose; return { at: at.map(v => Math.round(v * 1000) / 1000), yaw, pitch, roll, fov }; };
  /** Keeps what is seen as a point: after the last one, or between two when the time stands there. */
  function keep() {
    const { points } = shot, end = secondsOf(shot), inside = points.length > 1 && t > LEAST && t < end - LEAST && points.every(p => Math.abs(p.t - t) >= LEAST);
    if (points.length && !inside && end + GAP > LONGEST) return say(`A shot lasts at most ${LONGEST} seconds.`);
    const point = { t: !points.length ? 0 : inside ? cents(t) : cents(end + GAP), ...view(), move: 'smooth', pace: 'even' }; points.push(point); points.sort((a, b) => a.t - b.t);
    chosen = points.indexOf(point); t = point.t; playing = false; changed(); say(points.length === 1 ? 'Point 1 kept. Fly on and press K again.' : `Point ${chosen + 1} kept at ${point.t.toFixed(1)} s. Space plays the shot.`);
  }
  function update() { const p = shot.points[chosen]; if (!p) return say('Choose a point first.'); Object.assign(p, view()); changed(); say(`Point ${chosen + 1} is where you are now.`); }
  function remove() {
    if (chosen === 'aim') { shot.aim = null; chosen = null; return changed(); }
    if (!shot.points[chosen]) return; shot.points.splice(chosen, 1); const first = shot.points[0]?.t ?? 0; for (const p of shot.points) p.t = cents(p.t - first);
    chosen = null; t = Math.min(t, secondsOf(shot)); if (!shot.points.length) leave(); changed();
  }
  /** Moves a point in time. along: all later ones go with it. */
  function retime(i, to, along) {
    const { points } = shot, p = points[i]; if (!i || !p) return;
    const was = p.t, room = along ? LONGEST - (secondsOf(shot) - was) : points[i + 1] ? points[i + 1].t - LEAST : LONGEST; p.t = cents(clamp(to, points[i - 1].t + LEAST, room));
    if (along) for (const q of points.slice(i + 1)) q.t = cents(q.t + p.t - was); t = p.t;
  }
  function play() { if (shot.points.length < 2) return say('A shot needs two points. Fly somewhere and press K.'); playing = !playing; if (playing && t >= secondsOf(shot) - 0.01) t = 0; drawBelow(); }
  function see() { if (!shot.points.length) return say('There is no point yet. Press K to keep the first one.'); if (through) leave(); else enter(); drawBelow(); }

  let silent = 0;
  function say(text) { hint.textContent = text; hint.classList.add('on'); clearTimeout(silent); silent = setTimeout(() => hint.classList.remove('on'), 4500); }
  const safely = f => async (...a) => { try { await f(...a); } catch (e) { say(e.message); } };

  // ---- how the picture lies on the page: as large as there is room for, and the frame of the film in its middle
  const guides = { thirds: false, shorts: false, ...kept(GUIDES) }; let high = 1, tall = 1;
  function layout() {
    root.classList.toggle('clean', clean); const w = innerWidth - (clean ? 0 : side.offsetWidth), hh = innerHeight - (clean ? 0 : below.offsetHeight), [a, b] = SHAPES[shot.shape], edge = clean ? 0 : 20;
    tall = Math.min(hh - 2 * edge, (w - 2 * edge) * b / a); high = hh; const wide = tall * a / b;
    Object.assign(over.style, { width: w + 'px', height: hh + 'px' }); Object.assign(frame.style, { width: wide + 'px', height: tall + 'px', left: (w - wide) / 2 + 'px', top: (hh - tall) / 2 + 'px' });
    frame.classList.toggle('with-thirds', guides.thirds); frame.classList.toggle('with-shorts', guides.shorts && shot.shape === '9:16');
    camera.aspect = w / hh; camera.updateProjectionMatrix(); renderer.setSize(w, hh); world.inner.resize(w, hh); page.figures3D.recull(); page.across.recull();
  }
  addEventListener('resize', layout);
  /** The picture is taller than the frame, so it has to be wider as well, for the frame to hold just what the film will. */
  const widened = p => ({ ...p, fov: 2 * Math.atan(Math.tan(p.fov / DEG / 2) * high / tall) * DEG });

  film.each = dt => {
    stage.hold(); if (playing) { const end = secondsOf(shot); t += dt; if (t >= end) { if (looped) t %= end; else { t = end; playing = false; } } moveHead(); }
    if (!playing || !through) flight.update(dt);
    const own = poseAt(shot, t); film.stand(widened(through && own || flight.pose)); marks.update(!through && !clean, own);
  };

  // ---- the panel
  const pick = (label, list, value, run, names = nameOf) => h('label', { class: 'row' }, h('span', {}, label), h('select', { onchange: e => run(e.target.value) }, list.map(v => h('option', { value: v, selected: v === value }, names(v)))));
  const slide = (label, [least, most, by], value, words, run) => { const told = h('output', {}, words(value)); return h('label', { class: 'row' }, h('span', {}, label), h('input', { type: 'range', min: least, max: most, step: by, value, oninput: e => { const v = +e.target.value; told.textContent = words(v); run(v); } }), told); };
  const tick = (label, on, run) => h('label', { class: 'tick' }, h('input', { type: 'checkbox', checked: on, onchange: e => run(e.target.checked) }), h('span', {}, label));
  const press1 = (label, run, more = {}) => h('button', { type: 'button', onclick: run, ...more }, label);
  const field = (label, value, run, more) => h('label', { class: 'row' }, h('span', {}, label), h('input', { type: 'number', value, onchange: e => { const v = e.target.valueAsNumber; if (Number.isFinite(v)) run(v); else draw(); }, ...more }));
  const part = (title, ...what) => h('section', {}, h('h2', {}, title), what), percent = v => `${Math.round(v * 100)}%`;
  const shelf = h('section', { class: 'shelf', hidden: true }), film1 = h('section', { class: 'film' }), points = h('section', { class: 'points' }), upper = h('div'), lower = h('div'); side.append(upper, points, lower, film1, shelf);

  /** Season, weather and light are shown at once. */
  const worldTo = (key, slowly) => v => { shot.look[key] = v; stage.dress(shot.look, slowly); changed('look ' + key); };
  function drawPanel() {
    const { look } = shot;
    upper.replaceChildren(
      h('section', {}, h('input', { class: 'name', 'aria-label': 'Name of the shot', value: shot.name, maxlength: 60, onchange: e => { shot.name = e.target.value.trim() || 'New shot'; changed(); drawPanel(); } }),
        h('div', { class: 'buttons' }, press1('New', () => open(shotFrom({ shape: shot.shape, look: shot.look }))), press1('Open…', safely(showShots)), press1('Save', safely(saveShot)), press1('Kingdom…', showKingdom))),
      part('World', pick('Season', SEASONS, look.season, worldTo('season', true)), pick('Weather', WEATHERS, look.weather, worldTo('weather', true)),
        pick('Strength', ['1', '2', '3'], String(look.severity), v => worldTo('severity', true)(+v), v => ['Mild', 'Usual', 'Harsh'][v - 1]),
        slide('Time', [0, 24, 0.25], look.hour, clock, worldTo('hour')), slide('Mist', [0, 1, 0.05], look.mist, percent, worldTo('mist')), tick('Clouds', look.clouds, worldTo('clouds'))),
      part('Frame', pick('Shape', Object.keys(SHAPES), shot.shape, v => { shot.shape = v; changed(); layout(); drawPanel(); }, v => ({ '9:16': '9:16 Shorts, Reels', '16:9': '16:9 YouTube', '1:1': '1:1 Square', '4:5': '4:5 Feed' })[v]),
        h('div', { class: 'ticks' }, tick('Thirds', guides.thirds, v => guide('thirds', v)), shot.shape === '9:16' && tick('Room for Shorts buttons', guides.shorts, v => guide('shorts', v)))));
    lower.replaceChildren(part('Film',
      pick('Pictures', ['60', '30'], String(shot.rate), v => { shot.rate = +v; changed(); }, v => `${v} a second`), pick('Size', ['', 'x'], shot.large ? 'x' : '', v => { shot.large = Boolean(v); changed(); }, v => SHAPES[shot.shape].map(n => v ? n * 2 : n).join(' × '))));
  }
  function guide(key, on) { guides[key] = on; localStorage.setItem(GUIDES, JSON.stringify(guides)); layout(); }
  function drawPoints() {
    const p = shot.points[chosen], i = chosen;
    points.replaceChildren(h('h2', {}, p ? `Point ${i + 1} of ${shot.points.length}` : 'Camera'),
      h('div', { class: 'buttons' }, press1('Keep point  K', keep, { class: 'main' }), p && press1('Move here  U', update), (p || chosen === 'aim') && press1('Delete', remove)),
      ...(p ? [i > 0 && field('Second', p.t, v => { retime(i, v, false); changed(); }, { min: 0, max: LONGEST, step: 0.1 }),
        slide('Zoom', [-90, -8, 1], -p.fov, v => `${Math.round(-v)}°`, v => { p.fov = -v; enter(); t = p.t; changed('fov'); }), slide('Tilt', [-45, 45, 1], p.roll * DEG, v => `${Math.round(v)}°`, v => { p.roll = v / DEG; enter(); t = p.t; changed('roll'); }),
        i < shot.points.length - 1 && pick('To the next', MOVES, p.move, v => { p.move = v; changed(); drawPoints(); }), i < shot.points.length - 1 && p.move !== 'cut' && pick('Speed', PACES, p.pace, v => { p.pace = v; changed(); })] : []).filter(Boolean),
      h('div', { class: 'row' }, h('span', {}, 'Looks at'), h('div', { class: 'buttons' }, press1(picking ? 'Click the spot…' : shot.aim ? 'Other spot' : 'Choose a spot', () => { picking = !picking; drawPoints(); }, { class: picking ? 'on' : '' }), shot.aim && press1('Free', () => { shot.aim = null; if (chosen === 'aim') chosen = null; changed(); }))));
    root.classList.toggle('picking', picking);
  }

  // ---- shots and kingdoms
  const shut = () => { shelf.hidden = true; };
  function show(title, ...what) { shelf.replaceChildren(h('h2', {}, title), ...what, press1('Close', shut)); shelf.hidden = false; }
  async function saveShot() { const { name } = await ask('shot', shot); say(`Saved as film/shots/${name}.json`); }
  async function showShots() {
    const list = await ask('shots'); show('Saved shots', list.length ? h('div', { class: 'st-list' }, list.map(n => press1(n, safely(async () => { open(shotFrom(await ask('shot?name=' + encodeURIComponent(n)))); shut(); })))) : h('p', {}, 'Nothing is saved yet.'));
  }
  function showKingdom() {
    const text = h('textarea', { rows: 4, placeholder: 'Paste the link of “Move to another browser”, or a saved kingdom' });
    const load = safely(async words => {
      let save; try { save = holdsKingdom(words) ? await readLink(words) : JSON.parse(words); Game.check(save); } catch { throw new Error('That is not a kingdom.'); }
      await ask('kingdom', save); location.reload();
    });
    show('Film another kingdom', h('p', {}, 'The Studio works on a copy. Your shot stays as it is.'), text, h('div', { class: 'buttons' }, press1('Load', () => load(text.value), { class: 'main' }),
      h('label', { class: 'file' }, 'From a file…', h('input', { type: 'file', accept: '.json', onchange: async e => { const f = e.target.files[0]; if (f) load(await f.text()); } }))));
    text.focus();
  }

  // ---- making the film
  let watching = false;
  async function make(still) {
    const from = still ? shotFrom({ ...shot, points: [{ t: 0, ...view(), move: 'cut', pace: 'even' }], aim: null }) : shot;
    if (!still && shot.points.length < 2) throw new Error('A film needs two points. Fly somewhere and press K.');
    await ask('film', { shot: from, still: still ? 0 : null }); watch();
  }
  async function watch() { if (watching) return; watching = true; try { for (let job; job = await ask('film'), drawFilm(job), job?.state === 'busy';) await new Promise(r => setTimeout(r, 400)); } catch (e) { say(e.message); drawFilm(null); } finally { watching = false; } }
  function drawFilm(job) {
    const busy = job?.state === 'busy';
    film1.replaceChildren(...[busy ? h('div', {}, h('progress', { max: 1, value: job.all ? job.done / job.all : 0 }), h('p', {}, job.all ? `${job.done} of ${job.all} pictures` : 'Opening the game…')) : h('div', { class: 'buttons' }, press1('Make the film', safely(() => make(false)), { class: 'main' }), press1('Picture of this view', safely(() => make(true)))),
      busy && press1('Stop', safely(() => ask('stop', null))), job?.state === 'failed' && h('p', { class: 'bad' }, job.error), job?.state === 'stopped' && h('p', {}, 'Stopped.'),
      job?.state === 'ready' && h('p', {}, 'Ready: ', h('a', { href: `/film/out/${encodeURIComponent(job.name)}`, target: '_blank' }, job.name), h('small', {}, job.file))].filter(Boolean));
  }

  // ---- the seconds
  const head = h('i', { class: 'head' }), ruler = h('div', { class: 'ruler' }), dots = h('div', { class: 'dots' }), track = h('div', { class: 'track' }, ruler, dots, head), bar = h('div', { class: 'bar' }), time = h('output', { class: 'time' }); below.append(bar, track); let span = 10;
  const moveHead = () => { head.style.left = t / span * 100 + '%'; time.textContent = `${t.toFixed(1)} / ${secondsOf(shot).toFixed(1)} s`; };
  function drawBelow() {
    bar.replaceChildren(press1(playing ? 'Pause' : 'Play', play, { class: 'main play' }), time, press1(through ? 'Through the camera' : 'Free camera', see, { class: through ? 'on' : '', title: 'V' }), tick('Loop', looped, v => { looped = v; }),
      h('span', { class: 'gap' }), press1('Undo', () => step(before, after), { disabled: !before.length }), press1('Redo', () => step(after, before), { disabled: !after.length }),
      h('details', { class: 'keys' }, h('summary', {}, 'Keys'), h('dl', {}, [['W A S D', 'Fly'], ['Q E', 'Down, up'], ['Drag', 'Look around'], ['Right drag', 'Sideways'], ['Wheel', 'Nearer, farther'], ['Shift, Alt', 'Faster, slower'], ['Z C', 'Tilt'], ['- =', 'Zoom'], ['K', 'Keep a point'], ['U', 'Move the chosen point here'], ['Delete', 'Delete it'], ['Space', 'Play'], ['V', 'Through the camera or free'], ['H', 'Hide the Studio'], ['⌘Z, ⇧⌘Z', 'Undo, redo']].map(([k, what]) => [h('dt', {}, k), h('dd', {}, what)]))));
    if (!dragged) span = Math.max(10, Math.ceil(secondsOf(shot) * 1.15));
    const every = span <= 20 ? 1 : span <= 60 ? 5 : 30; ruler.replaceChildren(...Array.from({ length: Math.floor(span / every) + 1 }, (_, i) => h('span', { style: `left:${i * every / span * 100}%` }, `${i * every}`)));
    dots.replaceChildren(...shot.points.map((p, i) => h('button', { type: 'button', class: `st-dot ${p.move}${i === chosen ? ' chosen' : ''}`, style: `left:${p.t / span * 100}%`, 'data-i': i, 'aria-label': `Point ${i + 1}, second ${p.t}` }, `${i + 1}`))); moveHead();
  }
  let dragged = null; const second = e => { const r = track.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width, 0, 1) * span; };
  track.addEventListener('pointerdown', e => { const dot = e.target.closest('.st-dot'), i = dot ? +dot.dataset.i : null; playing = false; track.setPointerCapture(e.pointerId); dragged = { i, x: e.clientX, on: false }; if (dot) choose(i, through); else { t = Math.min(second(e), secondsOf(shot)); drawBelow(); } });
  track.addEventListener('pointermove', e => { if (!dragged) return; if (dragged.i === null) { t = Math.min(second(e), secondsOf(shot)); return moveHead(); } if (!dragged.on && Math.abs(e.clientX - dragged.x) < 4) return; dragged.on = true; retime(dragged.i, second(e), e.shiftKey); drawBelow(); });
  for (const end of ['pointerup', 'pointercancel']) track.addEventListener(end, () => { if (!dragged) return; const { on } = dragged; dragged = null; if (on) changed(); else drawBelow(); });

  function draw(all = false) { marks.draw(shot, chosen); drawPoints(); drawBelow(); if (all) { stage.dress(shot.look, true); drawPanel(); layout(); } }

  // ---- the keys and the mouse belong to the Studio: the game below hears nothing of them
  const DO = { KeyK: keep, KeyU: update, KeyV: see, Space: play, Delete: remove, Backspace: remove, KeyH() { clean = !clean; layout(); }, Escape() { if (clean) { clean = false; layout(); } else if (!shelf.hidden) shut(); else if (picking) { picking = false; drawPoints(); } else { chosen = null; draw(); } } };
  let mouse = false; // what was used last
  function pressed(e) {
    mouse = false; const field = e.target.closest?.('input:not([type=checkbox], [type=range], [type=file]), textarea, select');
    if (field) { if (e.code === 'Enter' && field.tagName === 'INPUT' || e.code === 'Escape') field.blur(); return; }
    if (e.metaKey || e.ctrlKey) { if (e.code === 'KeyZ') { e.preventDefault(); if (e.shiftKey) step(after, before); else step(before, after); } else if (e.code === 'KeyS') { e.preventDefault(); safely(saveShot)(); } return; }
    if (flight.key(e, true)) return e.preventDefault();
    if (e.code === 'Space' && e.target.closest?.('button, summary, input')) return; // it presses what has the focus
    if (DO[e.code] && !e.repeat) { e.preventDefault(); DO[e.code](); }
  }
  window.studioHears = e => { e.stopImmediatePropagation(); if (e.type === 'keydown') pressed(e); else if (e.type === 'keyup') flight.key(e, false); }; // of the page hidden or shown nobody hears: no welcome after a while, and no other tab takes over
  addEventListener('blur', () => flight.rest());
  for (const type of ['pointerdown', 'pointerup', 'pointermove', 'click', 'wheel', 'touchstart', 'touchend']) root.addEventListener(type, e => e.stopPropagation());

  // After the mouse, the keys go back to the camera: Space plays, and does not press the same button again. Who goes through the panel with Tab keeps their place.
  root.addEventListener('pointerdown', () => { mouse = true; }, true);
  for (const type of ['click', 'change']) root.addEventListener(type, e => { if (mouse && (type === 'change' || e.target.closest('button'))) document.activeElement?.blur(); });

  stage.dress(shot.look); draw(true); watch().then(() => film1.childElementCount || drawFilm(null));
  if (!shot.points.length) say('Fly with W A S D and the mouse. K keeps where you are as the first point.');
  window.studio = { /** For the checks. */ get shot() { return shot; }, get t() { return t; }, set t(v) { t = v; moveHead(); }, get through() { return through; }, flight, marks };
}
