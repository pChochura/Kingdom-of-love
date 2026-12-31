// Where the camera looks and how it glides there, past the panels of the interface.
import * as THREE from 'three';
import { reducedMotion } from './device.js';
import { LANDS, SIZE } from '../rules/game.js';

export const clampTo = (v, [lo, hi]) => Math.min(hi, Math.max(lo, v));

/** The way the camera goes. */
export function addCamera(page) {
  const { canvas, camera, controls, CLOSE, toScreen, groundAt } = page;

  const drift = new THREE.Vector3();
  function resetCamera() {
    const far = (innerWidth < innerHeight ? 25 : 18) * clampTo(LANDS[0].size / SIZE, [0.8, 1.3]); // a small home from closer by
    controls.target.set(0, 0, 0.5);
    camera.position.set(0, 0.67, 0.74).multiplyScalar(far).add(controls.target);
  }
  /** Asks the places of the panels, not elementFromPoint: some panels let the finger through to pan the map. */
  const panels = () => [...document.querySelectorAll('#ui :is(.board, .wish, .note, .watch-card, button:not(.map-name))')].map(e => e.getBoundingClientRect());
  const covered = (x, y, all = panels()) => all.some(r => x > r.left && x < r.right && y > r.top && y < r.bottom);
  /** The point nearest to the middle of the screen with nothing of the interface around it. */
  function clearPoint() {
    const w = innerWidth, h = innerHeight, near = 34, points = [], all = panels(); // measured once: it is dear
    for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) points.push([w / 2 + i * w / 12, h / 2 + j * h / 12]);
    return points.sort((a, b) => Math.hypot(a[0] - w / 2, a[1] - h / 2) - Math.hypot(b[0] - w / 2, b[1] - h / 2))
      .find(([x, y]) => [[0, 0], [near, 0], [-near, 0], [0, near], [0, -near]].every(([dx, dy]) => !covered(x + dx, y + dy, all))) ?? [w / 2, h / 2];
  }
  /** Glides the camera to a spot, keeping its distance and angle. The spot ends up where no panel hides it. */
  page.flight = null;
  function flyTo(x, z) {
    const from = controls.target.clone(), to = new THREE.Vector3(x, 0, z), clear = groundAt(...clearPoint())?.clone(), now = distance();
    if (now > CLOSE) { // from the map down to the town
      const far = innerWidth < innerHeight ? 28 : 22;
      if (clear) to.addScaledVector(from.sub(clear), far / now).setY(0);
      return glide(to.x, to.z, () => far);
    }
    if (clear) to.add(from).sub(clear).setY(from.y);
    if (reducedMotion) { camera.position.add(to).sub(from); controls.target.copy(to); return; }
    page.flight = { from, to, age: 0, time: Math.min(1.8, 0.5 + from.distanceTo(to) * 0.05) };
  }
  function moveFlight(dt) {
    page.flight.age = Math.min(page.flight.time, page.flight.age + dt);
    const k = page.flight.age / page.flight.time;
    drift.lerpVectors(page.flight.from, page.flight.to, k * k * (3 - 2 * k)).sub(controls.target);
    controls.target.add(drift); camera.position.add(drift);
    if (page.flight.far) setDistance(THREE.MathUtils.lerp(page.flight.near, page.flight.far(), k * k * (3 - 2 * k)));
    if (k === 1) page.flight = null;
  }
  const distance = () => camera.position.distanceTo(controls.target);
  const setDistance = far => camera.position.sub(controls.target).setLength(far).add(controls.target);
  /** Glides to a spot and to a distance. */
  function glide(x, z, far) {
    const from = controls.target.clone(), to = new THREE.Vector3(x, 0, z);
    page.flight = { from, to, age: 0, time: reducedMotion ? 0.001 : 1.1, near: distance(), far };
  }
  /** Whether the first island is far behind: out of its shores, and its middle not on the screen. */
  const isAway = () => Math.max(Math.abs(controls.target.x), Math.abs(controls.target.z)) > LANDS[0].size / 2 + 1.5 && !toScreen(0, 0, 0).visible;
  canvas.addEventListener('wheel', () => { page.flight = null; }, { passive: true });
  canvas.addEventListener('pointerdown', () => { page.flight = null; });

  Object.assign(page, { drift, resetCamera, covered, flyTo, moveFlight, distance, glide, isAway });
}
