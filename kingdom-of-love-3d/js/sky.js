// What weather looks like: rain and gusts that cross the view, dust and heat, glittering ice, lightning, and a sky that greys, warms or cools.
// world.js owns the light of the day; this file only changes how much of it there is and what colour it has, see grade().
import * as THREE from 'three';
import { LOOK } from './figures.js';

const BOX = [38, 13, 38], clamp = THREE.MathUtils.clamp;
// The look of each weather at usual severity. rain, dust, ice, gust: how much of it is in the air. wet, dry: the ground. dim: less light. grey: a sky without sun.
// fog, haze: how near the far end of the world comes. glare: bright and white. slant: how far rain leans. tint: what the light is multiplied with.
const LOOKS = {
  fair: {},
  rain: { rain: 0.5, wet: 0.7, dim: 0.2, grey: 0.5, fog: 0.3, gust: 0.15, slant: 0.1 },
  dry: { dry: 0.45, glare: 0.3, dust: 0.25, haze: 0.2, tint: [1.05, 0.98, 0.84] },
  wind: { gust: 1, dust: 0.1, dim: 0.05, slant: 0.5 },
  drought: { dry: 1, glare: 0.55, dust: 0.7, haze: 0.45, tint: [1.12, 0.96, 0.74] },
  cold: { ice: 1, dim: 0.04, haze: 0.28, tint: [0.84, 0.95, 1.16], glare: 0.15 },
  flood: { rain: 1, wet: 1, dim: 0.42, grey: 0.72, fog: 0.55, gust: 0.3, slant: 0.18 },
  heat: { glare: 1, haze: 0.55, dust: 0.12, dry: 0.5, rise: 1, tint: [1.14, 0.96, 0.72] },
  storm: { rain: 1.15, wet: 0.9, dim: 0.58, grey: 0.9, fog: 0.7, gust: 1, slant: 0.85, bolts: 1, tint: [0.9, 0.94, 1.04] },
};
const AMOUNTS = ['rain', 'wet', 'dim', 'grey', 'fog', 'gust', 'dry', 'glare', 'dust', 'haze', 'ice', 'bolts', 'rise'];
const KEYS = [...AMOUNTS, 'slant', 'tr', 'tg', 'tb'];
const SCALE = [0, 0.65, 1, 1.35]; // mild, usual, harsh
const empty = () => Object.fromEntries(KEYS.map(k => [k, k === 'tr' || k === 'tg' || k === 'tb' ? 1 : 0]));
const OVERCAST = [new THREE.Color('#68758a'), new THREE.Color('#a4aebb'), new THREE.Color('#9aa5b3')]; // zenith, horizon, light
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

/** Points that wrap around the view like the petals do: one box that follows the player. */
function cloud(count, seed, material) {
  const shape = new THREE.BufferGeometry(), at = [];
  for (let i = 0; i < count; i++) at.push(hash(seed + i * 3) * BOX[0], hash(seed + i * 3 + 1) * BOX[1], hash(seed + i * 3 + 2) * BOX[2]);
  shape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  const points = new THREE.Points(shape, material); points.frustumCulled = false; points.visible = false;
  return points;
}
const WRAP = /* glsl */`
  vec3 box = vec3( ${BOX.map(n => n.toFixed(1)).join()} );
  vec2 wrap( vec2 p, out float rim ) { vec2 w = mod( p - uCentre, box.xz ) - box.xz * 0.5; rim = max( abs( w.x ) / box.x, abs( w.y ) / box.z ) * 2.0; return w + uCentre; }`;
// A streak lies along the way it moves as the camera sees it: sideways, slanted, or only a dot when it comes straight at the player.
const COURSE = /* glsl */`
  vec2 courseOf( vec3 v, vec3 way ) { vec3 d = mat3( viewMatrix ) * normalize( way ); return d.xy - v.xy * d.z / v.z; }`;
const ALONG = /* glsl */`
  vec2 along( vec2 course ) { // x: along the streak, y: across it; both 1 at the edge of the point
    vec2 q = gl_PointCoord * 2.0 - 1.0; q.y = -q.y; float far = length( course ); vec2 way = far > 0.001 ? course / far : vec2( 0.0, 1.0 );
    return vec2( dot( q, way ) / clamp( far, 0.12, 1.0 ), q.x * way.y - q.y * way.x );
  }`;

/** scale: the shared uniform of the size of the screen; time: the clock of the world. */
export function createSky({ scene, time, night, scale, reducedMotion = false }) {
  const cur = empty(), goal = empty();
  const tint = new THREE.Color(), grey = new THREE.Color(), mix = new THREE.Color();
  const shared = { uTime: time, uNight: night, uScale: scale, uCentre: { value: new THREE.Vector2() } };
  const u = Object.fromEntries(['uRain', 'uSlant', 'uGust', 'uDust', 'uIce', 'uRise'].map(k => [k, { value: 0 }]));
  const dots = { transparent: true, depthWrite: false };

  // Rain: thin streaks that fall, lean with the wind and wrap around the view.
  const rain = cloud(2600, 11, new THREE.ShaderMaterial({ ...dots, uniforms: { ...shared, uRain: u.uRain, uSlant: u.uSlant },
    vertexShader: /* glsl */`uniform float uTime, uScale, uRain, uSlant; uniform vec2 uCentre; varying float vA; varying vec2 vCourse;
      ${WRAP}${COURSE}
      void main() {
        float own = fract( position.x * 7.31 + position.z * 3.17 ), speed = 13.0 + 6.0 * own, rim; vec3 p = position, way = vec3( 0.45 * uSlant, -1.0, 0.135 * uSlant );
        p.y = mod( p.y - uTime * speed, box.y ) - 0.4;
        p.xz -= p.y * way.xz;
        p.xz = wrap( p.xz, rim );
        vA = clamp( uRain, 0.0, 1.4 ) * step( own, clamp( uRain, 0.0, 1.0 ) ) * ( 1.0 - smoothstep( 0.8, 1.0, rim ) ) * smoothstep( box.y - 0.4, box.y - 2.5, p.y + 0.4 );
        vec4 v = viewMatrix * vec4( p, 1.0 ); vCourse = courseOf( v.xyz, way ); gl_Position = projectionMatrix * v;
        gl_PointSize = vA < 0.01 ? 0.0 : max( 1427.0 * uScale * 0.5 / -v.z, 3.0 );
      }`,
    fragmentShader: /* glsl */`uniform float uNight; varying float vA; varying vec2 vCourse;
      ${ALONG}
      void main() {
        vec2 q = along( vCourse );
        float a = ( 1.0 - smoothstep( 0.0, 0.12, abs( q.y ) ) ) * ( 1.0 - smoothstep( 0.55, 1.0, abs( q.x ) ) ) * vA;
        if ( a < 0.02 ) discard;
        gl_FragColor = vec4( vec3( 0.78, 0.87, 1.0 ) * mix( 1.0, 0.4, uNight ), a * 0.5 );
      }` }));

  // Gusts: pale streaks that race across the view, and a few leaves on the way.
  const gusts = cloud(320, 29, new THREE.ShaderMaterial({ ...dots, uniforms: { ...shared, uGust: u.uGust },
    vertexShader: /* glsl */`uniform float uTime, uScale, uGust; uniform vec2 uCentre; varying float vA, vLeaf, vSpin; varying vec2 vCourse;
      ${WRAP}${COURSE}
      void main() {
        float own = fract( position.x * 5.17 + position.z * 2.93 ), speed = 8.0 + 8.0 * own, rim; vec3 p = position;
        p.y = 0.4 + own * 6.0 + 0.5 * sin( uTime * 1.3 + own * 30.0 );
        p.x += uTime * speed; p.z += uTime * speed * 0.35 + 0.8 * sin( uTime * 0.9 + own * 20.0 );
        p.xz = wrap( p.xz, rim );
        vLeaf = step( 0.82, fract( own * 9.1 ) ); vSpin = uTime * ( 2.0 + own * 4.0 ) + own * 30.0;
        vA = clamp( uGust, 0.0, 1.0 ) * step( own, clamp( uGust * 0.9, 0.0, 1.0 ) ) * ( 1.0 - smoothstep( 0.8, 1.0, rim ) );
        vec4 v = viewMatrix * vec4( p, 1.0 ); vCourse = courseOf( v.xyz, vec3( 1.0, 0.0, 0.35 ) ); gl_Position = projectionMatrix * v;
        gl_PointSize = vA < 0.01 ? 0.0 : max( 1427.0 * uScale * mix( 0.9, 0.12, vLeaf ) / -v.z, 2.0 );
      }`,
    fragmentShader: /* glsl */`uniform float uNight; varying float vA, vLeaf, vSpin; varying vec2 vCourse;
      ${ALONG}
      void main() {
        vec2 q = gl_PointCoord * 2.0 - 1.0, l = along( vCourse );
        float streak = ( 1.0 - smoothstep( 0.0, 0.07, abs( l.y ) ) ) * ( 1.0 - smoothstep( 0.2, 1.0, abs( l.x ) ) );
        float c = cos( vSpin ), s = sin( vSpin ); vec2 r = vec2( q.x * c - q.y * s, ( q.x * s + q.y * c ) * 2.2 );
        float leaf = 1.0 - smoothstep( 0.55, 1.0, length( r ) );
        float a = mix( streak * 0.42, leaf, vLeaf ) * vA;
        if ( a < 0.02 ) discard;
        vec3 body = mix( vec3( 0.93, 0.96, 1.0 ), mix( vec3( 0.46, 0.62, 0.22 ), vec3( 0.78, 0.5, 0.16 ), step( 0.5, fract( vSpin * 0.13 ) ) ), vLeaf );
        gl_FragColor = vec4( body * mix( 1.0, 0.4, uNight ), a );
      }` }));

  // Dust and heat: warm motes that drift and, in a heat wave, rise.
  const dust = cloud(520, 53, new THREE.ShaderMaterial({ ...dots, uniforms: { ...shared, uDust: u.uDust, uRise: u.uRise },
    vertexShader: /* glsl */`uniform float uTime, uScale, uDust, uRise; uniform vec2 uCentre; varying float vA;
      ${WRAP}
      void main() {
        float own = fract( position.x * 3.71 + position.z * 6.13 ), rim; vec3 p = position;
        p.y = mod( position.y * 0.5 + uTime * ( 0.12 + uRise * 0.55 ) * ( 0.5 + own ), 6.0 ) + 0.1;
        p.xz += uTime * vec2( 0.9, 0.3 ) * ( 0.4 + own ) + 0.5 * vec2( sin( uTime * 0.7 + own * 40.0 ), cos( uTime * 0.5 + own * 55.0 ) );
        p.xz = wrap( p.xz, rim );
        vA = clamp( uDust, 0.0, 1.0 ) * step( own, clamp( uDust, 0.0, 1.0 ) ) * ( 1.0 - smoothstep( 0.8, 1.0, rim ) ) * smoothstep( 0.0, 0.8, p.y ) * ( 1.0 - smoothstep( 4.5, 6.0, p.y ) );
        vec4 v = viewMatrix * vec4( p, 1.0 ); gl_Position = projectionMatrix * v;
        gl_PointSize = vA < 0.01 ? 0.0 : max( 1427.0 * uScale * ( 0.07 + 0.09 * own ) / -v.z, 1.8 );
      }`,
    fragmentShader: /* glsl */`uniform float uNight; varying float vA;
      void main() { float r = length( gl_PointCoord - 0.5 ) * 2.0; if ( r > 1.0 ) discard; gl_FragColor = vec4( vec3( 0.86, 0.7, 0.45 ) * mix( 1.0, 0.4, uNight ), vA * 0.45 * ( 1.0 - smoothstep( 0.3, 1.0, r ) ) ); }` }));

  // Ice: tiny points that catch the light, and go out again.
  const ice = cloud(700, 71, new THREE.ShaderMaterial({ ...dots, blending: THREE.AdditiveBlending, uniforms: { ...shared, uIce: u.uIce },
    vertexShader: /* glsl */`uniform float uTime, uScale, uIce; uniform vec2 uCentre; varying float vA;
      ${WRAP}
      void main() {
        float own = fract( position.x * 6.77 + position.z * 4.21 ), rim; vec3 p = position;
        p.y = mod( position.y - uTime * 0.25 * ( 0.5 + own ), box.y ) - 0.3;
        p.xz += 0.4 * vec2( sin( uTime * 0.4 + own * 50.0 ), cos( uTime * 0.3 + own * 70.0 ) );
        p.xz = wrap( p.xz, rim );
        float glint = pow( max( 0.0, sin( uTime * 2.4 + own * 90.0 ) ), 6.0 );
        vA = clamp( uIce, 0.0, 1.0 ) * step( own, 0.7 ) * glint * ( 1.0 - smoothstep( 0.8, 1.0, rim ) ) * smoothstep( box.y - 0.4, box.y - 3.0, p.y + 0.3 );
        vec4 v = viewMatrix * vec4( p, 1.0 ); gl_Position = projectionMatrix * v;
        gl_PointSize = vA < 0.01 ? 0.0 : max( 1427.0 * uScale * 0.09 / -v.z, 2.0 );
      }`,
    fragmentShader: /* glsl */`varying float vA;
      void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; float star = max( 1.0 - smoothstep( 0.0, 0.18, abs( q.x ) ), 1.0 - smoothstep( 0.0, 0.18, abs( q.y ) ) ) * ( 1.0 - length( q ) ); if ( star < 0.02 ) discard; gl_FragColor = vec4( vec3( 0.75, 0.9, 1.3 ), star * vA ); }` }));

  // Lightning: a jagged bolt on the horizon for a moment, new each time.
  const bolt = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#eef3ff', transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  bolt.frustumCulled = false; bolt.visible = false;
  let boltSlot = -1;
  const strike = slot => {
    const a = hash(slot * 5.3) * Math.PI * 2, r = 38 + hash(slot * 2.1) * 14, pts = [];
    let x = Math.cos(a) * r, z = Math.sin(a) * r, y = 24;
    for (let i = 0; i < 9; i++) { pts.push(new THREE.Vector3(x, y, z)); y -= 2.8 + hash(slot + i) * 1.4; x += (hash(slot * 7 + i) - 0.5) * 3.6; z += (hash(slot * 11 + i) - 0.5) * 3.6; }
    bolt.geometry.setFromPoints(pts);
  };

  const all = [rain, gusts, dust, ice];
  scene.add(...all, bolt);

  /** Light that lightning adds for a moment, 0 when there is none. */
  let flash = 0, lastFlash = 0, strikes = 0;
  /** Sets what the weather should look like; animate: let it come over a second or two. */
  function set(weather, animate = true) {
    const id = LOOKS[weather?.id] ? weather.id : 'fair', look = LOOKS[id], s = SCALE[weather?.severity ?? 2] ?? 1;
    for (const k of AMOUNTS) goal[k] = (look[k] ?? 0) * (k === 'wet' || k === 'dry' ? Math.min(1, s) : s);
    goal.slant = (look.slant ?? 0) * Math.min(1.2, s);
    [goal.tr, goal.tg, goal.tb] = [0, 1, 2].map(i => 1 + ((look.tint?.[i] ?? 1) - 1) * s);
    if (reducedMotion) { goal.gust = Math.min(goal.gust, 0.4); goal.bolts = 0; }
    if (!animate) { Object.assign(cur, goal); apply(); }
    return id;
  }
  function apply() {
    LOOK.uDry.value = clamp(cur.dry, 0, 1); LOOK.uWet.value = clamp(cur.wet, 0, 1); LOOK.uGust.value = cur.gust;
    u.uRain.value = reducedMotion ? cur.rain * 0.5 : cur.rain; u.uSlant.value = cur.slant; u.uGust.value = cur.gust; u.uDust.value = cur.dust + cur.glare * 0.1; u.uIce.value = cur.ice; u.uRise.value = cur.rise;
    rain.visible = u.uRain.value > 0.01; gusts.visible = cur.gust > 0.05 && !reducedMotion; dust.visible = u.uDust.value > 0.02 && !reducedMotion; ice.visible = cur.ice > 0.02 && !reducedMotion;
  }
  /** Moves toward the look that was set. Returns whether the light has to be worked out again. */
  function update(t, dt, x, z) {
    shared.uCentre.value.set(x, z);
    let moved = false;
    const k = 1 - Math.exp(-dt / 1.1);
    for (const key of KEYS) { const d = goal[key] - cur[key]; if (Math.abs(d) > 1e-4) { cur[key] = Math.abs(d) < 2e-3 ? goal[key] : cur[key] + d * k; moved = true; } }
    if (moved) apply();
    // A strike every few seconds in a storm: bright at once, then it fades with a second, weaker flicker.
    flash = 0;
    if (cur.bolts > 0.05 && !reducedMotion) {
      const period = 6.5, slot = Math.floor(t / period), start = slot * period + hash(slot) * 4, since = t - start;
      if (hash(slot * 1.7) < 0.8 * cur.bolts && since > 0 && since < 0.9) {
        flash = Math.exp(-since * 7) * (0.55 + 0.45 * Math.abs(Math.sin(since * 38))) + (since > 0.28 ? 0.35 * Math.exp(-(since - 0.28) * 14) : 0);
        if (slot !== boltSlot) { boltSlot = slot; strikes++; strike(slot); }
      }
    }
    bolt.visible = flash > 0.02; bolt.material.opacity = clamp(flash, 0, 1);
    const changed = moved || flash > 0 || lastFlash > 0; lastFlash = flash;
    return { moved, flash, changed };
  }
  /** Changes the colours and strengths of the light of the moment, where now holds them and night is 0 by day and 1 at night. */
  function grade(now) {
    const day = 1 - now.night * 0.85, g = clamp(cur.grey * day, 0, 1), dim = clamp(cur.dim, 0, 0.8);
    if (g > 0.001) {
      grey.copy(OVERCAST[0]).multiplyScalar(1 - 0.5 * dim); now.zenith.lerp(grey, g);
      grey.copy(OVERCAST[1]).multiplyScalar(1 - 0.45 * dim); now.horizon.lerp(grey, g); now.glow.lerp(grey, g * 0.9);
      now.light.lerp(grey.copy(OVERCAST[2]), g * 0.4);
    }
    tint.setRGB(cur.tr, cur.tg, cur.tb);
    if (cur.tr !== 1 || cur.tg !== 1 || cur.tb !== 1) for (const c of ['light', 'sky', 'zenith', 'horizon', 'glow']) { mix.copy(tint).lerp(grey.setRGB(1, 1, 1), now.night * 0.7); now[c].multiply(mix); }
    now.power *= 1 - 0.7 * dim - 0.16 * g; now.fill *= 1 - 0.5 * dim + 0.14 * cur.glare; now.env *= 1 - 0.55 * dim;
    now.exposure *= 1 + 0.1 * cur.glare - 0.2 * dim;
  }
  /** How near the end of the world comes: [near factor, far factor]. */
  const fogOf = () => { const f = clamp(cur.fog + cur.haze * 0.7, 0, 1); return [1 - 0.6 * f, 1 - 0.55 * f]; };
  /** How much faster the clouds go. */
  const hurry = () => 1 + cur.gust * 2.2 + cur.dim * 0.6;
  set(null, false);
  return { set, update, grade, fogOf, hurry, get look() { return cur; }, get flash() { return flash; }, /** How many flashes there were so far. */ get strikes() { return strikes; } };
}
