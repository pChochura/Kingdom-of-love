// From the screen to the ground and back: what lies under a finger, and where a spot of the world is seen.
import * as THREE from 'three';
import { LANDS, landAt } from '../rules/game.js';
import { HOME } from '../world/measures.js';
import { spotOf } from '../world/models/all.js';

/** Drops labels that would lie on top of an earlier one; the colour of the figure still tells what it gets. */
export function apart(labels) {
  const kept = [];
  for (const l of labels) if (kept.every(k => Math.abs(k.y - l.y) > 26 || Math.abs(k.x - l.x) > 14 + 3.6 * (k.text.length + l.text.length) + (k.kind || l.kind ? 16 : 0))) kept.push(l);
  return kept;
}

/** Spots of the screen and spots of the world. */
export function addPointing(page) {
  const { camera, world, figures3D, across } = page;

  const ray = new THREE.Raycaster(), ground0 = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), v = new THREE.Vector3();
  function toScreen(x, y, z) {
    v.set(x, y, z).project(camera);
    return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, visible: v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1 };
  }
  /** Hands over what is in view, with its place on the screen. Asked every frame, so an empty list is told only once. */
  const told = new WeakMap();
  function onScreen(list, height, tell) {
    if (!list.length && told.get(list) === 0) return;
    told.set(list, list.length);
    const seen = [];
    for (const item of list) { const { x, z } = spotOf(item.figure ?? item), p = toScreen(x, height, z); if (p.visible) seen.push({ ...item, x: p.x, y: p.y }); }
    tell(seen);
  }
  const cursor = new THREE.Vector2();
  /** Where a point of the screen meets the ground, or a level that many tiles above it, or null: it may point at the sky. */
  function groundAt(clientX, clientY, height = 0) {
    ground0.constant = -height;
    ray.setFromCamera(cursor.set(clientX / innerWidth * 2 - 1, 1 - clientY / innerHeight * 2), camera);
    return ray.ray.intersectPlane(ground0, v);
  }
  /** The tile under a point of the screen, on land or not; null far out at sea. height: for what stands on the tiles. */
  function tileAt(clientX, clientY, height) {
    const p = groundAt(clientX, clientY, height);
    return p && Math.abs(p.x) < 120 && Math.abs(p.z) < 120 ? { x: Math.round(p.x + HOME), y: Math.round(p.z + HOME) } : null;
  }
  function pick(clientX, clientY) {
    const p = groundAt(clientX, clientY), tile = tileAt(clientX, clientY), inside = tile && landAt(tile.x, tile.y);
    const body = figures3D.pick(ray.ray), figure = body && [...page.shown].find(([, entry]) => entry.body === body || entry.pile === body)?.[0];
    const far = !body && across.pick(ray.ray), island = far ? LANDS.find(l => [...page.sights.values()].includes(far) ? l.kind === 'storm' : l.old) : p && world.islandAt(p.x, p.z);
    return { figure: figure || (inside && page.game.figureAt(tile.x, tile.y)) || null, tile: inside ? tile : null, island };
  }
  // Safari would zoom the page all the same. Should it be zoomed anyway, fingers may zoom it everywhere, the map too, until it is back.
  const zoomed = () => visualViewport.scale > 1.01;
  addEventListener('gesturestart', e => { if (!zoomed()) e.preventDefault(); });
  // Two quick taps zoom as well: touch-action only stops that where it stops scrolling too, or lets fingers zoom. So the second tap is taken from the browser, and its click is made here.
  let touch = null, tapped = null;
  addEventListener('touchstart', e => { const [t] = e.touches; touch = e.touches.length === 1 ? { x: t.clientX, y: t.clientY, t: e.timeStamp } : null; }, { passive: true });
  addEventListener('touchend', e => {
    const [{ clientX: x, clientY: y }] = e.changedTouches, near = (p, by) => Math.hypot(x - p.x, y - p.y) < by;
    const tap = touch && !e.touches.length && e.timeStamp - touch.t < 350 && near(touch, 10), second = tap && tapped && e.timeStamp - tapped.t < 500 && near(tapped, 60);
    touch = null; tapped = tap ? { x, y, t: e.timeStamp } : null;
    if (!second || zoomed() || !e.cancelable || e.defaultPrevented || e.target.closest('input:not([type=checkbox], [type=radio]), textarea')) return; // the map does without clicks, and words are chosen with two taps
    e.preventDefault();
    if (!e.target.closest(':disabled')) e.target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, view: window, detail: 1, clientX: x, clientY: y }));
  }, { passive: false });
  const tellZoom = () => document.documentElement.classList.toggle('zoomed', zoomed());
  visualViewport.addEventListener('resize', tellZoom);
  tellZoom();
  // A reload starts at the normal size. Safari brings the old zoom back with the scroll position, and looks at the scale again only when the words of the tag change.
  history.scrollRestoration = 'manual';
  if (zoomed()) document.querySelector('meta[name=viewport]').content += ', minimum-scale=1';

  Object.assign(page, { toScreen, onScreen, groundAt, tileAt, pick });
}
