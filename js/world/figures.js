// Draws every figure of the kingdom. Equal figures share one model, and all models share a few
// BatchedMeshes (one per material), so a full board costs a handful of draw calls.
// Also here: what the seasons and the highlight do to the shared materials, for figures and wild plants alike.
import * as THREE from 'three';
import { matte, water, glow, rngFrom } from './kit.js';
import { SIZE } from '../rules/kingdom.js';

const HALF = (SIZE - 1) / 2;

/** Random values for the shaders. One smooth texture read replaces four hashes per noise sample. */
function noiseTexture() {
  const rng = rngFrom(31), data = Uint8Array.from({ length: 256 * 256 }, () => rng() * 256), t = new THREE.DataTexture(data, 256, 256, THREE.RedFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}
/** The season of places that have one of their own, whatever the calendar says: 256 by 256 tiles with home in the middle, as spring, autumn, snow and how much of it is the place's own. See paintPlaces() in sky/seasons.js. */
export const PLACES = 256, NOWHERE = new THREE.DataTexture(new Uint8Array(4), 1, 1); NOWHERE.needsUpdate = true;
/** The map has one spot for every tile. Made so much stronger, up to all of it, a tile beside one that is half its own stays its own up to the edge. */
export const FULL = 4 / 3;
export const placesTexture = (data = new Uint8Array(PLACES * PLACES * 4)) => { const t = new THREE.DataTexture(data, PLACES, PLACES); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
export const noSteam = () => Array.from({ length: 4 }, () => new THREE.Vector4());
/** Shared by every material: how much of each season there is (summer is what is left), and how strongly highlighted figures shine. */
export const LOOK = { uNoise: { value: noiseTexture() }, uSpring: { value: 0 }, uAutumn: { value: 0 }, uSnow: { value: 0 }, uPlaces: { value: NOWHERE }, uDry: { value: 0 }, uWet: { value: 0 }, uGust: { value: 0 }, uNight: { value: 0 }, uPulse: { value: 1 },
  // Mist: how much of it, its colour, how far it has drifted, and up to four places that are never without: x, z, how far it reaches, how much.
  uMist: { value: 0 }, uMistTone: { value: new THREE.Color('#dfeaf0') }, uMistAt: { value: new THREE.Vector2() }, uSteam: { value: noSteam() } };
/** yearAt( place ): how much spring (x), autumn (y) and snow (z) there is at a spot of the world. */
export const YEAR_AT = /* glsl */`
  uniform sampler2D uPlaces; uniform float uSpring, uAutumn, uSnow;
  vec4 ownYear( vec2 p ) { vec4 own = texture2D( uPlaces, ( p + ${(7 + PLACES / 2 + 0.5).toFixed(1)} ) / ${PLACES.toFixed(1)} ); return own * min( ${FULL.toFixed(3)}, 1.0 / max( own.a, 0.001 ) ); }
  vec3 yearAt( vec2 p ) { vec4 own = ownYear( p ); return vec3( uSpring, uAutumn, uSnow ) * ( 1.0 - own.a ) + own.rgb; }
`;
export const NOISE = /* glsl */`
  uniform sampler2D uNoise; uniform float uDry, uWet;
  float hash( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
  float noise( vec2 p ) {
    vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
    return texture2D( uNoise, ( i + f + 0.5 ) / 256.0 ).r;
  }
  float fbm( vec2 p ) { return noise( p ) * 0.55 + noise( p * 2.1 + 7.3 ) * 0.3 + noise( p * 4.3 + 3.1 ) * 0.15; }
  float cloudShade( vec2 p, float t ) { return 1.0 - 0.2 * smoothstep( 0.52, 0.74, fbm( p * 0.085 + vec2( t * 0.02, t * 0.007 ) ) ); }
`;
/** inMist( colour, place ): mist lies over water and low ground in drifting banks, and roofs and treetops look out of it. It needs NOISE. Every surface works it out for itself: sheets of
 *  mist would cost a phone too much, and cut through the houses in straight lines. */
export const MIST = /* glsl */`
  uniform float uMist; uniform vec3 uMistTone; uniform vec2 uMistAt; uniform vec4 uSteam[4];
  vec3 inMist( vec3 c, vec3 at ) {
    float much = uMist;
    for ( int i = 0; i < 4; i++ ) if ( uSteam[i].w > 0.0 ) much = max( much, uSteam[i].w * ( 1.0 - smoothstep( 0.45, 1.0, length( at.xz - uSteam[i].xy ) / uSteam[i].z ) ) );
    if ( much < 0.004 ) return c;
    float bank = fbm( at.xz * 0.17 + uMistAt ), top = -0.1 + 1.5 * bank;
    return mix( c, uMistTone, much * smoothstep( top, top - 1.3, at.y ) * smoothstep( 0.4, 0.68, bank ) );
  }
`;
/** A palette colour as a linear GLSL constant. */
export const rgb = hex => `vec3(${new THREE.Color(hex).toArray().map(n => n.toFixed(4)).join()})`;

// Leaves are told from everything else by their colour: green, but not the bluish green of pines, which stay green all year.
const DRESS = {
  matte: /* glsl */`{
    vec3 c = diffuseColor.rgb; float crown = CROWN;
    TURNED
    diffuseColor.rgb = c;
    if ( vYear.x + vYear.y + vYear.z + uDry + uWet > 0.0 ) { // nothing to do in a plain summer
    float own = hash( floor( vRoot * 8.0 ) + 5.0 ), patchy = noise( vSpot.xz * 7.0 + vSpot.y * 9.0 );
    float leaf = smoothstep( 0.0, 0.04, c.g - max( c.r, c.b ) * 1.02 ) * smoothstep( 0.40, 0.30, c.b / max( c.g, 0.001 ) );
    c = mix( c, c * vec3( 1.12, 1.16, 0.8 ), vYear.x * leaf );
    vec3 bloom = mix( ${rgb('#ffb3c8')}, ${rgb('#ffe6ec')}, step( 0.5, fract( own * 7.0 ) ) );
    c = mix( c, bloom, vYear.x * leaf * crown * step( 0.42, own ) * ( 0.35 + 0.65 * smoothstep( 0.25, 0.5, patchy ) ) );
    vec3 gold = mix( mix( ${rgb('#c9481f')}, ${rgb('#e98a1f')}, smoothstep( 0.1, 0.5, own ) ), ${rgb('#f2bd2e')}, smoothstep( 0.45, 0.9, own ) );
    gold = mix( ${rgb('#c9a548')}, gold * ( 0.8 + 0.4 * patchy ), crown );
    c = mix( c, gold * clamp( 0.45 + c.g * 1.5, 0.5, 1.15 ), vYear.y * leaf * 0.92 );
    c = mix( c, c * vec3( 1.32, 0.98, 0.5 ), uDry * leaf * 0.6 ); // dry spells and droughts scorch the leaves
    c *= 1.0 - 0.14 * uWet; // rain darkens everything
    float plant = max( leaf, smoothstep( 0.02, 0.06, c.g - c.r ) * smoothstep( 0.0, 0.03, c.g - c.b ) ); // pines too
    c = mix( c, mix( c, ${rgb('#8b8263')}, 0.45 ), vYear.z * leaf );
    WILD
    // Snow lies on whatever faces the sky, thinner on the ground, so that roads and fields can still be read. Colours tell the
    // buildings apart, so roofs get a dusting with a few clear drifts; trees are white at the top and green below.
    float up = dot( normal, ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );
    float cover = smoothstep( 0.3, 0.62, up + ( patchy - 0.5 ) * 0.4 ) * vYear.z * mix( FLAT, 0.95, smoothstep( 0.05, 0.16, vHigh ) );
    float drift = smoothstep( 0.62, 0.69, noise( vSpot.xz * 3.8 + vSpot.y * 2.0 ) * 0.75 + patchy * 0.25 );
    float treetop = 0.12 + 0.72 * smoothstep( TREETOP, vHigh + ( patchy - 0.5 ) * 0.3 );
    cover *= mix( mix( 1.0, 0.14 + 0.8 * drift, BUILT * smoothstep( 0.08, 0.14, vHigh ) ), treetop, plant );
    diffuseColor.rgb = mix( c, ${rgb('#e6eef8')}, cover ); roughnessFactor = mix( roughnessFactor, 0.95, cover ); } }`,
  water: `diffuseColor = mix( diffuseColor, vec4( ${rgb('#c4dfe9')} * ( 0.85 + 0.3 * noise( vSpot.xz * 5.0 ) ), 0.97 ), vYear.z * 0.85 ); roughnessFactor = mix( roughnessFactor, 0.35, vYear.z );`,
  // Lit windows: in winter those of heated homes glow by day too, and those of cold homes go out.
  glow: `totalEmissiveRadiance *= 1.0 - 0.8 * vYear.z * max( -vWarm, 0.0 ); totalEmissiveRadiance += ${rgb('#ff9a35')} * 1.1 * vYear.z * max( vWarm, 0.0 ) * ( 1.0 - uNight );`,
  plain: '',
};
/** Puts a (cloned) material into the mist that is not dressed for the seasons: what somebody wears or carries. What its shaders do already stays. */
export function misty(material) {
  const before = material.onBeforeCompile, key = before.toString();
  material.onBeforeCompile = (s, renderer) => {
    before.call(material, s, renderer); Object.assign(s.uniforms, LOOK);
    s.vertexShader = 'varying vec3 vMisty;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 stand = vec4( transformed, 1.0 );
      #ifdef USE_INSTANCING
        stand = instanceMatrix * stand;
      #endif
      vMisty = ( modelMatrix * stand ).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vMisty;\n${NOISE}\n${MIST}`)
      .replace('#include <fog_fragment>', '#include <fog_fragment>\ngl_FragColor.rgb = inMist( gl_FragColor.rgb, vMisty );');
  };
  material.customProgramCacheKey = () => 'misty' + key; // or three.js takes all of them for the same
  return material;
}

/** Teaches a (cloned) material the seasons. kind: matte, water, glow (batched only) or plain. wild: plants outside the kingdom.
 *  lit: can be highlighted. sway: GLSL that moves the vertices. */
export function dress(material, kind, { wild = false, lit = false, sway = '', uniforms = {}, vertex = '' } = {}) {
  const look = DRESS[kind].replace('WILD', wild ? `c = mix( c, ${rgb('#b9ad8a')}, vYear.z * 0.55 * ( 1.0 - crown ) );` : '').replace('TREETOP', wild ? '0.32, 0.98' : '0.38, 0.86').replace('FLAT', wild ? '0.9' : '0.24').replace('BUILT', wild ? '0.0' : '1.0').replace('CROWN', 'smoothstep( 0.2, 0.34, vHigh )')
    // Some wild trees are painted golden: that is for autumn only.
    .replace('TURNED', wild ? `c = mix( c, ${rgb('#8fbd4c')} * ( 0.6 + 0.55 * c.g ), crown * smoothstep( 0.3, 0.42, c.r - c.b ) * step( 0.1, c.g - c.b ) );` : '');
  const warm = kind === 'glow' ? 'varying float vWarm;' : '';
  material.onBeforeCompile = s => {
    Object.assign(s.uniforms, LOOK, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vSpot, vYear; varying vec2 vRoot; varying float vHigh;\n${lit ? 'varying vec3 vLit;' : ''} ${warm}\n${YEAR_AT}\n${vertex}`)
      // The colour of an instance is not paint here but light: see highlight().
      .replace('#include <color_vertex>', THREE.ShaderChunk.color_vertex.replace('vColor.xyz *= batchingColor.xyz;', 'vLit = batchingColor;' + (warm && `
        { int size = textureSize( batchingColorTexture, 0 ).x, j = int( getIndirectIndex( gl_DrawID ) ); vWarm = texelFetch( batchingColorTexture, ivec2( j % size, j / size ), 0 ).a; }`)))
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { mat4 stand = modelMatrix;
        #if defined( USE_BATCHING )
          stand = stand * batchingMatrix;
        #elif defined( USE_INSTANCING )
          stand = stand * instanceMatrix;
        #endif
        vSpot = ( stand * vec4( transformed, 1.0 ) ).xyz; vRoot = stand[3].xz; vYear = yearAt( vRoot ); vHigh = vSpot.y - ${wild ? 'stand[3].y' : '0.0'}; }
        ${sway}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vSpot, vYear; varying vec2 vRoot; varying float vHigh; uniform float uPulse, uNight;\n${lit ? 'varying vec3 vLit;' : ''} ${warm}\n${NOISE}\n${MIST}`)
      .replace('#include <fog_fragment>', '#include <fog_fragment>\ngl_FragColor.rgb = inMist( gl_FragColor.rgb, vSpot );')
      .replace('#include <normal_fragment_maps>', warm ? '' : look)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        ${warm && look}
        ${lit ? `{ float edge = 1.0 - max( dot( normal, normalize( vViewPosition ) ), 0.0 ), lit = max( vLit.r, max( vLit.g, vLit.b ) );
          diffuseColor.rgb = mix( diffuseColor.rgb, vLit, 0.17 * lit );
          totalEmissiveRadiance += vLit * ( 0.045 + 0.6 * edge * edge * edge ) * uPulse; }` : ''}`);
  };
  material.customProgramCacheKey = () => 'dress' + kind + wild + lit + sway + vertex;
  return material;
}

/** On the way to the map the land goes back to what it was before anybody came, tile by tile: first what was built there goes, then the wild plants come.
 *  k: how far all of it is, 0 (the town) to 1 (the map). Both tell from 0 to 1 how much there is on tile x, y. */
const turnOf = (k, x, y) => THREE.MathUtils.clamp(k * 1.5 - (((x * 7 + y * 13) % 5 + 5) % 5) / 8, 0, 1);
export const builtOn = (k, x, y) => 1 - THREE.MathUtils.smoothstep(turnOf(k, x, y), 0, 0.6);
export const wildOn = (k, x, y) => THREE.MathUtils.smoothstep(turnOf(k, x, y), 0.4, 1);

const PAGE = 80000; // vertices in one buffer
const SPARE = 5; // tiles around the view in which figures are still drawn
/** still: scenery that never moves. It is left out as a whole while nobody looks that way, and then costs nothing. */
export function createFigures(scene, { still = false } = {}) {
  const kinds = new Map(), models = new Map(), figures = new Set(); // kinds: ways to draw -> { material, source, castShadow, pages }
  const m4 = new THREE.Matrix4(), spot = new THREE.Vector3(), size = new THREE.Vector3(), upright = new THREE.Quaternion();
  const DARK = new THREE.Color(0, 0, 0), paint = new THREE.Vector4(); let shining = new Map(); // 'x,z' -> colour of light
  const spotKey = (x, z) => Math.round(x * 2) + ',' + Math.round(z * 2);
  const ray = new THREE.Ray(), hits = [], raycaster = new THREE.Raycaster();

  /** live: parts that move. They have pages of their own, for the places of a whole page are sent again when one of them changes. */
  function kindOf(mesh, live) {
    const { material: source, castShadow } = mesh, key = source.uuid + castShadow + live;
    if (!kinds.has(key)) {
      // Its own copy of the material: three rebuilds program keys when batched and plain meshes share one.
      const material = dress(source.clone(), source === matte ? 'matte' : source === water ? 'water' : source === glow ? 'glow' : 'plain', { lit: true });
      kinds.set(key, { material, source, castShadow, pages: [] });
    }
    return kinds.get(key);
  }
  function addPage(kind, room) {
    const b = new THREE.BatchedMesh(128, room, 0, kind.material);
    Object.assign(b, { castShadow: kind.castShadow, receiveShadow: true, frustumCulled: still, sortObjects: false, perObjectFrustumCulled: false }); // see cull()
    b.userData = { instances: 0, room, used: 0 }; // used: vertices of the models we know
    scene.add(b); kind.pages.push(b);
    return b;
  }
  /** Forgets the models nobody uses. */
  function forget() {
    for (const [key, m] of models) if (!m.users && !m.building) {
      for (const p of m.parts) { p.batch.deleteGeometry(p.geometry); p.batch.userData.used -= p.mesh.geometry.attributes.position.count; }
      m.root.traverse(o => o.geometry?.dispose()); models.delete(key);
    }
    for (const kind of kinds.values()) kind.pages = kind.pages.filter(b => b.userData.used || (scene.remove(b), b.dispose(), false));
  }
  /** Puts a mesh on a page with room for it. Pages never grow: sending one large buffer to the graphics chip again halts a phone. */
  function store(mesh, live) {
    const kind = kindOf(mesh, live), need = mesh.geometry.attributes.position.count, roomy = b => b.unusedVertexCount >= need;
    let batch = kind.pages.find(roomy);
    if (!batch) {
      forget();
      const free = b => b.userData.room - b.userData.used;
      batch = kind.pages.find(b => roomy(b) || free(b) >= Math.max(need, PAGE / 4)) ?? addPage(kind, Math.max(PAGE, need)); // tidying up for less is not worth it
      if (!roomy(batch)) batch.optimize(); // only right before something is added: that sends it
    }
    batch.userData.used += need;
    return { batch, geometry: batch.addGeometry(mesh.geometry) };
  }
  function modelFor(key, build) {
    if (models.has(key)) return models.get(key);
    const root = build(), model = { root, parts: [], users: 0, building: true, box: null, ball: new THREE.Sphere() };
    models.set(key, model);
    root.updateMatrixWorld(true);
    root.traverse(mesh => {
      if (!mesh.isMesh) return;
      let live = false; for (let o = mesh; o && o !== root; o = o.parent) live ||= Boolean(o.userData.live);
      model.parts.push({ mesh, live, ...store(mesh, live) });
    });
    root.userData.tick?.(0, 0); root.updateMatrixWorld(true);
    model.box = new THREE.Box3().setFromObject(root).expandByScalar(0.03); model.box.getBoundingSphere(model.ball);
    model.building = false;
    return model;
  }

  const pose = f => m4.compose(spot.set(f.x, f.y, f.z), upright, size.setScalar(Math.max(f.scale * f.left, 1e-3)));
  function place(f, liveOnly = false) {
    pose(f);
    f.model.parts.forEach((p, i) => { if (!liveOnly || p.live) p.batch.setMatrixAt(f.ids[i], local.multiplyMatrices(m4, p.mesh.matrixWorld)); });
  }
  const local = new THREE.Matrix4();

  let away = () => 0; // how far the town on a tile has made room for the map, see recede()
  const leftOf = f => { if (f.stays) return 1; const x = Math.round(f.x + HALF), y = Math.round(f.z + HALF); return builtOn(away(x, y), x, y); };
  /** key names the look: figures with the same key share the model that build() returns. stays: it belongs to the land, and is on the map too. */
  function add(key, build, x, z, stays = false) {
    const model = modelFor(key, build), f = { model, x, y: 0, z, stays, left: 1, scale: 1, ids: [], light: null, warm: 0, seen: true };
    model.users++;
    for (const p of model.parts) {
      const info = p.batch.userData;
      if (info.instances === p.batch.maxInstanceCount) p.batch.setInstanceCount(info.instances * 2);
      info.instances++;
      f.ids.push(p.batch.addInstance(p.geometry));
    }
    f.left = leftOf(f); figures.add(f); place(f); stale = true; if (still) for (const p of model.parts) p.batch.boundingSphere = null; // worked out anew when it is asked for
    shine(f, shining.get(spotKey(x, z)) ?? DARK);
    return f;
  }
  function remove(f) {
    if (!figures.delete(f)) return;
    f.model.users--;
    f.model.parts.forEach((p, i) => { p.batch.deleteInstance(f.ids[i]); p.batch.userData.instances--; });
  }
  function shine(f, colour) {
    if (f.light === colour) return;
    f.light = colour; tell(f);
  }
  /** What the shaders know of a figure: its light, and in the fourth number how warm it is. */
  function tell(f) { paint.set(f.light.r, f.light.g, f.light.b, f.warm); f.model.parts.forEach((p, i) => p.batch.setColorAt(f.ids[i], paint)); }
  /** Winter in a home: 1 heated, -1 cold, 0 nobody lives there. */
  function heat(f, warm) { if (f.warm !== warm) { f.warm = warm; tell(f); } }
  /** Where smoke leaves the heated homes, and where warm water steams: [x, y, z, steam] each. */
  const vents = () => [...figures].flatMap(f => (f.model.root.userData.vents ?? []).filter(v => v.steam || f.warm > 0).map(v => [f.x + v.x, f.y + v.y, f.z + v.z, v.steam ? 1 : 0]));
  /** Lights up the figures at some spots and no others: Map of spot(x, z) -> THREE.Color. Costs no extra drawing. */
  function highlight(spots = new Map()) {
    shining = spots;
    for (const f of figures) shine(f, spots.get(spotKey(f.x, f.z)) ?? DARK);
  }
  /** Moves or scales a figure: set(f, { x, y, z, scale }). */
  function set(f, change) { Object.assign(f, change); place(f); }

  /** Makes room for the map: every figure shrinks on its own tile. gone(x, y): how far that land is, as in builtOn(). They keep their form, for pressed flat their surfaces would flicker through each other. */
  function recede(gone) {
    away = gone; stale = true;
    for (const f of figures) { const left = leftOf(f); if (left !== f.left) { f.left = left; place(f); } }
  }

  let stale = true; // figures came since cull() looked
  const eye = new THREE.Vector3(Infinity), gaze = new THREE.Quaternion(), frustum = new THREE.Frustum(), ball = new THREE.Sphere();
  /** Leaves out what is out of view. three.js could do it, but for every picture and every shadow anew, and the graphics chip of a phone is kept busy by the lists that takes.
   *  So it is done with some room to spare, also for shadows that fall into view, and again only after the camera has used that up. */
  function cull(camera) {
    if (!stale && eye.distanceTo(camera.position) < 1 && gaze.angleTo(camera.quaternion) < 0.04) return;
    stale = false; eye.copy(camera.position); gaze.copy(camera.quaternion);
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const f of figures) {
      ball.copy(f.model.ball); ball.center.x += f.x; ball.center.y += f.y; ball.center.z += f.z; ball.radius += SPARE;
      const seen = f.left > 0 && frustum.intersectsSphere(ball);
      if (seen === f.seen) continue;
      f.seen = seen; f.model.parts.forEach((p, i) => p.batch.setVisibleAt(f.ids[i], seen));
    }
  }

  function update(t, dt) {
    if (!still) for (const m of models.values()) if (m.users && m.root.userData.tick) { m.root.userData.tick(t, dt); m.root.updateMatrixWorld(true); }
    if (!still) for (const f of figures) if (f.seen && f.model.root.userData.tick) place(f, true);
    for (const { material, source } of kinds.values()) material.emissiveIntensity = source.emissiveIntensity; // night lights
  }
  /** The nearest figure on a ray, or null. */
  function pick(worldRay) {
    let best = null, near = Infinity;
    for (const f of figures) {
      ray.copy(worldRay); ray.origin.sub(spot.set(f.x, f.y, f.z));
      if (!ray.intersectsBox(f.model.box)) continue;
      raycaster.ray.copy(ray); hits.length = 0;
      raycaster.intersectObject(f.model.root, true, hits);
      if (hits.length && hits[0].distance < near) { near = hits[0].distance; best = f; }
    }
    return best;
  }
  /** The view has another shape. */
  const recull = () => { stale = true; };
  return { add, remove, set, recede, update, cull, recull, pick, highlight, heat, vents, spot: spotKey };
}
