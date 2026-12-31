// What makes the sea alive: white water behind the ships, gulls that follow one of them, and now and then dolphins. fleet.js moves the ships and calls most of this.
import * as THREE from 'three';
import { matte, rngFrom, ball, cone, prism, group, bake } from '../kit.js';
import { LOOK, MIST, NOISE, dress } from '../figures.js';
import { scenery } from '../models/nature.js';

const MOST = 72, GULLS = 3, POD = 3, LEAPS = 4, LEAP = 1.9; // LEAP: seconds from one leap to the next
const clamp = THREE.MathUtils.clamp, smooth = THREE.MathUtils.smoothstep;

/** A dolphin, its nose along +z. */
function dolphin() {
  const BACK = '#5d87a0', BELLY = '#dfe9ea', DARK = '#4a7088', fin = (outline, pos, rot) => prism(outline, 0.016, DARK, pos, { rot });
  return bake(group(ball(0.1, BACK, [0, 0, 0], { detail: 2, smooth: true, scale: [0.85, 0.9, 2.5] }), ball(0.085, BELLY, [0, -0.028, 0.03], { detail: 2, smooth: true, scale: [0.8, 0.8, 2.3] }),
    ball(0.032, BACK, [0, -0.012, 0.27], { smooth: true, scale: [0.8, 0.7, 1.9] }), cone(0.052, 0.2, BACK, [0, 0, -0.17], { rot: [-Math.PI / 2, 0, 0] }),
    fin([[-0.07, 0], [0.05, 0], [-0.05, 0.11]], [0, 0.07, -0.02], [0, -Math.PI / 2, 0]),
    ...[-1, 1].map(s => fin([[0, 0], [s * 0.13, -0.09], [s * 0.02, -0.07]], [s * 0.05, -0.03, 0.1], [Math.PI / 2, 0, 0])),
    ...[-1, 1].map(s => fin([[0, 0.04], [s * 0.14, -0.07], [0, -0.03]], [0, 0, -0.33], [Math.PI / 2, 0, 0]))));
}

export function createSeaLife({ scene, camera, level, time, reducedMotion }) {
  // White water: flat pieces on the sea, one draw for all. aFoam: how strong it is, and for a ring how old, 0 to 1; negative for the wake of a ship.
  const shape = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), foam = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 2), 2); shape.setAttribute('aFoam', foam);
  const water = new THREE.InstancedMesh(shape, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...LOOK, uTime: time },
    vertexShader: 'attribute vec2 aFoam; varying vec2 vFoam, vAt, vPlace; void main() { vFoam = aFoam; vAt = position.xz; vec4 p = modelMatrix * instanceMatrix * vec4( position, 1.0 ); vPlace = p.xz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: /* glsl */`uniform float uTime, uNight; varying vec2 vFoam, vAt, vPlace;
      ${NOISE} ${MIST}
      void main() {
        float lace = texture2D( uNoise, vPlace * 0.028 + uTime * 0.0006 ).r * 0.6 + texture2D( uNoise, vPlace * 0.061 ).r * 0.4, a;
        if ( vFoam.y < 0.0 ) { // two arms that spread and fade, and churned water between them
          float back = 0.5 - vAt.y * 0.5, side = abs( vAt.x ), wide = mix( 0.1, 0.82, back );
          a = max( 1.0 - smoothstep( 0.0, 0.05 + 0.13 * back, abs( side - wide ) ), 0.55 * ( 1.0 - smoothstep( 0.0, 0.22 + 0.1 * back, side ) ) * ( 1.0 - smoothstep( 0.15, 0.75, back ) ) );
          a *= pow( max( 1.0 - back, 0.0 ), 1.3 ) * smoothstep( 0.0, 0.04, back ) * ( 0.45 + 0.9 * lace );
        } else { float r = length( vAt ), at = 0.25 + 0.65 * vFoam.y; a = ( 1.0 - smoothstep( 0.0, 0.16, abs( r - at ) ) ) * ( 1.0 - vFoam.y ) * ( 0.5 + 0.8 * lace ); }
        a *= vFoam.x; if ( a < 0.01 ) discard;
        gl_FragColor = vec4( inMist( vec3( 0.93, 0.98, 1.0 ) * mix( 1.0, 0.22, uNight ), vec3( vPlace.x, 0.0, vPlace.y ) ), min( a, 1.0 ) * 0.8 );
      }` }), MOST);
  water.frustumCulled = false; water.count = 0; scene.add(water);

  const skin = matte.clone(), partsOf = model => { const out = []; model.updateMatrixWorld(true); model.traverse(o => { if (o.isMesh) out.push(o); }); return out; };
  const flockOf = (parts, n, material) => parts.map(p => { const m = new THREE.InstancedMesh(p.geometry, material, n); m.frustumCulled = false; m.visible = false; scene.add(m); return m; });
  const gull = scenery.bird(3), gullParts = partsOf(gull), gulls = flockOf(gullParts, GULLS, skin), leapParts = partsOf(dolphin()), pod = flockOf(leapParts, POD, dress(matte.clone(), 'matte'));

  const at = new THREE.Vector3(), one = new THREE.Vector3(), turn = new THREE.Euler(0, 0, 0, 'YXZ'), quat = new THREE.Quaternion(), m4 = new THREE.Matrix4(), m5 = new THREE.Matrix4();
  let n = 0;
  function white(x, z, yaw, wide, long, strong, age = -1) {
    if (n === MOST || strong < 0.02) return;
    water.setMatrixAt(n, m4.compose(at.set(x, level + 0.035, z), quat.setFromEuler(turn.set(0, yaw, 0)), one.set(wide, 1, long))); foam.setXY(n++, strong, age);
  }
  let led = null, near = Infinity, best = null; // the ship the gulls follow, and the one closest to the view
  const flock = { x: 0, z: 0, show: 0 }, view = { x: 0, z: 0 };
  /** Before the ships of a picture move. x, z: the spot the player looks at. */
  function begin(x, z) { n = 0; near = Infinity; best = null; view.x = x; view.z = z; }
  /** A ship is here now; who: an object of its own, which keeps where it was before. */
  function sail(who, x, z, yaw, size, dt) {
    const was = who.trail ??= { x, z, go: 0 };
    if (dt > 0) { const pace = Math.hypot(x - was.x, z - was.z) / dt; was.go += (clamp(pace > 8 ? 0 : pace, 0, 1) - was.go) * Math.min(1, dt * 2.5); } // farther than a ship can go: it was put there
    was.x = x; was.z = z;
    const long = 1.25 * size; white(x - Math.sin(yaw) * (long * 0.95 - 0.1), z - Math.cos(yaw) * (long * 0.95 - 0.1), yaw, 0.72 * size, long, was.go * size);
    const far = Math.hypot(x - view.x, z - view.z) - (who === led ? 5 : 0);
    if (was.go > 0.25 && size > 0.5 && far < near) { near = far; best = who; }
  }

  // Dolphins: a pod leaps a few times along a line of open water, then nobody sees it for a while.
  const rng = rngFrom(Math.floor(Math.random() * 1e6)); let rest = 14, swim = null;
  /** Where the player can see it: most of the sea is behind them or out of the picture. */
  const inView = (x, z) => { at.set(x, level, z).project(camera); return at.z < 1 && Math.abs(at.x) < 0.8 && at.y > -0.6 && at.y < 0.75; };
  function findWay(chart) {
    for (let i = 0; i < 40; i++) {
      const a = rng() * Math.PI * 2, r = 4 + rng() * 22, x = view.x + Math.sin(a) * r, z = view.z + Math.cos(a) * r, yaw = rng() * Math.PI * 2, clear = d => chart.inland(x + Math.sin(yaw) * d, z + Math.cos(yaw) * d) < -1.6;
      if (inView(x, z) && inView(x + Math.sin(yaw) * 4, z + Math.cos(yaw) * 4) && [-1, 1.5, 4, 6.5, 9].every(clear)) return { x, z, yaw, age: 0 };
    }
    return null;
  }
  function leap(dt, chart, on) {
    if (!swim) { if (on && (rest -= dt) <= 0) { swim = findWay(chart); rest = swim ? 35 + rng() * 45 : 4; } if (!swim) { for (const m of pod) m.visible = false; return; } }
    swim.age += dt; if (swim.age > LEAPS * LEAP + 2 || !on) { swim = null; return; }
    for (const m of pod) { m.visible = true; m.instanceMatrix.needsUpdate = true; }
    const { x, z, yaw } = swim, fx = Math.sin(yaw), fz = Math.cos(yaw);
    for (let i = 0; i < POD; i++) {
      const t = swim.age - i * 0.42, turnNo = Math.floor(t / LEAP), u = (t - turnNo * LEAP) / 1.05, up = t > 0 && turnNo < LEAPS && u < 1, side = (i - 1) * 0.62, spot = k => [x + fx * k - fz * side, z + fz * k + fx * side], way = k => turnNo * 2 + k * 1.25;
      const [px, pz] = spot(way(clamp(u, 0, 1)));
      m4.compose(at.set(px, level - 0.22 + 0.85 * Math.sin(Math.PI * clamp(u, 0, 1)), pz), quat.setFromEuler(turn.set(-Math.cos(Math.PI * clamp(u, 0, 1)) * 0.95, yaw, 0)), one.setScalar(up ? 1.5 : 1e-4));
      pod.forEach((m, j) => m.setMatrixAt(i, m5.multiplyMatrices(m4, leapParts[j].matrixWorld)));
      if (t > 0 && turnNo < LEAPS) for (const [k, from] of [[0.08, 0.08], [0.92, 0.92]]) { const age = (u - from) * 1.2; if (age > 0 && age < 1) white(...spot(way(k)), 0, 0.5, 0.5, 0.9, age); }
    }
  }
  /** After the ships. chart: how far land is, see chartSteps() in chart.js. on: whether what is small can be seen. calm: no weather in which gulls and dolphins stay away. */
  function update(t, dt, { chart, on, calm }) {
    led = best; const { trail } = led ?? {}, fine = on && calm && LOOK.uNight.value < 0.4;
    if (trail && (flock.show < 0.02 || Math.hypot(trail.x - flock.x, trail.z - flock.z) > 14)) { flock.x = trail.x; flock.z = trail.z; flock.show = 0; }
    if (trail) { const k = 1 - Math.exp(-dt * 1.6); flock.x += (trail.x - flock.x) * k; flock.z += (trail.z - flock.z) * k; }
    flock.show = clamp(flock.show + (trail && fine ? dt : -dt) * 0.7, 0, 1);
    for (const m of gulls) { m.visible = flock.show > 0; m.instanceMatrix.needsUpdate = true; }
    if (flock.show > 0) for (let i = 0; i < GULLS; i++) {
      gull.userData.tick?.(t * 0.6 + i * 0.7, dt); gull.updateMatrixWorld(true);
      const pace = i % 2 ? -1 : 1, a = t * (0.75 + i * 0.13) * pace + i * 2.2, r = 0.7 + i * 0.28;
      m4.compose(at.set(flock.x + Math.sin(a) * r, level + 1.75 + i * 0.28 + 0.12 * Math.sin(t * 1.3 + i * 2), flock.z + Math.cos(a) * r), quat.setFromEuler(turn.set(0, a + pace * Math.PI / 2, -pace * 0.35)), one.setScalar(1.25 * smooth(flock.show, 0, 1) + 1e-4));
      gulls.forEach((m, j) => m.setMatrixAt(i, m5.multiplyMatrices(m4, gullParts[j].matrixWorld)));
    }
    leap(dt, chart, fine && !reducedMotion);
    water.count = n; water.instanceMatrix.needsUpdate = foam.needsUpdate = true;
  }
  /** Shows one of each, so that their shaders are ready before play. The next update() puts it right. */
  function warm() { begin(0, 0); white(0, 0, 0, 1, 1, 1); water.count = n; for (const m of [...gulls, ...pod]) m.visible = true; }
  return { begin, sail, update, warm };
}
