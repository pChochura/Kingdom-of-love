// Small things in the air: fireflies, petals, leaves, snowflakes, smoke and steam.
import * as THREE from 'three';
import { LOOK, YEAR_AT, rgb } from '../figures.js';
import { rngFrom } from '../kit.js';
import { GEO, heightAt, survey } from '../land/shape.js';

/** Things in the air: how many there are in the box around the view, which wraps so that it follows the player. */
const FLAKES = 520, AIR = [38, 13, 38];

/** Everything small in the air. */
export function addParticles(world) {
  const { scene, reducedMotion, time, nightAmount, aloft, dots } = world;
  // Fireflies over the meadow at night.
  const flyRng = rngFrom(9), flyAt = [];
  const meadow = GEO[0].size + 6;
  while (flyAt.length < 60 * 3) { const x = (flyRng() - 0.5) * meadow, z = (flyRng() - 0.5) * meadow, s = survey(GEO[0], x, z); if (s.off > 0.2 && s.inland > 0.7) flyAt.push(x, heightAt(GEO[0], x, z) + 0.25 + flyRng() * 0.6, z); }
  const flyShape = new THREE.BufferGeometry(); flyShape.setAttribute('position', new THREE.Float32BufferAttribute(flyAt, 3));
  const flies = new THREE.Points(flyShape, new THREE.ShaderMaterial({ ...dots,
    vertexShader: 'uniform float uTime, uScale; varying float vShine; void main() { vec3 p = position; float k = p.x * 7.0 + p.z * 5.0; p += 0.25 * vec3( sin( uTime * 0.7 + k ), 0.5 * sin( uTime * 1.1 + k * 2.0 ), cos( uTime * 0.6 + k ) ); vShine = smoothstep( -0.3, 0.9, sin( uTime * 2.2 + k * 3.0 ) ); vec4 v = modelViewMatrix * vec4( p, 1.0 ); gl_Position = projectionMatrix * v; gl_PointSize = uScale * 90.0 / -v.z; }',
    fragmentShader: 'uniform float uNight; varying float vShine; void main() { float r = length( gl_PointCoord - 0.5 ) * 2.0; if ( r > 1.0 ) discard; gl_FragColor = vec4( vec3( 2.6, 2.2, 0.6 ), uNight * vShine * pow( 1.0 - r, 2.0 ) ); }' }));
  scene.add(flies);

  // Petals, leaves or snowflakes: one cloud of points that wraps around the view.
  const airRng = rngFrom(41), airShape = new THREE.BufferGeometry();
  airShape.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: FLAKES * 3 }, (_, i) => airRng() * AIR[i % 3]), 3));
  const air = new THREE.Points(airShape, new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
    uniforms: { uTime: time, uNight: nightAmount, uScale: { value: 1 }, uCentre: { value: new THREE.Vector2() }, uSpring: { value: 0 }, uAutumn: { value: 0 }, uSnow: { value: 0 } }, // of the place under the view
    vertexShader: /* glsl */`uniform float uTime, uScale, uSpring, uAutumn, uSnow; uniform vec2 uCentre; varying vec4 vPaint; varying float vSpin, vSnow;
      void main() {
        float own = fract( position.x * 7.31 + position.z * 3.17 ), most = max( uSpring, max( uAutumn, uSnow ) ), leaf = step( uSnow + 0.001, uAutumn );
        vSnow = step( most, uSnow );
        vec3 box = vec3( ${AIR.map(n => n.toFixed(1)).join()} ), p = position; float t = uTime;
        p.y = mod( p.y - t * mix( 0.45, 0.8, vSnow ) * ( 0.7 + 0.6 * own ), box.y ) - 0.4;
        p.xz += t * mix( vec2( 0.7, 0.25 ), vec2( 0.25, 0.1 ), vSnow ) + 0.45 * vec2( sin( t * 0.9 + own * 40.0 ), cos( t * 0.7 + own * 60.0 ) );
        p.xz = mod( p.xz - uCentre, box.xz ) - box.xz * 0.5; vec2 rim = abs( p.xz ) / box.xz * 2.0; p.xz += uCentre;
        vec3 petal = mix( ${rgb('#ffb9cd')}, ${rgb('#fff0f0')}, own ), gold = mix( ${rgb('#cf4f1e')}, ${rgb('#f4b52c')}, own );
        vPaint.rgb = mix( mix( petal, gold, leaf ), vec3( 0.95, 0.98, 1.05 ), vSnow );
        // Few petals, some leaves, all the snow.
        vPaint.a = most * step( fract( own * 13.7 ), mix( mix( 0.16, 0.24, leaf ), 1.0, vSnow ) ) * ( 1.0 - smoothstep( 0.8, 1.0, max( rim.x, rim.y ) ) ) * smoothstep( box.y - 0.4, box.y - 3.0, p.y );
        vSpin = t * ( 1.0 + own * 2.0 ) + own * 50.0;
        vec4 v = viewMatrix * vec4( p, 1.0 ); gl_Position = projectionMatrix * v;
        gl_PointSize = vPaint.a < 0.01 ? 0.0 : max( 1427.0 * uScale * mix( mix( 0.10, 0.15, leaf ), 0.05 + 0.035 * own, vSnow ) / -v.z, 1.6 );
      }`,
    fragmentShader: /* glsl */`uniform float uNight; varying vec4 vPaint; varying float vSpin, vSnow;
      void main() {
        vec2 q = gl_PointCoord * 2.0 - 1.0; float r = length( q ), c = cos( vSpin ), s = sin( vSpin );
        q = vec2( q.x * c - q.y * s, ( q.x * s + q.y * c ) / ( 0.35 + 0.65 * abs( sin( vSpin * 1.3 ) ) ) );
        float blade = 1.0 - smoothstep( 0.8, 1.0, abs( q.x ) + q.y * q.y * 3.0 ), a = vPaint.a * mix( blade, 1.0 - smoothstep( 0.35, 1.0, r ), vSnow );
        if ( a < 0.02 ) discard;
        gl_FragColor = vec4( vPaint.rgb * mix( 1.0, 0.32, uNight ), a * 0.92 );
      }` }));
  air.frustumCulled = false; air.visible = false; aloft.add(air);

  // Smoke over heated homes in winter, steam over warm water all year: a few soft puffs above each chimney, moved by the shader alone.
  const smokeShape = new THREE.BufferGeometry(), smoke = new THREE.Points(smokeShape, new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
    uniforms: { ...LOOK, uTime: time, uScale: air.material.uniforms.uScale },
    vertexShader: /* glsl */`${YEAR_AT} attribute float age, steam; uniform float uTime, uScale; varying float vThick, vSteam;
      void main() {
        float own = fract( position.x * 3.7 + position.z * 5.3 ), u = fract( uTime * 0.17 + own + age );
        vec3 p = position + vec3( u * u * 0.22 + 0.03 * sin( u * 9.0 + own * 6.0 ), u * 0.62, u * 0.05 );
        vSteam = steam; vThick = max( yearAt( position.xz ).z, steam ) * smoothstep( 0.0, 0.12, u ) * ( 1.0 - u ) * mix( 0.95, 0.55, steam );
        vec4 v = viewMatrix * vec4( p, 1.0 ); gl_Position = projectionMatrix * v; gl_PointSize = 1427.0 * uScale * ( 0.10 + 0.22 * u ) * ( 1.0 + 0.5 * steam ) / -v.z;
      }`,
    fragmentShader: /* glsl */`uniform float uNight; varying float vThick, vSteam;
      void main() { float r = length( gl_PointCoord - 0.5 ) * 2.0; if ( r > 1.0 ) discard; gl_FragColor = vec4( mix( vec3( 0.66, 0.65, 0.70 ), vec3( 0.95, 0.97, 0.98 ), vSteam ) * mix( 1.0, 0.35, uNight ), vThick * ( 1.0 - smoothstep( 0.45, 1.0, r ) ) ); }` }));
  smoke.frustumCulled = false; smoke.visible = false; aloft.add(smoke);
  world.steaming = false;
  /** spots: where smoke leaves the houses, [x, y, z] each, and steam: 1 for warm water, which steams all year. */
  function setSmoke(spots) {
    const each = [0, 0.25, 0.5, 0.75], all = spots.length ? spots : [[0, -9, 0, 0]]; world.steaming = spots.some(s => s[3]);
    smokeShape.dispose();
    smokeShape.setAttribute('position', new THREE.Float32BufferAttribute(all.flatMap(s => each.flatMap(() => s.slice(0, 3))), 3));
    smokeShape.setAttribute('steam', new THREE.Float32BufferAttribute(all.flatMap(s => each.map(() => s[3] ?? 0)), 1));
    smokeShape.setAttribute('age', new THREE.Float32BufferAttribute(all.flatMap(() => each), 1));
    smoke.visible ||= world.steaming && !reducedMotion;
  }
  setSmoke([]);
  Object.assign(world, { flies, air, smoke, setSmoke });
}
