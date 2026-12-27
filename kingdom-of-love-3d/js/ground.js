// What the tools draw on the ground: coloured tiles (good spots, what is planned) and rings that
// draw the eye. A handful of instanced shapes, so any number of tiles costs three draw calls.
import * as THREE from 'three';
import { LANDS, SIZE } from './kingdom.js';

const HALF = (SIZE - 1) / 2, MOST = LANDS.reduce((n, l) => n + l.size ** 2, 0), RINGS = 40;
const BEST = new THREE.Color('#00b32a');
const RING = new THREE.Color('#ff9a1f');
const COLOURS = { good: new THREE.Color('#5fe04a'), bad: new THREE.Color('#ff2f3f'), gold: new THREE.Color('#ffc62e'), plan: new THREE.Color('#0a4cff') };

function tileShape() {
  const s = new THREE.Shape(), h = 0.5, r = 0.16;
  s.moveTo(r - h, -h).lineTo(h - r, -h).quadraticCurveTo(h, -h, h, r - h).lineTo(h, h - r).quadraticCurveTo(h, h, h - r, h)
    .lineTo(r - h, h).quadraticCurveTo(-h, h, -h, h - r).lineTo(-h, r - h).quadraticCurveTo(-h, -h, r - h, -h);
  return new THREE.ShapeGeometry(s, 4).rotateX(-Math.PI / 2);
}

export function createGround(scene, { reducedMotion = false } = {}) {
  const m4 = new THREE.Matrix4();
  function layer(geometry, most, height, renderOrder, options) {
    const m = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, ...options }), most);
    m.position.y = height; m.renderOrder = renderOrder; m.frustumCulled = false; m.visible = false;
    scene.add(m);
    /** items: [{ x, y, size, colour }] */
    return (items, size = i => i.size) => {
      m.count = Math.min(items.length, most); m.visible = m.count > 0;
      for (let i = 0; i < m.count; i++) {
        const k = size(items[i]);
        m.setMatrixAt(i, m4.makeScale(k, 1, k).setPosition(items[i].x - HALF, 0, items[i].y - HALF));
        m.setColorAt(i, items[i].colour);
      }
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      return m;
    };
  }
  const shape = tileShape();
  const drawSpots = layer(shape, MOST, 0.045, 3, { opacity: 0.72 }), drawTiles = layer(shape, MOST, 0.075, 4, { opacity: 0.45 });
  // Rings are seen through houses: they say "here" from any side.
  const drawRings = layer(new THREE.RingGeometry(0.42, 0.5, 40).rotateX(-Math.PI / 2), RINGS, 0.1, 9, { depthTest: false });
  let rings = [], age = 0, beats = 0;

  /** The best places for something: [{ x, y }]. */
  const spots = (list = []) => { drawSpots(list.map(({ x, y }) => ({ x, y, size: 0.84, colour: BEST }))); };
  /** Tiles of a plan and the like: [{ x, y, look: 'plan' | 'good' | 'bad' | 'gold' }]. */
  const tiles = (list = []) => { drawTiles(list.map(({ x, y, look }) => ({ x, y, size: 0.92, colour: COLOURS[look] }))); };
  /** Rings that open around some tiles, a few times, after a wait in seconds. */
  function pulse(list, { times = 1, after = 0 } = {}) { rings = list.slice(0, RINGS).map(({ x, y }) => ({ x, y, colour: RING })); age = -after; beats = times; }
  function update(dt) {
    if (!rings.length) return;
    age += dt;
    const beat = age / 0.6, k = reducedMotion ? 0.5 : beat % 1;
    if (beat >= beats * (reducedMotion ? 2 : 1)) rings = [];
    const mesh = drawRings(age < 0 ? [] : rings, () => 1 + 1.1 * (1 - (1 - k) ** 2));
    mesh.material.opacity = 1 - k ** 3;
  }
  /** Puts one of everything on the ground, to be compiled before play; clear() takes it away. */
  function sample() { const at = { x: 0, y: 0, size: 1, colour: BEST }; for (const draw of [drawSpots, drawTiles, drawRings]) draw([at]); }
  function clear() { rings = []; for (const draw of [drawSpots, drawTiles, drawRings]) draw([]); }
  return { spots, tiles, pulse, update, sample, clear };
}
