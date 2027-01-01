// Shows what a figure reaches: one region that follows exactly the covered tiles, with an outline that flows along
// it, and the figures inside that gain or lose by it lit up. The region is drawn by one shader on one flat sheet:
// every pixel asks a small map of the tiles how far it is from the border, so any shape gets clean round corners.
import * as THREE from 'three';
import { SIZE, tilesOf, middleOf } from '../rules/kingdom.js';
import { LOOK, NOISE, rgb } from './figures.js';

const HOME = (SIZE - 1) / 2, HEIGHT = 0.06;
// The map holds the whole grid of tiles, see lands.js: islands may come anywhere.
const X0 = -128, Y0 = -128, W = 256, H = 256;
/** One colour for each way influence travels. */
const TINT = Object.fromEntries(Object.entries({ radius: '#ffc62e', road: '#ff8a2b', canal: '#1fb6ff', land: '#ff6fae', none: '#ffffff' }).map(([k, hex]) => [k, new THREE.Color(hex)]));
const GOOD = new THREE.Color(0.3, 1, 0.1), BAD = new THREE.Color(1, 0.05, 0.07), SELF = new THREE.Color(0.55, 0.5, 0.38);

const vertexShader = `varying vec2 vTile; void main() { vec4 w = modelMatrix * vec4( position, 1.0 ); vTile = w.xz + ${(HOME + 0.5).toFixed(1)} - vec2( ${X0.toFixed(1)}, ${Y0.toFixed(1)} ); gl_Position = projectionMatrix * viewMatrix * w; }`;
const fragmentShader = /* glsl */`
  varying vec2 vTile; ${NOISE}
  uniform sampler2D uMap; uniform vec3 uTint; uniform vec2 uSource, uSpan; uniform float uTime, uShow, uReach, uFill, uNext, uBad, uNight, uBehind;
  vec4 tileAt( vec2 c ) { return texelFetch( uMap, ivec2( c ), 0 ); }
  /** x: distance to the border of the region (negative inside), y: how far along the border, in tiles. Whole numbers meet at corners. */
  vec2 border( vec2 p, vec4 which ) {
    vec2 c = floor( p ), f = p - c, best = vec2( 1.0, 0.0 ); bool inside = dot( tileAt( c ), which ) > 0.5; float d = 1.0;
    for ( int y = -1; y <= 1; y ++ ) for ( int x = -1; x <= 1; x ++ ) {
      vec2 o = vec2( x, y ); if ( ( dot( tileAt( c + o ), which ) > 0.5 ) == inside ) continue;
      vec2 q = clamp( f, o, o + 1.0 ) - f; float l = length( q );
      if ( l < d ) { d = l; best = q; }
    }
    if ( ! inside ) best = -best;
    float along = abs( best.x ) > abs( best.y ) ? p.y * sign( best.x ) : -p.x * sign( best.y );
    return vec2( inside ? -d : d, along );
  }
  vec4 over( vec4 low, vec3 c, float a ) { float sum = a + low.a * ( 1.0 - a ); return vec4( ( c * a + low.rgb * low.a * ( 1.0 - a ) ) / max( sum, 0.0001 ), sum ); }
  void main() {
    float px = max( length( dFdx( vTile ) ), length( dFdy( vTile ) ) ), wide = max( 0.029, px * 1.1 );
    vec4 here = tileAt( floor( vTile ) ); vec2 main = border( vTile, vec4( 1, 0, 0, 0 ) ); float d = main.x - 0.05;
    vec2 away = vTile - uSource; float far = length( away );
    vec4 c = vec4( 0.0 );
    // Soft fill, deeper towards the border, with a slow ripple running outwards; tiles of affected figures stand out.
    float ripple = 0.5 + 0.5 * sin( far * 1.7 - uTime * 1.6 ), side = here.b * 2.0 - 1.0, hit = here.a;
    float fill = d < 0.0 ? 0.15 + 0.05 * ripple + 0.26 * exp( d * 6.0 ) : 0.0;
    c = over( c, uTint, fill * uFill );
    vec2 inTile = abs( fract( vTile ) - 0.5 );
    c = over( c, side > 0.0 ? ${rgb('#55d63a')} : ${rgb('#ff2f3f')}, hit * 0.26 * smoothstep( 0.47, 0.42, max( inTile.x, inTile.y ) ) );
    // A dark hem keeps the outline readable on snow and sand; the light on it wanders along.
    float line = 1.0 - smoothstep( wide, wide + px, abs( d ) ), hem = smoothstep( 0.17, 0.03, abs( d ) );
    float gleam = 0.5 + 0.5 * sin( 6.2832 * ( main.y - uTime * 0.35 ) );
    c = over( c, uTint * 0.12, hem * 0.5 );
    c = over( c, mix( uTint, vec3( 1.0, 0.97, 0.88 ), 0.06 + 0.5 * gleam * gleam ), line );
    // What the next level would add: dashes marching around it.
    if ( uNext > 0.5 ) {
      vec2 more = border( vTile, vec4( 0, 1, 0, 0 ) ); float e = more.x - 0.05, fresh = smoothstep( 0.03, 0.09, d );
      float dash = smoothstep( 0.0, 0.08, abs( fract( more.y * 3.0 - uTime * 0.5 ) - 0.5 ) - 0.17 );
      c = over( c, uTint, ( e < 0.0 ? 0.09 : 0.0 ) * fresh );
      c = over( c, uTint * 0.12, smoothstep( 0.13, 0.03, abs( e ) ) * 0.34 * fresh );
      c = over( c, mix( uTint, vec3( 1.0 ), 0.3 ), ( 1.0 - smoothstep( wide * 0.8, wide * 0.8 + px, abs( e ) ) ) * dash * fresh );
    }
    float grown = 1.0 - smoothstep( uReach - 0.6, uReach, far );
    c.a *= grown;
    // Four corners around the figure itself.
    vec2 b = abs( away ) - uSpan + 0.03, tip = abs( away ) - uSpan + 0.3; float s = length( max( b, 0.0 ) ) + min( max( b.x, b.y ), 0.0 ) + 0.03, corner = step( 0.0, min( tip.x, tip.y ) );
    vec3 mine = uBad > 0.5 ? ${rgb('#ff2f3f')} : vec3( 1.0, 0.98, 0.92 );
    c = over( c, mine, ( s < 0.0 ? 0.12 + 0.3 * uBad : 0.0 ) );
    c = over( c, vec3( 0.05, 0.03, 0.02 ), smoothstep( 0.1, 0.03, abs( s ) ) * corner * 0.4 );
    c = over( c, mine, ( 1.0 - smoothstep( wide, wide + px, abs( s ) ) ) * corner );
    // Behind a house only the outline shows through, faintly.
    if ( uBehind > 0.5 ) c.a *= 0.38 * max( line * grown, ( 1.0 - smoothstep( wide, wide + px, abs( s ) ) ) * corner );
    c.a *= uShow; if ( c.a < 0.004 ) discard;
    gl_FragColor = vec4( c.rgb * mix( 1.0, 0.62, uNight ), c.a );
  }`;

export function createInfluence(scene, figures3D) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const data = new Uint8Array(W * H * 4), map = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
  map.magFilter = map.minFilter = THREE.NearestFilter; map.needsUpdate = true;
  const uniforms = { ...LOOK, uMap: { value: map }, uTint: { value: new THREE.Color() }, uSource: { value: new THREE.Vector2() }, uSpan: { value: new THREE.Vector2(0.5, 0.5) }, uTime: { value: 0 }, uShow: { value: 0 }, uReach: { value: 0 }, uFill: { value: 1 }, uNext: { value: 0 }, uBad: { value: 0 } };
  const sheet = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  // Two sheets: the picture itself, and what of its outline is hidden behind figures.
  const layers = [0, 1].map(behind => {
    const m = new THREE.Mesh(sheet, new THREE.ShaderMaterial({ vertexShader, fragmentShader, transparent: true, depthWrite: false, depthFunc: behind ? THREE.GreaterDepth : THREE.LessEqualDepth, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, uniforms: { ...uniforms, uBehind: { value: behind } } }));
    m.position.y = HEIGHT; m.renderOrder = 5 + behind; m.frustumCulled = false; scene.add(m);
    return m;
  });
  let shown = false, age = 0, span = 1, last = '';
  const labels = [];

  /** Writes one channel of the map for some tiles, and widens the sheet to hold them. */
  function paint(tiles, channel, value = 255) {
    for (const [x, y] of tiles) {
      const i = x - X0, j = y - Y0; if (i < 1 || j < 1 || i >= W - 1 || j >= H - 1) continue;
      data[(j * W + i) * 4 + channel] = value;
      low.x = Math.min(low.x, x); low.y = Math.min(low.y, y); high.x = Math.max(high.x, x); high.y = Math.max(high.y, y);
    }
  }
  const low = new THREE.Vector2(), high = new THREE.Vector2();

  /** coverage: as Kingdom.coverage() gives it, for a figure at x, y. span: how many tiles it stands on, as spanOf() tells. next: the coverage after an upgrade. ok = false: it cannot stand here. fill: how strong the colour of the area is. */
  function show(coverage, { x, y, span: [w, h] = [1, 1], next = null, ok = true, fill = 1 }) {
    const { via, tiles, targets } = coverage, gained = next?.tiles ?? [];
    const own = Array.from({ length: w * h }, (_, i) => [x + i % w, y + Math.floor(i / w)]), mx = x + (w - 1) / 2, my = y + (h - 1) / 2; // its middle
    data.fill(0); low.set(x, y); high.set(x + w - 1, y + h - 1);
    paint(tiles, 0); paint(tiles, 1); paint(gained, 1);
    // The figure stands in its own area: no hole around it.
    if (tiles.some(([a, b]) => Math.max(x - a, 0, a - x - w + 1) + Math.max(y - b, 0, b - y - h + 1) <= 1)) { paint(own, 0); paint(own, 1); }
    const more = gained.some(([a, b]) => !data[((b - Y0) * W + a - X0) * 4]);
    for (const { figure: f, good, path } of targets) { const its = tilesOf(f); paint(its, 2, good ? 255 : 0); if (path || tiles.some(([a, b]) => its.some(([i, j]) => a === i && b === j))) paint(its, 3); }
    map.needsUpdate = true;
    for (const m of layers) { m.position.x = (low.x + high.x) / 2 - HOME; m.position.z = (low.y + high.y) / 2 - HOME; m.scale.set(high.x - low.x + 3, 1, high.y - low.y + 3); m.visible = true; }
    uniforms.uTint.value.copy(TINT[via] ?? TINT.radius); uniforms.uSource.value.set(mx - X0 + 0.5, my - Y0 + 0.5); uniforms.uSpan.value.set(w / 2, h / 2);
    uniforms.uFill.value = via === 'land' ? 0.45 : fill; // a whole land in full colour is too much
    uniforms.uNext.value = more ? 1 : 0; uniforms.uBad.value = ok ? 0 : 1;
    span = Math.max(Math.hypot(mx - low.x, my - low.y), Math.hypot(mx - high.x, my - high.y), Math.hypot(mx - low.x, my - high.y), Math.hypot(mx - high.x, my - low.y)) + 2;
    // The area opens from its figure, but only when it is a new one.
    const key = [via, x, y].join(); if (key !== last || !shown) age = 0;
    last = key; shown = true;
    const lights = new Map([[figures3D.spot(mx - HOME, my - HOME), ok ? SELF : BAD]]);
    // A figure that both gains and loses counts as a loss: that is what the player should see.
    for (const { figure: f, good } of targets) { const at = middleOf(f), spot = figures3D.spot(at.x - HOME, at.y - HOME); if (lights.get(spot) !== BAD) lights.set(spot, good ? GOOD : BAD); }
    figures3D.highlight(lights);
    labels.length = 0;
    // Truffles first: where labels are too close to each other, the first one stays.
    for (const { figure: f, text, good, truffles } of [...targets].sort((a, b) => Boolean(b.truffles) - Boolean(a.truffles))) if (text) labels.push({ ...middleOf(f), text, good, ...(truffles && { kind: 'truffles' }) });
  }
  function hide() {
    if (!shown) return;
    shown = false; labels.length = 0; figures3D.highlight();
  }
  function update(t, dt) {
    const show = uniforms.uShow;
    show.value = THREE.MathUtils.clamp(show.value + (shown ? dt : -dt) * (still ? 100 : 7), 0, 1);
    for (const m of layers) m.visible = show.value > 0; // drawn once unseen before the first update: that compiles the shader
    if (!show.value) return;
    age += dt; const k = still ? 1 : Math.min(1, age / 0.45);
    uniforms.uReach.value = 1 + span * (1 - (1 - k) ** 3);
    if (!still) { uniforms.uTime.value = t; LOOK.uPulse.value = 0.85 + 0.25 * Math.sin(t * 3); }
  }
  function dispose() { map.dispose(); sheet.dispose(); for (const m of layers) m.material.dispose(); }
  return { show, hide, update, labels, dispose };
}
