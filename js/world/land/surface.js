// What the land looks like: its surface as a net of triangles, and the paint of grass, sand, rock and trodden earth.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { YEAR_AT, rgb } from '../figures.js';
import { GEO, atOnce, heightAt, numberOf, soilOf, survey } from './shape.js';
import { HOME, LAST, SEA, clamp, smooth } from '../measures.js';
import { painted } from '../painted.js';
import { SEASON_SEA, WATER_LOOK } from '../sea/water.js';

/** The ground of an island with an outline of its own: a fine net over its shore, and a flat board on every tile. */
export function* shapeSteps(l) {
  const PER = 5, PAD = 3, nx = (l.w + 2 * PAD) * PER, nz = (l.h + 2 * PAD) * PER, x0 = l.x - HOME - 0.5 - PAD, z0 = l.y - HOME - 0.5 - PAD, pos = [], index = [], flat = [], at = new Int32Array((nx + 1) * (nz + 1)).fill(-1), wet = new Uint8Array(at.length);
  const vertex = (i, j) => {
    const k = j * (nx + 1) + i;
    if (at[k] >= 0 || wet[k]) return at[k];
    const x = x0 + i / PER, z = z0 + j / PER, found = survey(l, x, z), { off, inland } = found;
    if (inland < -0.9) { wet[k] = 1; return -1; } // the sea hides the rest
    if (off < 1e-6) flat.push(pos.length / 3);
    at[k] = pos.length / 3; pos.push(x, off < 1e-6 ? 0 : heightAt(l, x, z, found), z);
    return at[k];
  };
  const near = l.made && new Set(l.rim.flatMap(r => Array.from({ length: 49 }, (_, k) => `${r.x + HOME + k % 7 - 3},${r.z + HOME + Math.floor(k / 7) - 3}`)));
  for (let ty = l.y - PAD; ty < l.y + l.h + PAD; ty++, yield) for (let tx = l.x - PAD; tx < l.x + l.w + PAD; tx++) if (l.has(tx, ty) ? !l.made || l.own(tx, ty) : !near || near.has(tx + ',' + ty)) for (let n = 0; n < PER * PER; n++) {
    const i = (tx - l.x + PAD) * PER + n % PER, j = (ty - l.y + PAD) * PER + Math.floor(n / PER);
    if (l.has(tx, ty)) {
      if (i % PER || j % PER) continue;
      const [a, b, c, d] = [vertex(i, j), vertex(i + PER, j), vertex(i, j + PER), vertex(i + PER, j + PER)];
      index.push(a, c, b, b, c, d); continue;
    }
    const [a, b, c, d] = [vertex(i, j), vertex(i + 1, j), vertex(i, j + 1), vertex(i + 1, j + 1)];
    if (a >= 0 && b >= 0 && c >= 0 && d >= 0) index.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals();
  for (const i of flat) g.attributes.normal.setXYZ(i, 0, 1, 0);
  return g;
}
export function groundGeometry(l, many) {
  if (l.shape) return atOnce(shapeSteps(l));
  // Many islands share the triangles that a few would have.
  const bend = many && l.size < 9 ? 8 : 14, side = many ? clamp(l.size * 4, 12, 44) : 44;
  const rim = [], corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  corners.forEach(([sx, sz], k) => {
    const from = k * Math.PI / 2, [nx, nz] = corners[(k + 1) % 4];
    for (let i = 0; i <= bend; i++) { const a = from + i / bend * Math.PI / 2; rim.push([l.cx + sx * l.half, l.cz + sz * l.half, Math.cos(a), Math.sin(a)]); }
    for (let i = 1; i < side; i++) { const t = i / side, a = from + Math.PI / 2; rim.push([l.cx + (sx + (nx - sx) * t) * l.half, l.cz + (sz + (nz - sz) * t) * l.half, Math.cos(a), Math.sin(a)]); }
  });
  // Rings follow the shoreline (margin = how far out it lies on each ray), closest together where the land drops.
  const margin = rim.map(([x, z, dx, dz]) => { let a = 0, b = 6; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (survey(l, x + dx * m, z + dz * m).inland > 0) a = m; else b = m; } return a; });
  const steps = [...Array.from({ length: 16 }, (_, i) => [i / 16, -0.42]), ...Array.from({ length: 14 }, (_, i) => [1, -0.42 + i * 0.045]), [1, 0.35], [1, 0.8], [1, 1.6], [1, 3.5]];
  const rings = steps.length - 1, pos = [], index = [], n = rim.length;
  for (const [k, more] of steps) for (let i = 0; i < n; i++) {
    const [x, z, dx, dz] = rim[i], d = k < 1 ? (margin[i] + more) * k : margin[i] + more, px = x + dx * d, pz = z + dz * d;
    pos.push(px, heightAt(l, px, pz), pz);
  }
  for (let j = 0; j < rings; j++) for (let i = 0; i < n; i++) {
    const a = j * n + i, b = j * n + (i + 1) % n;
    index.push(a, b, a + n, b, b + n, a + n);
  }
  const ring = new THREE.BufferGeometry();
  ring.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ring.setIndex(index); ring.computeVertexNormals();
  for (let i = 0; i < n; i++) ring.attributes.normal.setXYZ(i, 0, 1, 0); // meets the flat board without a crease
  const board = new THREE.PlaneGeometry(l.size, l.size).rotateX(-Math.PI / 2).translate(l.cx, 0, l.cz); board.deleteAttribute('uv');
  return mergeGeometries([ring, board]);
}

const groundMaterial = uniforms => painted({ roughness: 0.95 }, uniforms, {
  head: YEAR_AT + WATER_LOOK + 'uniform sampler2D uTiles; uniform float uTime, uNight, uGrid, uTown; uniform vec2 uCentre, uHalf; uniform sampler2D uMeadow;',
  color: /* glsl */`
    vec2 p = vWorld.xz, local = p - uCentre, tile = local + uHalf; vec3 year = yearAt( p );
    float broad = fbm( p * 0.55 ), fine = noise( p * 9.0 ), blades = noise( vec2( p.x * 26.0, p.y * 11.0 ) );
    // Meadow: broad patches, sunny and mossy, with a hint of blades.
    vec3 grass = mix( ${rgb('#5f9e3f')}, ${rgb('#9cc552')}, smoothstep( 0.25, 0.75, broad ) );
    grass = mix( grass, ${rgb('#c6cf62')}, 0.4 * smoothstep( 0.6, 0.85, noise( p * 0.9 + 11.0 ) ) );
    vec4 lean = texture2D( uMeadow, tile / ( uHalf * 2.0 ) ); grass = grass * ( 1.0 - lean.a ) + lean.rgb * ( 0.8 + 0.4 * broad );
    // The year goes over it: fresh with fallen petals, then straw and leaves; snow comes last, over everything.
    grass = mix( grass, grass * vec3( 0.92, 1.16, 0.72 ), year.x );
    grass = mix( grass, mix( ${rgb('#a88a3a')}, ${rgb('#d8b552')}, broad ), year.y * 0.72 );
    grass = mix( grass, mix( ${rgb('#b69a4a')}, ${rgb('#dcc572')}, broad ) * ( 0.9 + 0.12 * fine ), uDry * 0.75 );
    grass *= 1.0 - 0.3 * uDry * ( 1.0 - smoothstep( 0.0, 0.05, abs( noise( p * 5.0 + 90.0 ) - 0.5 ) ) ); // dry earth cracks
    grass *= 0.86 + 0.16 * fine + 0.12 * blades;
    if ( year.x + year.y > 0.0 ) { float litter = noise( p * 9.0 + 70.0 ), groves = smoothstep( 0.4, 0.65, noise( p * 0.8 + 30.0 ) );
    grass = mix( grass, mix( ${rgb('#ffc3d3')}, ${rgb('#fff6ee')}, step( 0.5, noise( p * 5.0 ) ) ), year.x * smoothstep( 0.80, 0.88, noise( p * 21.0 + 15.0 ) ) * groves * 0.7 );
    grass = mix( grass, mix( ${rgb('#c8501f')}, ${rgb('#eda12c')}, fine ), year.y * smoothstep( 0.62, 0.72, litter ) * groves * 0.8 ); }
    vec3 snow = mix( ${rgb('#d3e0f0')}, ${rgb('#f1f6fc')}, 0.25 + 0.6 * broad + 0.15 * fine );
    // Shore: grass gives way to sand, then wet sand; steep ground is rock in layers.
    float low = vWorld.y + ( broad - 0.5 ) * 0.22, steep = 1.0 - smoothstep( 0.55, 0.8, normalize( vUp ).y );
    vec3 sand = mix( ${rgb('#ecd09a')}, ${rgb('#f7e4b8')}, fine * 0.6 + broad * 0.4 );
    sand = mix( sand, ${rgb('#b98f5e')}, 1.0 - smoothstep( ${(SEA + 0.02).toFixed(2)}, ${(SEA + 0.13).toFixed(2)}, vWorld.y + ( fine - 0.5 ) * 0.04 ) );
    float block = noise( p * 2.6 + floor( vWorld.y * 7.0 + broad * 2.0 ) * 5.3 ), crack = smoothstep( 0.0, 0.07, abs( noise( p * 3.4 + 20.0 ) - 0.5 ) );
    vec3 rock = mix( ${rgb('#a98663')}, ${rgb('#ecd0a4')}, smoothstep( 0.25, 0.75, block ) ) * ( 0.6 + 0.4 * crack );
    vec3 wild = mix( sand, grass, smoothstep( -0.17, -0.09, low ) );
    wild = mix( wild, rock, steep * ( 1.0 - smoothstep( 0.0, 0.25, low ) ) );
    wild = mix( wild, snow, year.z * smoothstep( -0.34, -0.16, low ) * mix( 0.25, 1.0, smoothstep( 0.35, 0.6, normalize( vUp ).y ) ) );
    vec2 inside = step( abs( local ), uHalf );
    float mine = inside.x * inside.y * texture2D( uTiles, ( floor( tile ) + 0.5 ) / ( uHalf * 2.0 ) ).b;
    // Kingdom: each tile raked in its own tone, soft lines between, a grassy lip around the whole.
    float field = texture2D( uTiles, tile / ( uHalf * 2.0 ) ).r * inside.x * inside.y;
    float edge = field + ( fbm( p * 2.6 ) - 0.5 ) * 0.42 * ( 1.0 - abs( field * 2.0 - 1.0 ) );
    vec2 cell = floor( tile ), at = fract( tile ), side = min( at, 1.0 - at );
    float own = hash( cell + 3.0 ), checker = mod( cell.x + cell.y, 2.0 );
    vec3 earth = mix( ${rgb('#dcb27a')}, ${rgb('#ecc995')}, own * 0.45 + checker * mix( 0.08, 0.3, uGrid ) );
    earth *= 0.93 + 0.1 * broad + 0.05 * fine;
    float pebble = smoothstep( 0.86, 0.93, noise( p * 13.0 + 40.0 ) );
    earth = mix( earth, ${rgb('#c4a07a')}, pebble * 0.5 );
    // Grass comes back where nothing stands, and in front of a door, which is on the south side, the earth is worn.
    vec2 board = uHalf * 2.0; float used = texture2D( uTiles, tile / board ).a, before = texture2D( uTiles, ( tile - vec2( 0.0, 0.42 ) ) / board ).a;
    float tuft = smoothstep( 0.53, 0.63, noise( p * 2.3 + 60.0 ) * 0.62 + broad * 0.2 + blades * 0.18 ) * ( 1.0 - smoothstep( 0.06, 0.3, used ) );
    earth = mix( earth, mix( earth, grass, 0.8 ), tuft );
    earth *= 1.0 - 0.17 * smoothstep( 0.55, 0.95, max( before, used * 0.9 ) ) * smoothstep( 0.25, 0.6, noise( p * 3.1 + 25.0 ) + 0.12 );
    // The town treads its snow away: it stays in patches, so that the buildings stand out.
    earth = mix( earth, snow * vec3( 0.93, 0.95, 0.99 ), year.z * ( 0.16 + 0.5 * smoothstep( 0.5, 0.72, broad ) + 0.06 * checker ) );
    float soft = max( fwidth( tile.x ), fwidth( tile.y ) ), line = 1.0 - smoothstep( 0.016, 0.034 + soft, min( side.x, side.y ) + ( fine - 0.5 ) * 0.012 );
    earth = mix( earth, ${rgb('#a87a48')}, line * mix( 0.17, 0.55, uGrid ) ); // clear lines only while the player builds
    float faint = line * mine; // no lines where an island has no tile
    wild *= 1.0 - ( 0.09 + 0.25 * uGrid ) * faint; // clear lines while the player builds: every tile is free
    wild *= 1.0 - 0.3 * smoothstep( 0.24, 0.47, edge );
    earth *= 1.0 - 0.22 * ( 1.0 - smoothstep( 0.5, 0.66, edge ) );
    vec3 ground = mix( wild, earth, smoothstep( 0.47, 0.51, edge ) ) * cloudShade( p, uTime );
    float puddle = smoothstep( 0.56, 0.64, fbm( p * 1.1 + 40.0 ) ) * uWet; // rain: darker ground, bluish pools
    ground *= 1.0 - 0.26 * uWet; ground = mix( ground, ground * vec3( 0.7, 0.8, 0.95 ), puddle );
    // A wild shore where land comes tomorrow: the water lies over it already. A tile that is there keeps its look.
    vec4 sunk = sunken( p, uTime ) * ( 1.0 - mine );
    diffuseColor.rgb = mix( ground, sunk.rgb * cloudShade( p, uTime ), sunk.a );`,
  normal: /* glsl */`if ( sunk.a > 0.0 ) { vec2 tilt = slope( vWorld.xz, uTime ); normal = normalize( mix( normal, normalize( ( viewMatrix * vec4( -tilt.x, 1.0, -tilt.y, 0.0 ) ).xyz ), sunk.a ) ); roughnessFactor = mix( roughnessFactor, 0.2, sunk.a ); }`,
  // Lamplight from the windows pools on the ground around every building at night.
  shine: `float pool = texture2D( uTiles, tile / ( uHalf * 2.0 ) ).g * inside.x * inside.y; totalEmissiveRadiance += diffuseColor.rgb * ${rgb('#ff9638')} * pool * uTown * uNight * uNight * 0.6;`,
});

/** What the ground shader knows about the tiles around a land: r trodden, g lit by windows, b whether there is a tile at all, a what stands there: nothing, a plant or a road (half), a building. */
export function tileMap(l) {
  const data = new Uint8Array(l.w * l.h * 4), tiles = new THREE.DataTexture(data, l.w, l.h, THREE.RGBAFormat);
  for (let i = 0; i < l.w * l.h; i++) data[i * 4 + 2] = !l.shape || (l.own ?? l.has)(l.x + i % l.w, l.y + Math.floor(i / l.w)) ? 255 : 0;
  tiles.magFilter = tiles.minFilter = THREE.LinearFilter; tiles.needsUpdate = true;
  return { data, tiles };
}
/** The tiles of a land, as tileMap() counts them, where something stands before anybody comes. */
export const standsOn = l => new Set((l.stands ?? []).flatMap(([x, y]) => (l.kind === 'volcano' ? [[0, 0], [1, 0], [0, 1], [1, 1]] : [[0, 0]]).map(([i, j]) => (y + j) * l.w + x + i)));
/** The colour the grass leans to, times how much of it, and how much (a). It is one for a land; created ground has that of its island as far as the border, and from there it fades. */
function meadowMap(l) {
  const PER = 4, WIDE = 1.6, kinds = l.made ? new Map(GEO.map(g => [g.land, g.meadow])) : null, w = l.made ? l.w * PER : 1, h = l.made ? l.h * PER : 1, data = new Uint16Array(w * h * 4);
  const lean = ([hex, much]) => [...new THREE.Color(hex).toArray().map(v => v * much), much], own = lean(l.meadow), older = new Map(), soils = new Map();
  const soil = (x, y) => { const k = numberOf(x, y); let l = soils.get(k); if (l === undefined) soils.set(k, l = soilOf(x, y)); return l; };
  /** The tiles around one that are like an island: [x, y, land]. */
  const olderBy = (x, y) => { const k = numberOf(x, y); let list = older.get(k); if (!list) { older.set(k, list = []); for (let b = y - 2; b <= y + 2; b++) for (let a = x - 2; a <= x + 2; a++) { const o = soil(a, b); if (o) list.push([a, b, o]); } } return list; };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    let mix = own;
    if (l.made) {
      const x = l.x - 0.5 + (i + 0.5) / PER, y = l.y - 0.5 + (j + 0.5) / PER, cx = Math.round(x), cy = Math.round(y); let near = WIDE, land = null;
      for (const [a, b, o] of olderBy(cx, cy)) { const far = Math.hypot(Math.max(Math.abs(x - a) - 0.5, 0), Math.max(Math.abs(y - b) - 0.5, 0)); if (far < near) { near = far; land = o; } }
      if (land) { const t = 1 - smooth(0, WIDE, near), other = lean(kinds.get(land)); mix = own.map((v, k) => v + (other[k] - v) * t); }
    }
    mix.forEach((v, k) => { data[(j * w + i) * 4 + k] = THREE.DataUtils.toHalfFloat(v); });
  }
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
/** geometry: where it is there already. */
export const groundOf = (l, many, tiles, uniforms, geometry = groundGeometry(l, many)) => {
  const meadow = meadowMap(l), m = new THREE.Mesh(geometry, groundMaterial({ uSea: SEASON_SEA, uTiles: { value: tiles }, uHalf: { value: new THREE.Vector2(l.hx, l.hz) }, uCentre: { value: new THREE.Vector2(l.cx, l.cz) }, uMeadow: { value: meadow }, ...uniforms }));
  m.receiveShadow = true; m.renderOrder = LAST.ground; m.userData.meadow = meadow;
  return m;
};
