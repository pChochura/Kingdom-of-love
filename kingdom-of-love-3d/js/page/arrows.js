// Where help is needed: rings around figures, and arrows to what is out of view.
import * as THREE from 'three';
import { LANDS, landAt } from '../rules/game.js';
import { middleOf } from '../rules/kingdom.js';
import { visited } from '../saves/visit.js';
import { HOME } from '../world/measures.js';
import { spotOf } from '../world/models/all.js';

/** What the player is pointed at. */
export function addArrows(page) {
  const { camera, ground, controls, toScreen, flyTo, isAway } = page;

  /** Glides to some figures and draws rings around them; from a list, to those on the land of the first. */
  function showOnMap(figures) {
    const near = figures.filter(f => landAt(f.x, f.y) === landAt(figures[0].x, figures[0].y)), mean = k => near.reduce((n, f) => n + middleOf(f)[k], 0) / near.length - HOME;
    if (!near.length) return;
    flyTo(mean('x'), mean('y'));
    ground.pulse(figures, { times: 3, after: page.flight ? page.flight.time * 0.7 : 0 });
  }
  let urgent = [], arrowsAt = ''; // troubles that cannot wait, and the view they were last pointed at from
  function findUrgent() {
    urgent = visited ? [] : page.game.troubles.filter(t => t.urgent && (t.figure || t.figures)).map(t => ({ id: t.id, text: t.text, figures: t.figures ?? [t.figure] }));
    arrowsAt = 'new'; // told again, also when there are none left
    page.hangSigns();
  }
  /** The island of the open sea the player looks at, or null: prices there count for themselves. */
  function landHere() {
    const x = controls.target.x + HOME, y = controls.target.z + HOME;
    return LANDS.find(l => l.shape && x > l.x - 2 && x < l.x + l.w + 1 && y > l.y - 2 && y < l.y + l.h + 1 && page.game.isOpen(l)) ?? null;
  }
  const seen = new THREE.Vector3(); // a spot from the camera
  let priced = null; // the island whose prices are shown
  function notePrices() { const here = landHere(); if (here !== priced) { priced = here; page.ui.updatePrices(); } }
  /** Tells the interface in which direction the urgent ones out of view are, and the first island; angle: radians, 0 to the right, clockwise. */
  function pointAway() {
    const away = isAway();
    if (!urgent.length && !away && !arrowsAt) return;
    const view = [...camera.position.toArray(), ...camera.quaternion.toArray(), innerWidth, innerHeight].map(n => n.toFixed(3)).join() + urgent.length;
    if (view === arrowsAt) return;
    arrowsAt = urgent.length || away ? view : '';
    const arrows = [];
    const add = (id, text, x, z) => {
      // Seen from the camera, so that it also holds for what lies behind it.
      seen.set(x, 0.4, z).applyMatrix4(camera.matrixWorldInverse);
      const angle = Math.atan2(-seen.y, seen.x), w = innerWidth / 2 - 36, h = innerHeight / 2 - 36, k = Math.min(w / Math.abs(Math.cos(angle)), h / Math.abs(Math.sin(angle)));
      arrows.push({ id, x: innerWidth / 2 + Math.cos(angle) * k, y: innerHeight / 2 + Math.sin(angle) * k, angle, urgent: id !== 'home', text });
    };
    if (away) add('home', visited ? 'Back to the first island' : 'Back to your island', 0, 0);
    for (const { id, text, figures } of urgent) {
      if (figures.some(f => { const { x, z } = spotOf(f); return toScreen(x, 0.4, z).visible; })) continue;
      const { target } = controls, far = f => { const { x, z } = spotOf(f); return Math.hypot(x - target.x, z - target.z); }, f = figures.reduce((a, b) => far(b) < far(a) ? b : a);
      const { x, z } = spotOf(f); add(id, text, x, z);
    }
    page.ui.setArrows(arrows);
  }

  Object.assign(page, { showOnMap, findUrgent, landHere, notePrices, pointAway });
}
