// What the tools draw on the ground: coloured tiles (good spots, what is planned) and rings that
// draw the eye. A handful of instanced shapes, so any number of tiles costs three draw calls. And the way goods travel, while someone looks at it.
import * as THREE from 'three';
import { SIZE, spanOf, middleOf } from '../rules/kingdom.js';
import { LOOK } from './figures.js';

const HALF = (SIZE - 1) / 2, MOST = 512, RINGS = 40;
const BEST = new THREE.Color('#00b32a');
const RING = new THREE.Color('#ff9a1f');
export const COLOURS = { good: new THREE.Color('#5fe04a'), bad: new THREE.Color('#ff2f3f'), gold: new THREE.Color('#ffc62e'), plan: new THREE.Color('#0a4cff'), special: new THREE.Color('#00a81f'), dry: new THREE.Color('#ff8a1f'), way: new THREE.Color('#ffb14a') };

// One piece of the way of goods, from the middle of a tile to the middle of the next: a thin line with small loads moving along it.
// Loads are half a tile apart, so they pass from piece to piece without knowing how long the way is.
const PIECES = 240;
const wayVertex = 'attribute vec2 aEnds; varying vec2 vAt, vEnds; void main() { vAt = position.xz; vEnds = aEnds; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4( position, 1.0 ); }';
const wayFragment = /* glsl */`
  varying vec2 vAt, vEnds; uniform vec3 uLine, uLoad; uniform float uTime, uShow, uHem, uNight;
  void main() {
    float px = fwidth( vAt.y ), line = length( vAt - vec2( clamp( vAt.x, 0.0, 1.0 ), 0.0 ) ) - 0.04, load = 1.0;
    for ( int i = 0; i < 2; i ++ ) {
      float at = ( float( i ) + fract( uTime * 0.9 ) ) * 0.5;
      // They come out of the one house and go into the other: small at both ends.
      float size = mix( 1.0, smoothstep( 0.0, 0.5, at ), vEnds.x ) * mix( 1.0, smoothstep( 1.0, 0.5, at ), vEnds.y );
      load = min( load, length( vAt - vec2( at, 0.0 ) ) - 0.1 * size );
    }
    float wide = uHem * 0.045, a = 1.0 - smoothstep( 0.0, px * 1.3, line - wide ), b = 1.0 - smoothstep( 0.0, px * 1.3, load - wide );
    float alpha = max( a, b ) * uShow * mix( 1.0, 0.55, uHem ); if ( alpha < 0.01 ) discard;
    gl_FragColor = vec4( mix( mix( uLine, uLoad, b ), vec3( 0.05, 0.025, 0.01 ), uHem ) * mix( 1.0, 0.62, uNight ), alpha );
  }`;

function tileShape() {
  const s = new THREE.Shape(), h = 0.5, r = 0.16;
  s.moveTo(r - h, -h).lineTo(h - r, -h).quadraticCurveTo(h, -h, h, r - h).lineTo(h, h - r).quadraticCurveTo(h, h, h - r, h)
    .lineTo(r - h, h).quadraticCurveTo(-h, h, -h, h - r).lineTo(-h, r - h).quadraticCurveTo(-h, -h, r - h, -h);
  return new THREE.ShapeGeometry(s, 4).rotateX(-Math.PI / 2);
}

export function createGround(scene, { reducedMotion = false } = {}) {
  const m4 = new THREE.Matrix4();
  function layer(geometry, most, height, renderOrder, options) {
    const material = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, ...options }); let m;
    function hold(n) { most = n; m = new THREE.InstancedMesh(geometry, material, n); m.position.y = height; m.renderOrder = renderOrder; m.frustumCulled = false; m.visible = false; scene.add(m); }
    hold(most);
    /** items: [{ x, y, size, colour }] */
    return (items, size = i => i.size) => {
      if (items.length > most) { scene.remove(m); m.dispose(); hold(items.length * 2); } // more land came
      m.count = items.length; m.visible = m.count > 0;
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

  // Two layers, the dark hem below all lines: so no hem lies on a line where two pieces meet.
  const piece = new THREE.PlaneGeometry(1.5, 0.5).rotateX(-Math.PI / 2).translate(0.5, 0, 0), ends = new THREE.InstancedBufferAttribute(new Float32Array(PIECES * 2), 2);
  piece.setAttribute('aEnds', ends);
  const shared = { uLine: { value: new THREE.Color('#ff9a2e') }, uLoad: { value: new THREE.Color('#fff4d2') }, uTime: { value: 0 }, uShow: { value: 0 }, uNight: LOOK.uNight };
  const wayLayers = [1, 0].map(hem => {
    const m = new THREE.InstancedMesh(piece, new THREE.ShaderMaterial({ vertexShader: wayVertex, fragmentShader: wayFragment, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, uniforms: { ...shared, uHem: { value: hem } } }), PIECES);
    m.position.y = 0.11; m.renderOrder = 8 - hem; m.frustumCulled = false; m.visible = false;
    scene.add(m);
    return m;
  });
  let wayKey = '';
  /** The ways goods travel: [[[x, y], ...]], each from the source to who uses it. A piece that several share is drawn once. */
  function ways(list = []) {
    const pieces = new Map();
    for (const way of list) for (let i = 1; i < way.length; i++) {
      const [a, b] = [way[i - 1], way[i]], known = pieces.get(`${b}>${a}`) ?? pieces.get(`${a}>${b}`) ?? { a, b, first: 1, last: 1 };
      if (i > 1) known.first = 0;
      if (i < way.length - 1) known.last = 0;
      pieces.set(`${known.a}>${known.b}`, known);
    }
    const key = [...pieces].map(([at, p]) => at + p.first + p.last).join(' ');
    if (key === wayKey) return;
    if (!wayKey || !key) shared.uShow.value = 0;
    wayKey = key;
    const all = [...pieces.values()].slice(0, PIECES);
    all.forEach(({ a, b, first, last }, i) => {
      const dx = b[0] - a[0], dy = b[1] - a[1];
      m4.set(dx, 0, -dy, a[0] - HALF, 0, 1, 0, 0, dy, 0, dx, a[1] - HALF, 0, 0, 0, 1);
      for (const m of wayLayers) m.setMatrixAt(i, m4);
      ends.setXY(i, first, last);
    });
    ends.needsUpdate = true;
    for (const m of wayLayers) { m.count = all.length; m.visible = all.length > 0; m.instanceMatrix.needsUpdate = true; }
  }

  /** The best places for something: [{ x, y }]. */
  const spots = (list = []) => { drawSpots(list.map(({ x, y }) => ({ x, y, size: 0.84, colour: BEST }))); };
  /** Tiles of a plan and the like: [{ x, y, look: a key of COLOURS }]. */
  const tiles = (list = []) => { drawTiles(list.map(({ x, y, look }) => ({ x, y, size: 0.92, colour: COLOURS[look] }))); };
  /** Rings that open around some tiles or figures, a few times, after a wait in seconds. */
  function pulse(list, { times = 1, after = 0 } = {}) { rings = list.slice(0, RINGS).map(f => ({ ...middleOf(f), size: Math.max(...spanOf(f)), colour: RING })); age = -after; beats = times; }
  function update(dt) {
    if (wayKey) {
      shared.uShow.value = reducedMotion ? 1 : Math.min(1, shared.uShow.value + dt * 4);
      if (!reducedMotion) shared.uTime.value = (shared.uTime.value + dt) % 100;
    }
    if (!rings.length) return;
    age += dt;
    const beat = age / 0.6, k = reducedMotion ? 0.5 : beat % 1;
    if (beat >= beats * (reducedMotion ? 2 : 1)) rings = [];
    const mesh = drawRings(age < 0 ? [] : rings, i => i.size * (1 + 1.1 * (1 - (1 - k) ** 2)));
    mesh.material.opacity = 1 - k ** 3;
  }
  /** Puts one of everything on the ground, to be compiled before play; clear() takes it away. */
  function sample() { const at = { x: 0, y: 0, size: 1, colour: BEST }; for (const draw of [drawSpots, drawTiles, drawRings]) draw([at]); ways([[[0, 0], [1, 0]]]); }
  function clear() { rings = []; for (const draw of [drawSpots, drawTiles, drawRings]) draw([]); ways(); }
  return { spots, tiles, ways, pulse, update, sample, clear };
}
