// The sky with sun, moon and stars, and the soft light that everything mirrors.
import * as THREE from 'three';
import { LOOK, NOISE, rgb } from '../figures.js';
import { rngFrom } from '../kit.js';
import { LAST } from '../measures.js';
import { direction } from './daylight.js';

// ---------- sky ----------
const SKY = {
  vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); gl_Position.z = gl_Position.w * 0.99999; }',
  fragmentShader: /* glsl */`
    varying vec3 vDir; uniform vec3 uZenith, uHorizon, uGlow, uSun, uMoon; uniform float uNight;
    ${NOISE}
    void main() {
      vec3 d = normalize( vDir ); float up = max( d.y, 0.0 ), s = max( dot( d, uSun ), 0.0 ), m = dot( d, uMoon );
      vec3 c = mix( uHorizon, uZenith, 1.0 - exp( -up * 3.6 ) );
      c += uGlow * ( 0.22 * pow( s, 5.0 ) * ( 1.0 - up * 0.5 ) + 0.5 * pow( s, 60.0 ) + 9.0 * smoothstep( 0.9988, 0.9993, s ) ) * smoothstep( -0.05, 0.03, d.y );
      float disc = smoothstep( 0.9982, 0.9985, m );
      c += uNight * ( disc * vec3( 1.9, 2.0, 2.3 ) * ( 0.72 + 0.4 * noise( d.xy * 48.0 ) ) + vec3( 0.10, 0.14, 0.26 ) * pow( max( m, 0.0 ), 40.0 ) );
      gl_FragColor = vec4( c, 1.0 );
    }`,
};

export function environmentMap(renderer) {
  const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, vertexShader: SKY.vertexShader,
    fragmentShader: `varying vec3 vDir; void main() { vec3 d = normalize( vDir ); float sun = max( dot( d, normalize( vec3( -0.75, 0.55, 0.4 ) ) ), 0.0 );
      vec3 c = d.y > 0.0 ? mix( ${rgb('#d3eaf4')}, ${rgb('#6aaee0')}, pow( d.y, 0.55 ) ) : mix( ${rgb('#c9b48a')}, ${rgb('#6d7a55')}, pow( -d.y, 0.5 ) );
      gl_FragColor = vec4( c + vec3( 1.0, 0.75, 0.42 ) * ( pow( sun, 12.0 ) * 1.2 + pow( sun, 180.0 ) * 9.0 ), 1.0 ); }`,
  }));
  const scene = new THREE.Scene(), pmrem = new THREE.PMREMGenerator(renderer); scene.add(dome);
  const map = pmrem.fromScene(scene, 0.02, 0.1, 50).texture;
  pmrem.dispose(); dome.geometry.dispose(); dome.material.dispose();
  return map;
}

/** The sky and its stars. */
export function addDome(world) {
  const { scene, time, nightAmount } = world;
  // Sky.
  const skyUniforms = { uNoise: LOOK.uNoise, uZenith: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3() }, uMoon: { value: direction(196, 30) }, uNight: nightAmount };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 24), new THREE.ShaderMaterial({ ...SKY, uniforms: skyUniforms, side: THREE.BackSide, depthWrite: false, fog: false }));
  sky.frustumCulled = false;
  const starRng = rngFrom(5), starAt = [], starSize = [];
  for (let i = 0; i < 700; i++) { starAt.push(...direction(starRng() * 360, 2 + 84 * starRng() ** 1.5).multiplyScalar(98).toArray()); starSize.push(1 + 2.4 * starRng() ** 4); }
  const starShape = new THREE.BufferGeometry();
  starShape.setAttribute('position', new THREE.Float32BufferAttribute(starAt, 3)); starShape.setAttribute('size', new THREE.Float32BufferAttribute(starSize, 1));
  const dots = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uNight: skyUniforms.uNight, uTime: time, uScale: { value: 1 } } };
  const stars = new THREE.Points(starShape, new THREE.ShaderMaterial({ ...dots,
    vertexShader: 'attribute float size; uniform float uTime, uScale; varying float vShine; void main() { vShine = 0.75 + 0.25 * sin( uTime * 2.0 + position.x * 3.0 ); gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); gl_Position.z = gl_Position.w * 0.99998; gl_PointSize = size * uScale; }',
    fragmentShader: 'uniform float uNight; varying float vShine; void main() { float r = length( gl_PointCoord - 0.5 ) * 2.0; gl_FragColor = vec4( vec3( 0.95, 0.97, 1.1 ) * vShine, uNight * uNight * ( 1.0 - r * r ) ); if ( r > 1.0 ) discard; }' }));
  stars.frustumCulled = false; sky.add(stars); sky.renderOrder = LAST.sky; scene.add(sky);
  Object.assign(world, { skyUniforms, sky, dots, stars });
}
