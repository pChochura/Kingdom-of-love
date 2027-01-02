// The way of the camera, drawn into the world: a line, a small camera at every point, where it is now, and the spot it looks at. Only the Studio shows them.
import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { poseAt, secondsOf } from './shot.js';

const STEPS = 240, COLORS = { line: '#ff5d7a', edge: '#2a0b14', point: '#ffffff', chosen: '#ff5d7a', now: '#ffc63a', aim: '#4fd0ff' };
const paint = color => new THREE.MeshBasicMaterial({ color, depthTest: false, depthWrite: false, transparent: true, fog: false, toneMapped: false });
/** A camera that looks along -z, as the real one does. */
function shape() {
  const box = new THREE.BoxGeometry(0.5, 0.36, 0.62).toNonIndexed(), lens = new THREE.ConeGeometry(0.34, 0.42, 4, 1, true).toNonIndexed().rotateY(Math.PI / 4).rotateX(Math.PI / 2).translate(0, 0, -0.46);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...box.attributes.position.array, ...lens.attributes.position.array], 3)); return g;
}

/** over: the element above the picture. onDrag(what, at): a point (by its number) or 'aim' is pulled to a spot; onDrop: and let go. */
export function createMarks({ scene, camera, over, onDrag, onDrop }) {
  const all = new THREE.Group(), body = shape(), points = [], ray = new THREE.Raycaster(), v = new THREE.Vector3();
  const way = new LineGeometry(), stroke = (color, linewidth, order) => { const l = new Line2(way, new LineMaterial({ color, linewidth, depthTest: false, transparent: true, fog: false, toneMapped: false })); l.renderOrder = order; l.frustumCulled = false; all.add(l); return l; };
  const line = [stroke(COLORS.edge, 8, 999), stroke(COLORS.line, 4, 1000)], spots = new Float32Array((STEPS + 1) * 3); // with a dark edge, to be seen on everything
  const mark = (geometry, color, order) => { const m = new THREE.Mesh(geometry, paint(color)); m.renderOrder = order; m.frustumCulled = false; all.add(m); return m; };
  const now = mark(body, COLORS.now, 1002), aim = mark(new THREE.SphereGeometry(0.3, 12, 8), COLORS.aim, 1001); scene.add(all);
  const arrows = new TransformControls(camera, over), helper = arrows.getHelper(); arrows.setSize(0.75); scene.add(helper); let chosen = null, pulled = false;
  arrows.addEventListener('objectChange', () => { pulled = true; const { x, y, z } = arrows.object.position; onDrag(chosen, [x, Math.max(0.05, y), z]); });
  arrows.addEventListener('dragging-changed', e => { if (!e.value && pulled) { pulled = false; onDrop(); } });
  const place = (m, p) => { m.position.set(...p.at); m.rotation.set(p.pitch ?? 0, p.yaw ?? 0, p.roll ?? 0, 'YXZ'); };
  return {
    /** Whether the arrows have the mouse. */ get busy() { return all.visible && (arrows.dragging || arrows.axis !== null); },
    /** The shot has changed. what: the chosen point, 'aim', or null. */
    draw(shot, what) {
      while (points.length < shot.points.length) points.push(mark(body, COLORS.point, 1001)); points.forEach((m, i) => { m.visible = i < shot.points.length; });
      shot.points.forEach((p, i) => { place(points[i], poseAt(shot, p.t)); });
      points.forEach((m, i) => m.material.color.set(i === what ? COLORS.chosen : COLORS.point)); aim.visible = Boolean(shot.aim); if (shot.aim) aim.position.set(...shot.aim);
      const end = secondsOf(shot), long = shot.points.length > 1; for (const l of line) l.visible = long;
      if (long) { for (let i = 0; i <= STEPS; i++) spots.set(poseAt(shot, end * i / STEPS).at, i * 3); way.setPositions(spots); }
      chosen = what; const on = what === 'aim' ? shot.aim && aim : points[what]?.visible && points[what]; if (!on) arrows.detach(); else if (arrows.object !== on) arrows.attach(on);
    },
    /** Every picture: shown or not, and where the camera of the shot is just now. Marks are as large from near as from afar. */
    update(shown, pose) {
      all.visible = shown; helper.visible = shown && Boolean(arrows.object); arrows.enabled = shown; if (!shown) return;
      now.visible = Boolean(pose); if (pose) place(now, pose); const wide = Math.tan(camera.fov * Math.PI / 360);
      for (const m of [...points, now, aim]) m.scale.setScalar(Math.min(1.6, v.copy(m.position).distanceTo(camera.position) * wide * 0.12) * (m === now ? 1.25 : 1));
    },
    /** What lies under a spot of the picture, -1 to 1 from its middle: the number of a point, 'aim' or null. */
    at(x, y) {
      ray.setFromCamera(new THREE.Vector2(x, y), camera); const hit = ray.intersectObjects([...points, aim].filter(m => m.visible), false)[0]; return !hit ? null : hit.object === aim ? 'aim' : points.indexOf(hit.object);
    },
    /** The spot of the ground there, a little above it, or null. */
    ground(x, y) { ray.setFromCamera(new THREE.Vector2(x, y), camera); const p = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.5), v); return p && p.distanceTo(camera.position) < 150 ? p.toArray() : null; },
  };
}
