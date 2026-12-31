// Everything around the kingdom: island, sea, sky, light, the cycle of the day and the final picture.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HANDHELD, PALETTE as C, rngFrom, matte, glow, box, cyl, cone, prism, group, bake, setNight } from './kit.js';
import { createRise, createSunken, SUNK, SUNK_AT } from './land-works.js';
import { LANDS, SIZE, shoreSides, landAt as landNow, spanOf } from '../rules/kingdom.js';
import { scenery } from './models/nature.js';
import { ship, rowboat } from './models/isles.js';
import { createPicture } from './picture.js';
import { models as buildings } from './models/buildings.js';
import { models as opensea } from './models/opensea.js';
import { models as springs } from './models/springs.js';
import { models as forest } from './models/forest.js';
import { STANDS, TILES, isMade as madeNow } from '../rules/land/lands.js';
import { wildOn, LOOK, MIST, NOISE, NOWHERE, noSteam, misty, PLACES, YEAR_AT, placesTexture, rgb, dress } from './figures.js';
import { createSky } from './sky.js';
import { createSeaLife } from './sea-life.js';

const HOME = (SIZE - 1) / 2, SEA = -0.55, TAU = Math.PI * 2;
const SHADOW_SPAN = 27, SHADOW_NEAR = 5, SHADOW_FAR = 75, SUN_FAR = 40, AROUND = 2, WIDE = 4; // AROUND, WIDE: how much more land the shadow map takes in while one town is seen from high up, and on the map
const LAST = { ground: 1, sea: 2, sky: 3 }; // renderOrder: these are dear to paint and lie behind everything else, so they come after it and only where they show
const NIGHT_SECONDS = 2.6, NIGHT_SECONDS_REDUCED = 0.5;
const DAWN = 0.85, DUSK = 0.2, NOON = 0.45, MISTY = [14, 38]; // where the night ends and where a day comes to rest, see KEYS; which part of a day is morning; between which seconds the mist goes

/** Figures without windows or lanterns: they light no ground at night. */
const UNLIT = new Set(['HotSpring', 'AncientTree',
  'Tree', 'Conifer', 'Wheat', 'Road', 'Pond', 'Apiary', 'Vineyard', 'Canal', 'Sprinkler', 'Wall', 'GreatOak', 'Statue', 'Maypole', 'Fountain', 'RoseBed', 'Sundial', 'Dovecote', 'OldWall']);
/** Figures in front of which nobody wears down the ground. */
const GREEN = new Set(['HotSpring', 'AncientTree', 'Tree', 'Conifer', 'Cherry', 'Walnut', 'Wheat', 'Road', 'Pond', 'Canal', 'Sprinkler', 'Wall', 'OldWall', 'Vineyard', 'Pasture', 'Clover', 'Wildflowers', 'Heather', 'RoseBed', 'GreatOak']);
/** Figures with a jetty of their own. */
const JETTY = new Set(['Harbour', 'Fishery', 'Landing', 'Pearlery']);

// Every land with its centre in the world. margin: how wide the shore is. hills: how high the wild parts rise.
// meadow: colour the grass leans to, and how much. wild: how often each kind of plant grows, compared with home. tries: how many plants to try outside the tiles of a land of this size.
const NATURE = {
  home: { margin: 1, hills: 1, phase: 0, meadow: ['#5f9e3f', 0], wild: {}, tries: 2600, of: 15 },
  rich: { margin: 0.7, hills: 1.2, phase: 1.9, meadow: ['#4f9a4a', 0.35], wild: { flowers: 2, wildTree: 1.6, wildPine: 0.4 }, tries: 1200, of: 7 },
  rock: { margin: 0.7, hills: 2.4, phase: 4.1, meadow: ['#a39a86', 0.72], wild: { rock: 6, grass: 0.5, flowers: 0.2, wildTree: 0.1, wildPine: 1.2 }, tries: 1100, of: 6 },
  coral: { margin: 0.7, hills: 0.45, phase: 2.7, meadow: ['#ead9a4', 0.66], wild: { rock: 0.6, grass: 0.6, flowers: 1.3, wildTree: 0.4, wildPine: 0 }, tries: 900, of: 5 },
  plain: { margin: 0.7, hills: 0.9, phase: 5.3, meadow: ['#8fbf4e', 0.25], wild: { flowers: 1.8, wildTree: 0.8, wildPine: 0.6 }, tries: 1000, of: 7 },
  springs: { margin: 0.7, hills: 0.8, phase: 6.1, meadow: ['#8ccf7a', 0.35], wild: { flowers: 2.6, grass: 1.2, rock: 1.2, wildTree: 0.7, wildPine: 0 }, tries: 1000, of: 7 },
  forest: { margin: 0.7, hills: 1.3, phase: 1.6, meadow: ['#3f7d42', 0.55], wild: { flowers: 0.8, grass: 1.5, wildTree: 2.6, wildPine: 1.6 }, tries: 1300, of: 7 },
  volcano: { margin: 0.7, hills: 2, phase: 2.2, meadow: ['#6f6660', 0.7], wild: { rock: 5, grass: 0.7, flowers: 0.5, wildTree: 0.25, wildPine: 1 }, tries: 1100, of: 7 },
  ruins: { margin: 0.7, hills: 0.8, phase: 3.8, meadow: ['#a9a663', 0.5], wild: { rock: 1.6, grass: 1.3, flowers: 1.5, wildTree: 0.9, wildPine: 0.2 }, tries: 1000, of: 7 },
  snowy: { margin: 0.7, hills: 1.7, phase: 1.2, meadow: ['#dfe8ee', 0.8], wild: { rock: 2.6, grass: 0.12, flowers: 0, bush: 0.25, wildTree: 5, wildPine: 1.4 }, pines: true, tries: 2000, of: 7 },
  storm: { margin: 0.7, hills: 2.1, phase: 4.7, meadow: ['#66786a', 0.55], wild: { rock: 3.2, grass: 1.1, flowers: 0.4, wildTree: 0.45, wildPine: 2 }, tries: 1100, of: 7 },
  rosmere: { margin: 0.7, hills: 0.9, phase: 0.7, meadow: ['#7fae4a', 0.3], wild: { flowers: 2 }, tries: 1300, of: 9 },
  ironholt: { margin: 0.7, hills: 1.8, phase: 3.3, meadow: ['#8d8468', 0.55], wild: { rock: 3, flowers: 0.3 }, tries: 1300, of: 9 },
  old: { margin: 0.7, hills: 1.1, phase: 0.4, meadow: ['#93a05c', 0.4], wild: { grass: 0.35, flowers: 0.5, rock: 2, wildTree: 0.6 }, tries: 800, of: 15 },
};
/** What stands on an island before anybody comes, see STANDS. */
const NATIVE = { Crater: opensea.Crater, OldWall: opensea.OldWall, HotSpring: springs.HotSpring, AncientTree: forest.AncientTree };
const natureOf = l => l.kind ?? l.rival ?? (l.old ? 'old' : 'home');
const geoOf = lands => lands.map((l, i) => {
  if (l.shape) return openGeo(l);
  const n = NATURE[natureOf(l)], margin = l.size < 5 ? 0.55 : n.margin, alike = lands.slice(0, i).filter(o => natureOf(o) === natureOf(l)).length; // a tiny island has a narrow shore, and no two of a kind look the same
  return { ...l, ...n, land: l, margin, phase: n.phase + alike * 1.3, tries: Math.round(n.tries * ((l.size + 9 * margin) / (n.of + 9 * n.margin)) ** 2), half: l.size / 2, hx: l.size / 2, hz: l.size / 2, cx: l.x + (l.size - 1) / 2 - HOME, cz: l.y + (l.size - 1) / 2 - HOME };
});
/** An island of the open sea: its shore follows its tiles. rim: every tile at the edge, with how wide the shore is there: narrow where other land is close by, so that bays stay open. */
function openGeo(l) {
  const n = NATURE[l.kind], on = new Set(l.tiles.map(([x, y]) => x + ',' + y)), has = (x, y) => on.has(x + ',' + y), around = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  const across = (x, y) => around.some(([dx, dy]) => { if (has(x + dx, y + dy)) return false; for (let k = 2; k < 7; k++) if (has(x + dx * k, y + dy * k)) return true; return false; });
  const edge = l.tiles.filter(([x, y]) => around.some(([dx, dy]) => !has(x + dx, y + dy))), narrow = edge.filter(([x, y]) => across(x, y));
  const rim = edge.map(([x, y]) => { const far = Math.min(4, ...narrow.map(([i, j]) => Math.hypot(i - x, j - y))); return { x: x - HOME, z: y - HOME, wide: 0.95 + 0.75 * far / 4 }; });
  const margin = 0.45; // no shore is wider than four times that
  return { ...l, ...n, land: l, rim, has, margin, phase: l.x * 0.7 + l.y * 1.3, tries: Math.round(n.tries * (l.w + 4) * (l.h + 4) / (n.of + 9 * n.margin) ** 2), hx: l.w / 2, hz: l.h / 2, cx: l.x + (l.w - 1) / 2 - HOME, cz: l.y + (l.h - 1) / 2 - HOME };
}
/**
 * All ground that was created, as one more piece of land without a name: it has a shore of its own towards the open sea, and lies flat against the lands it touches. null while there is none.
 * blocks: its rim in small squares, so that nobody has to ask all of it.
 */
// The land as it is, or as it will be tomorrow while that is worked out ahead, see readyLand(). ahead: the ordered tiles, number of the tile -> [x, y, name of the land].
let ahead = null;
const numberOf = (x, y) => (x + 128) * 256 + y + 128;
const landAt = (x, y) => { const o = ahead && ahead.get(numberOf(x, y)); return o ? LANDS.find(l => l.name === o[2]) : landNow(x, y); };
const isMade = (x, y) => ahead !== null && ahead.has(numberOf(x, y)) || madeNow(x, y);
const madeOf = l => { const now = TILES.get(l).slice(l.tiles.length); return ahead ? [...now, ...[...ahead.values()].filter(o => o[2] === l.name).map(([x, y]) => [x, y])] : now; };
const madeNames = () => LANDS.map(l => madeOf(l).join(' ')).join('|');
/** Does all steps of something that can also be done bit by bit. */
const atOnce = steps => { for (;;) { const { done, value } = steps.next(); if (done) return value; } };
let MADE = null; const SHORE = 1.7; // SHORE: no shore of its own is wider
function madeGeo() {
  const tiles = LANDS.flatMap(madeOf); if (!tiles.length) return null;
  const xs = tiles.map(t => t[0]), ys = tiles.map(t => t[1]), x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) - x + 1, h = Math.max(...ys) - y + 1, around = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  const has = (i, j) => Boolean(landAt(i, j)), blocks = new Map(), rim = [];
  for (const [i, j] of tiles) {
    if (!around.some(([dx, dy]) => !has(i + dx, j + dy))) continue;
    const narrow = around.some(([dx, dy]) => { if (has(i + dx, j + dy)) return false; for (let k = 2; k < 6; k++) if (has(i + dx * k, j + dy * k)) return true; return false; }), r = { x: i - HOME, z: j - HOME, wide: narrow ? 0.95 : 1.4 };
    rim.push(r); const key = (i >> 3) + ',' + (j >> 3), b = blocks.get(key) ?? blocks.set(key, { x0: r.x, x1: r.x, z0: r.z, z1: r.z, rim: [] }).get(key);
    b.x0 = Math.min(b.x0, r.x); b.x1 = Math.max(b.x1, r.x); b.z0 = Math.min(b.z0, r.z); b.z1 = Math.max(b.z1, r.z); b.rim.push(r);
  }
  const n = NATURE.home;
  return { ...n, name: 'created ground', kind: 'plain', shape: true, made: true, x, y, w, h, has, own: isMade, tiles, rim, blocks: [...blocks.values()], hills: 0.35, margin: 0.45, phase: 0.9, tries: rim.length * 5, hx: w / 2, hz: h / 2, cx: x + (w - 1) / 2 - HOME, cz: y + (h - 1) / 2 - HOME };
}
const GEO = []; // as LANDS, from createWorld() on: islands of the open sea come and go with syncLands()

const clamp = THREE.MathUtils.clamp, smooth = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b);

// ---------- soft shadows ----------
// Replaces three's PCF filter: finds how far away the blocker is, then blurs by that much, so shadows are crisp
// at the foot of a wall and soft at the tip of a roof. shadowRadius carries the slope of the light (see aimLight).
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace('#if defined( SHADOWMAP_TYPE_PCF )', `
  #if defined( SHADOWMAP_TYPE_PCF )
    const float RANGE = ${(SHADOW_FAR - SHADOW_NEAR).toFixed(1)}, SPAN = ${SHADOW_SPAN.toFixed(1)}, LOOKS = ${HANDHELD ? '5.0' : '8.0'}, TAPS = ${HANDHELD ? '6.0' : '12.0'};
    float spin = 6.2832 * fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
    float blockers = 0.0, gap = 0.0;
    for ( int i = 0; i < int( LOOKS ); i ++ ) {
      float r = 0.11 * sqrt( ( float( i ) + 0.5 ) / LOOKS ), a = float( i ) * 2.39996 + spin;
      float d = unpackRGBAToDepth( texture2D( shadowMap, shadowCoord.xy + r * vec2( cos( a ), sin( a ) ) / SPAN ) );
      float g = shadowCoord.z - d - r * shadowRadius / RANGE;
      if ( g > 0.0 ) { blockers += 1.0; gap += g; }
    }
    float wide = blockers > 0.0 ? clamp( gap / blockers * RANGE * 0.07, 0.014, 0.11 ) : 0.014, lit = 0.0;
    // Nothing in the way anywhere near: fully lit, which is most of the picture.
    if ( blockers == 0.0 ) lit = TAPS;
    else for ( int i = 0; i < int( TAPS ); i ++ ) {
      float r = wide * sqrt( ( float( i ) + 0.5 ) / TAPS ), a = float( i ) * 2.39996 + spin;
      lit += texture2DCompare( shadowMap, shadowCoord.xy + r * vec2( cos( a ), sin( a ) ) / SPAN, shadowCoord.z - r * shadowRadius / RANGE );
    }
    // The shadow map follows the player: let its border fade out instead of cutting shadows off.
    vec2 rim = abs( shadowCoord.xy * 2.0 - 1.0 );
    shadow = mix( lit / TAPS, 1.0, smoothstep( 0.93, 1.0, max( rim.x, rim.y ) ) );
  #elif defined( SHADOWMAP_TYPE_PCF_STOCK )`);

// ---------- shape of the island ----------
const lobes = a => 0.5 + 0.22 * Math.sin(a * 3 + 0.6) + 0.17 * Math.sin(a * 5 + 2.1) + 0.11 * Math.sin(a * 8 + 4);
const bumps = (x, z) => 0.5 + 0.28 * Math.sin(x * 0.9 + 1.7) * Math.cos(z * 0.8 + 0.4) + 0.22 * Math.sin(x * 1.7 - z * 1.3 + 2);
const ragged = (l, x, z) => 0.8 + 0.2 * Math.sin(x * 0.8 + l.phase) * Math.cos(z * 0.7 + l.phase * 2);
/** How far inside the shoreline a spot is, for an island with an outline of its own. */
function inlandOf(l, x, z) {
  const k = ragged(l, x, z); let best = -Infinity;
  if (l.has(Math.round(x + HOME), Math.round(z + HOME))) return k;
  const look = rim => { for (const r of rim) { const dx = Math.max(Math.abs(x - r.x) - 0.5, 0), dz = Math.max(Math.abs(z - r.z) - 0.5, 0), v = r.wide * k - Math.sqrt(dx * dx + dz * dz); if (v > best) best = v; } };
  if (!l.blocks) look(l.rim); else for (const b of l.blocks) { const dx = Math.max(b.x0 - 0.5 - x, x - b.x1 - 0.5, 0), dz = Math.max(b.z0 - 0.5 - z, z - b.z1 - 0.5, 0); if (SHORE - Math.sqrt(dx * dx + dz * dz) > best) look(b.rim); }
  return best;
}
/** What survey() tells, for such an island. The side it faces is that of all tiles close by, so that there is no crease in a bay. */
function surveyShape(l, x, z) {
  const inland = inlandOf(l, x, z), turn = Math.sin(x * 0.45 + l.phase) * Math.cos(z * 0.4 - l.phase); let off = Infinity, south = 0, sum = 0;
  if (l.has(Math.round(x + HOME), Math.round(z + HOME))) return { off: 0, south, turn, inland, full: inland };
  for (const b of l.blocks ?? [l]) if (!l.blocks || x > b.x0 - 5 && x < b.x1 + 5 && z > b.z0 - 5 && z < b.z1 + 5) for (const r of b.rim) {
    const dx = Math.max(Math.abs(x - r.x) - 0.5, 0), dz = Math.max(Math.abs(z - r.z) - 0.5, 0), d = Math.hypot(dx, dz), w = Math.exp(-3 * d);
    off = Math.min(off, d); south += d && w * dz / d * Math.sign(z - r.z); sum += w;
  }
  return { off, south: south / (sum || 1), turn, inland, full: inland + off };
}
/** Distance to the board of a land (0 on it) and to its shoreline (positive inland). south: how much the shore faces the player; turn: what varies along it; full: how wide it is, where that is little. */
function survey(l, wx, wz) {
  const found = wildSurvey(l, wx, wz), { off, inland } = found;
  // Where created ground comes close, a wild shore draws back: the water that ships need between the two has to be seen.
  if (MADE && !l.made && off > 0 && inland > -0.5) found.inland = Math.min(inland, Math.max(madeFar(wx, wz) - off - 1, 0.95 - off));
  return found;
}
/** How far the closest created ground is, up to 5: no shore reaches further than that. */
function madeFar(x, z) {
  const a = x + HOME, b = z + HOME, i = Math.round(a), j = Math.round(b); let best = 5;
  for (let r = 0; r < 6 && r - 1 < best; r++) for (let y = j - r; y <= j + r; y++) for (let k = i - r; k <= i + r; k += Math.abs(y - j) === r ? 1 : 2 * r) if (isMade(k, y)) best = Math.min(best, Math.hypot(Math.max(Math.abs(a - k) - 0.5, 0), Math.max(Math.abs(b - y) - 0.5, 0)));
  return best;
}
function wildSurvey(l, wx, wz) {
  if (l.shape) return surveyShape(l, wx, wz);
  const x = wx - l.cx, z = wz - l.cz;
  const off = Math.hypot(Math.max(Math.abs(x) - l.half, 0), Math.max(Math.abs(z) - l.half, 0)), a = Math.atan2(z, x);
  const corner = Math.abs(Math.sin(a * 2)) ** 3; // tighter at the corners, so the outline turns round
  return { off, south: Math.sin(a), turn: Math.sin(a * 2 + 1.3), full: 9, inland: (1.55 + 2.45 * clamp(lobes(a + l.phase), 0, 1) * (1 - corner * 0.75)) * l.margin - off };
}
/** How far a spot is from created ground, up to 1; inside it how deep, as a negative number. */
function besideMade(x, z) {
  const i = Math.round(x + HOME), j = Math.round(z + HOME), a = x + HOME - i, b = z + HOME - j, free = (dx, dy) => !isMade(i + dx, j + dy) && !landAt(i + dx, j + dy);
  if (isMade(i, j)) return -Math.min(free(1, 0) ? 0.5 - a : 0.5, free(-1, 0) ? 0.5 + a : 0.5, free(0, 1) ? 0.5 - b : 0.5, free(0, -1) ? 0.5 + b : 0.5);
  let best = 1;
  for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) if (isMade(i + dx, j + dy)) best = Math.min(best, Math.hypot(Math.max(Math.abs(a - dx) - 0.5, 0), Math.max(Math.abs(b - dy) - 0.5, 0)));
  return best;
}
/** The height of a land by itself. Its wild shore sinks where ground was created on it, and comes down to that ground around it. */
function heightAt(l, x, z, found = survey(l, x, z)) {
  const h = wildHeight(l, x, z, found);
  if (!MADE || l.made || found.off === 0) return h;
  const far = besideMade(x, z);
  return far < 0 ? Math.min(h, -0.15 * smooth(0, 0.3, -far)) : h > 0 ? h * smooth(0, 0.8, far) : h;
}
/** The same for all land together: the ground one stands on, and how far inland it is. l: the land it is on. */
const groundHeight = (l, x, z) => MADE ? Math.max(heightAt(l, x, z), heightAt(MADE, x, z)) : heightAt(l, x, z);
const inlandAt = (l, x, z) => MADE ? Math.max(survey(l, x, z).inland, inlandOf(MADE, x, z)) : survey(l, x, z).inland;
function wildHeight(l, x, z, found) {
  const { off, south, turn, inland, full } = found;
  if (off === 0) return 0;
  const cliff = smooth(0.1, 0.6, turn * 0.45 - south * 0.6);
  const under = Math.min(0, inland + 0.4) * 0.6 - 0.07;
  const beach = SEA + under + (0.07 - SEA) * smooth(-0.4, Math.min(1.35, full), inland), wall = SEA + under + (0.07 - SEA) * smooth(-0.12, 0.3, inland);
  const front = smooth(-0.2, 0.75, south), tall = THREE.MathUtils.lerp(1.15, 0.28, front) * l.hills;
  return THREE.MathUtils.lerp(beach, wall, cliff) + tall * bumps(x, z) * smooth(0.1, 1.5, off) * smooth(THREE.MathUtils.lerp(0.7, 0.05, cliff), 2.1, inland);
}

/** The ground of an island with an outline of its own: a fine net over its shore, and a flat board on every tile. */
function* shapeSteps(l) {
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
function groundGeometry(l, many) {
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

/**
 * How far inland every spot of the sea chart is (negative = out at sea): for foam and shallows, and for ships to keep off the land.
 * was: a chart that shows all of this land but the `fresh`, so that only what these change is drawn again, and what is near(x, z) ground that came or went.
 */
const drawChart = (...how) => atOnce(chartSteps(...how));
function* chartSteps(geo, per = 4, was = null, fresh = geo, near = () => false) {
  const open = geo.filter(l => l.shape), x = Math.min(-56, ...open.map(l => Math.floor(l.cx - l.hx) - 8)), z = Math.min(-42, Math.floor(Math.min(...geo.map(l => l.cz - l.hz)) - 5)), w = Math.max(56, ...open.map(l => Math.ceil(l.cx + l.hx) + 8)) - x;
  const d = Math.max(22, Math.ceil(Math.max(...geo.map(l => l.cz + l.hz)) + 5)) - z, n = w * per, m = d * per, field = new Float32Array(n * m);
  for (let j = 0; j < m; j++, j % 4 || (yield)) for (let i = 0; i < n; i++) {
    const px = x + (i + 0.5) / per, pz = z + (j + 0.5) / per, known = was && px > was.x && pz > was.z && px < was.x + was.w && pz < was.z + was.d && !near(px, pz);
    let best = known ? was.field[Math.floor((pz - was.z) * per) * was.w * per + Math.floor((px - was.x) * per)] : -99;
    for (const l of known ? fresh : geo) {
      // No shore is wider than four units, so most lands are out of the question before any trigonometry.
      const dx = Math.max(Math.abs(px - l.cx) - l.hx, 0), dz = Math.max(Math.abs(pz - l.cz) - l.hz, 0);
      if (4 * l.margin - Math.sqrt(dx * dx + dz * dz) > best) best = Math.max(best, l.shape && (!MADE || l.made) ? inlandOf(l, px, pz) : survey(l, px, pz).inland);
    }
    field[j * n + i] = best;
  }
  const t = new THREE.DataTexture(Uint16Array.from(field, v => THREE.DataUtils.toHalfFloat(v)), n, m, THREE.RedFormat, THREE.HalfFloatType);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  const inland = (px, pz) => {
    const u = clamp((px - x) * per - 0.5, 0, n - 1.001), v = clamp((pz - z) * per - 0.5, 0, m - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * n + i;
    return (field[k] * (1 - a) + field[k + 1] * a) * (1 - b) + (field[k + n] * (1 - a) + field[k + n + 1] * a) * b;
  };
  return { texture: t, field, inland, x, z, w, d };
}

const chartOf = c => ({ uShore: { value: c.texture }, uChart: { value: new THREE.Vector4(c.x, c.z, c.w, c.d) } });

/** A standard material whose colour (and normal) come from GLSL that sees the world position as vWorld. */
function painted(options, uniforms, { head = '', color, normal = '', shine = '', sheen = '' }) {
  const m = new THREE.MeshStandardMaterial(options);
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, LOOK, SUNK, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWorld, vUp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorld = ( modelMatrix * vec4( position, 1.0 ) ).xyz; vUp = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWorld, vUp;\n${NOISE}\n${MIST}\n${SUNK_AT}\n${head}`)
      .replace('#include <fog_fragment>', '#include <fog_fragment>\ngl_FragColor.rgb = inMist( gl_FragColor.rgb, vWorld );')
      .replace('#include <color_fragment>', color).replace('#include <normal_fragment_maps>', normal).replace('#include <emissivemap_fragment>', shine)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${sheen}`);
  };
  m.customProgramCacheKey = () => color; // or three would give land and sea the same program
  return m;
}

/** The skin of the sea, and land that comes tomorrow just under it. */
const WATER_LOOK = /* glsl */`uniform vec4 uSea;
    // Rolling swell plus small ripples, as a slope.
    vec2 slope( vec2 p, float t ) {
      vec2 g = vec2( 0.0 ), d; float a, k;
      d = vec2( 0.8, 0.6 );   k = 1.3; a = dot( p, d ) * k + t * 0.9; g += d * k * 0.030 * cos( a );
      d = vec2( -0.5, 0.86 ); k = 2.3; a = dot( p, d ) * k + t * 1.3; g += d * k * 0.016 * cos( a );
      d = vec2( 0.95, -0.3 ); k = 4.1; a = dot( p, d ) * k + t * 1.7; g += d * k * 0.008 * cos( a );
      vec2 q = p * 1.7 + vec2( t * 0.25, -t * 0.18 ); float e = 0.08, n = fbm( q );
      return g + vec2( fbm( q + vec2( e, 0 ) ) - n, fbm( q + vec2( 0, e ) ) - n ) / e * 0.16;
    }
    // One sandbank with a slope around it, seen through the ripples: its colour, and how much of it shows.
    vec4 sunken( vec2 p, float t ) {
      if ( uSunkOn == 0.0 || sunkAt( p ) < -0.99 ) return vec4( 0.0 );
      vec3 eye = normalize( cameraPosition - vWorld ); vec2 q = p - eye.xz / max( eye.y, 0.3 ) * 0.1 + slope( p, t ) * 0.45;
      float s = sunkAt( q ) + ( fbm( q * 1.6 ) - 0.5 ) * 0.22, bank = smoothstep( -0.62, -0.36, s ), top = smoothstep( -0.3, -0.14, s );
      vec3 bed = mix( ${rgb('#a5ead2')}, mix( ${rgb('#dcd99a')}, ${rgb('#a3c978')}, smoothstep( 0.35, 0.65, fbm( q * 0.9 + 5.0 ) ) ), top ) * ( 0.9 + 0.2 * noise( q * 6.0 ) );
      bed = mix( bed, mix( ${rgb('#52c3bd')}, uSea.rgb, uSea.a ), 0.3 + 0.12 * fbm( p * 1.3 + t * 0.06 ) ); // the water over it
      return vec4( bed, bank * uSunkOn );
    }`;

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
function tileMap(l) {
  const data = new Uint8Array(l.w * l.h * 4), tiles = new THREE.DataTexture(data, l.w, l.h, THREE.RGBAFormat);
  for (let i = 0; i < l.w * l.h; i++) data[i * 4 + 2] = !l.shape || (l.own ?? l.has)(l.x + i % l.w, l.y + Math.floor(i / l.w)) ? 255 : 0;
  tiles.magFilter = tiles.minFilter = THREE.LinearFilter; tiles.needsUpdate = true;
  return { data, tiles };
}
/** The tiles of a land, as tileMap() counts them, where something stands before anybody comes. */
const standsOn = l => new Set((l.stands ?? []).flatMap(([x, y]) => (l.kind === 'volcano' ? [[0, 0], [1, 0], [0, 1], [1, 1]] : [[0, 0]]).map(([i, j]) => (y + j) * l.w + x + i)));
/** Three houses, larger than life: they show from far away which land is home. */
const homestead = home => [[0, 0, 3], [-0.2, 0.14, 2], [0.17, 0.17, 2.2]].map(([x, z, size]) => ({ pos: new THREE.Vector3(x * home.size, 0, z * home.size), turn: x * 3, size }));
function homesteadModel() { const house = buildings.House(3, 7); house.traverse(o => { if (o.isMesh) o.material = matte; }); return house; }
/** The colour the grass leans to, times how much of it, and how much (a). It is one for a land; created ground takes on that of the lands it meets, so that no line shows where they join. */
function meadowMap(l) {
  const PER = 4, WIDE = 1.6, kinds = l.made ? new Map(GEO.map(g => [g.land, g.meadow])) : null, w = l.made ? l.w * PER : 1, h = l.made ? l.h * PER : 1, data = new Uint16Array(w * h * 4);
  const lean = ([hex, much]) => [...new THREE.Color(hex).toArray().map(v => v * much), much], own = lean(l.meadow), older = new Map();
  /** The tiles around one that islands always had: [x, y, land]. */
  const olderBy = (x, y) => { const k = numberOf(x, y); let list = older.get(k); if (!list) { older.set(k, list = []); for (let b = y - 2; b <= y + 2; b++) for (let a = x - 2; a <= x + 2; a++) { const o = landAt(a, b); if (o && !isMade(a, b)) list.push([a, b, o]); } } return list; };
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
const SEASON_SEA = { value: new THREE.Vector4() }; // the colour a season gives the sea, and how much of it
/** geometry: where it is there already. */
const groundOf = (l, many, tiles, uniforms, geometry = groundGeometry(l, many)) => {
  const meadow = meadowMap(l), m = new THREE.Mesh(geometry, groundMaterial({ uSea: SEASON_SEA, uTiles: { value: tiles }, uHalf: { value: new THREE.Vector2(l.hx, l.hz) }, uCentre: { value: new THREE.Vector2(l.cx, l.cz) }, uMeadow: { value: meadow }, ...uniforms }));
  m.receiveShadow = true; m.renderOrder = LAST.ground; m.userData.meadow = meadow;
  return m;
};

const seaMaterial = uniforms => painted({ roughness: 0.2, metalness: 0 }, uniforms, {
  head: /* glsl */`${YEAR_AT} ${WATER_LOOK} uniform sampler2D uShore; uniform float uTime; uniform vec4 uChart; // where the chart begins, and how large it is`,
  color: /* glsl */`
    vec2 p = vWorld.xz; float away = length( vWorld - cameraPosition );
    // Beyond the chart it only gets deeper.
    vec2 chart = ( p - uChart.xy ) / uChart.zw;
    float off = -texture2D( uShore, chart ).r + length( ( chart - clamp( chart, 0.0, 1.0 ) ) * uChart.zw );
    float wob = fbm( p * 0.9 + uTime * 0.05 ), deep = smoothstep( 0.0, 5.5, off + ( wob - 0.5 ) * 1.6 );
    vec3 tint = mix( ${rgb('#8fe0cf')}, ${rgb('#35b0b8')}, smoothstep( 0.0, 1.3, off + ( wob - 0.5 ) * 0.5 ) );
    tint = mix( tint, ${rgb('#1c7ea0')}, deep );
    tint = mix( tint, ${rgb('#17688f')}, smoothstep( 6.0, 26.0, off + wob * 8.0 ) );
    tint *= 0.93 + 0.14 * fbm( p * 0.35 - uTime * 0.03 );
    tint = mix( tint, uSea.rgb * ( 0.7 + 0.45 * smoothstep( 6.0, 0.0, off ) ), uSea.a );
    float ice = 0.0, frost = ownYear( p ).z; // where winter never ends the sea is cold, and floes lie off the shore
    if ( frost > 0.0 ) {
      tint = mix( tint, ${rgb('#9cc3d2')} * 1.1, 0.5 * frost * ( 1.0 - uSea.a ) );
      ice = smoothstep( 0.60, 0.63, noise( p * 2.9 + 0.12 * sin( uTime * 0.2 ) ) ) * smoothstep( 0.03, 0.07, abs( noise( p * 1.9 + 9.0 ) - 0.5 ) ) * smoothstep( 0.25, 0.8, frost ) * smoothstep( 0.1, 0.3, off );
      tint = mix( tint, ${rgb('#eaf3f9')}, 0.9 * ice );
    }
    vec4 sunk = sunken( p, uTime ); // land that comes tomorrow
    tint = mix( tint, sunk.rgb, sunk.a );
    // Waves roll in, break into lace and fade; a constant thin line hugs the land.
    float lace = noise( p * 5.0 + uTime * 0.12 ), roll = fract( off * 0.62 + uTime * 0.11 + wob * 0.9 );
    float crest = smoothstep( 0.80, 0.97, roll ) * ( 1.0 - smoothstep( 0.97, 1.0, roll ) );
    float foam = crest * ( 1.0 - smoothstep( 0.5, 2.3, off ) ) * smoothstep( 0.25, 0.6, lace );
    foam = max( foam, 1.0 - smoothstep( 0.10, 0.24, off + ( lace - 0.5 ) * 0.22 + 0.05 * sin( uTime * 0.9 + wob * 9.0 ) ) );
    foam *= 1.0 - sunk.a; // no beach there any more
    diffuseColor.rgb = mix( tint, vec3( 0.93, 0.97, 0.95 ), foam * 0.88 ) * cloudShade( p, uTime );`,
  normal: /* glsl */`
    vec2 tilt = slope( vWorld.xz, uTime ) * ( 1.0 - foam * 0.7 ) / ( 1.0 + away * away * 0.0009 );
    tilt *= 1.0 - 0.9 * ice; normal = normalize( ( viewMatrix * vec4( -tilt.x, 1.0, -tilt.y, 0.0 ) ).xyz );
    roughnessFactor = mix( 0.2, 0.75, max( foam, ice ) ) + clamp( away * 0.003, 0.0, 0.25 );`,
  // A low sun straight ahead would turn the whole sea white: keep its path a glitter.
  sheen: 'reflectedLight.directSpecular = 0.9 * ( 1.0 - exp( -reflectedLight.directSpecular * 0.3 ) );',
});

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

function environmentMap(renderer) {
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

// ---------- the day ----------
// One night as keys over 0..1. Both ends are the resting afternoon. Light: colour then strength.
const KEYS = [
  { at: 0,    zenith: '#4f9fd8', horizon: '#aee0f6', glow: '#ffd9a0', light: '#ffd9a3', power: 3.5,  sky: '#a8c6ff', earth: '#c49a63', fill: 0.95, env: 0.42, night: 0,    exposure: 1.0 },
  { at: 0.13, zenith: '#6a93c8', horizon: '#ffd3a0', glow: '#ffb060', light: '#ffb45e', power: 5.2,  sky: '#b3b4ee', earth: '#c98e5c', fill: 0.95, env: 0.38, night: 0.1,  exposure: 1.08},
  { at: 0.24, zenith: '#51609f', horizon: '#ff9a68', glow: '#ff7a38', light: '#ff8440', power: 6.5,  sky: '#9a8ed8', earth: '#b8705a', fill: 1.0,  env: 0.30, night: 0.5,  exposure: 1.15 },
  { at: 0.32, zenith: '#2b3470', horizon: '#a5668a', glow: '#c04a40', light: '#c87a88', power: 0,    sky: '#6f74c4', earth: '#6a5070', fill: 0.62, env: 0.16, night: 0.85, exposure: 1.05 },
  { at: 0.42, zenith: '#0d1638', horizon: '#2c4478', glow: '#000000', light: '#86a6ff', power: 1.7,  sky: '#4a66d0', earth: '#363e78', fill: 0.62, env: 0.09, night: 1,    exposure: 1.08 },
  { at: 0.62, zenith: '#0d1638', horizon: '#2e477c', glow: '#000000', light: '#86a6ff', power: 1.7,  sky: '#4a66d0', earth: '#363e78', fill: 0.62, env: 0.09, night: 1,    exposure: 1.08 },
  { at: 0.70, zenith: '#33438a', horizon: '#c98a9a', glow: '#d86a50', light: '#ff9a80', power: 0,    sky: '#7f86d0', earth: '#7a5a70', fill: 0.62, env: 0.16, night: 0.75, exposure: 1.05 },
  { at: 0.80, zenith: '#6a8cc8', horizon: '#ffc4a4', glow: '#ff9a60', light: '#ffa070', power: 5.0,  sky: '#a9a8ea', earth: '#c08a68', fill: 0.8,  env: 0.28, night: 0.3,  exposure: 1.02 },
  { at: 1,    zenith: '#4f9fd8', horizon: '#aee0f6', glow: '#ffd9a0', light: '#ffd9a3', power: 3.5,  sky: '#a8c6ff', earth: '#c49a63', fill: 0.95, env: 0.42, night: 0,    exposure: 1.0 },
];
const COLORS = ['zenith', 'horizon', 'glow', 'light', 'sky', 'earth'], NUMBERS = ['power', 'fill', 'env', 'night', 'exposure'];
for (const k of KEYS) for (const c of COLORS) k[c] = new THREE.Color(k[c]);
/** Sun by azimuth (0 = +z, the front; negative = left) and height, in degrees: sets on the left, rises on the right. */
const SUN = [[0, -58, 39], [0.13, -76, 20], [0.24, -92, 6], [0.32, -100, -6], [0.70, 104, -6], [0.80, 82, 12], [0.9, 10, 36], [1, -58, 39]];
const direction = (az, el, out = new THREE.Vector3()) => out.setFromSphericalCoords(1, Math.PI / 2 - THREE.MathUtils.degToRad(el), THREE.MathUtils.degToRad(az));
const MOON = direction(34, 44), WHITE = new THREE.Color(1, 1, 1);

/** What a season does: how much of each look, then what it multiplies the light, the skylight and the sky with, and the colour of the sea. */
const season = (looks, light, sky, zenith, horizon, sea, seaAmount) => [...looks, ...light, ...sky, ...zenith, ...horizon, ...new THREE.Color(sea).toArray(), seaAmount];
const YEAR = {
  spring: season([1, 0, 0], [1, 1.02, 1.12], [1, 1.05, 1.05], [1.05, 1.08, 1.05], [1.1, 1.04, 1.02], '#4fcfc4', 0.16),
  summer: season([0, 0, 0], [1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1], '#35b0b8', 0),
  autumn: season([0, 1, 0], [1.08, 0.94, 0.78], [1.05, 0.96, 0.9], [1.1, 0.92, 0.82], [1.4, 1, 0.78], '#3d7f8c', 0.3),
  winter: season([0, 0, 1], [0.92, 0.96, 1.08], [0.9, 0.95, 1.02], [1.7, 1.2, 0.95], [1.75, 1.14, 1], '#9cc3d2', 0.5),
};
/** Things in the air: how many there are in the box around the view, which wraps so that it follows the player. */
const FLAKES = 520, AIR = [38, 13, 38];

function track(list, p, time) {
  let i = 1; while (i < list.length - 1 && time(list[i]) < p) i++;
  const a = list[i - 1], b = list[i];
  return [a, b, clamp((p - time(a)) / (time(b) - time(a)), 0, 1)];
}

// ---------- plants, stones, clouds, birds ----------
/** Baked models as instances: one InstancedMesh per mesh inside each model. */
function flatten(model) {
  const list = []; model.updateMatrixWorld(true);
  model.traverse(o => { if (o.isMesh) list.push(o); });
  return list;
}
function scatter(scene, parts, places, material, castShadow) {
  const dummy = new THREE.Matrix4(), meshes = parts.map(part => {
    const m = new THREE.InstancedMesh(part.geometry, part.material === matte ? material : part.material, places.length);
    m.userData.local = part.matrixWorld.clone(); m.castShadow = castShadow; m.receiveShadow = true; scene.add(m);
    return m;
  });
  const drawn = []; // places by their number in the meshes. Those shrunk to nothing are left out: most plants of a large town lie under its buildings
  const put = (p, i) => { drawn[i] = p; p.nr = i; meshes.forEach(m => { m.setMatrixAt(i, dummy.multiplyMatrices(p.matrix, m.userData.local)); m.instanceMatrix.needsUpdate = true; }); };
  const up = new THREE.Vector3(0, 1, 0), turn = new THREE.Quaternion(), size = new THREE.Vector3();
  places.forEach(p => {
    p.matrix = new THREE.Matrix4(); p.nr = -1;
    p.grow = k => {
      p.k = k;
      if (p.size * k > 1e-3) { p.matrix.compose(p.pos, turn.setFromAxisAngle(up, p.turn), size.setScalar(p.size * k)); put(p, p.nr < 0 ? drawn.length : p.nr); }
      else if (p.nr >= 0) { const last = drawn.pop(); if (last !== p) put(last, p.nr); p.nr = -1; } // the last one fills the gap
      for (const m of meshes) m.count = drawn.length;
    };
    p.grow(1);
  });
  meshes.forEach(m => m.computeBoundingSphere()); // at full size: plants only ever shrink from here
  return meshes;
}

/**
 * geo: the land to plant. few: only what can be seen from far away; every plant still stands where it stands on the land itself. seed: where they stand.
 * models: kind and variant -> the parts of its model, kept for land that comes later.
 */
function plant(scene, material, { geo = GEO, few = false, seed: own = 77, models = new Map() } = {}) {
  const rng = rngFrom(own), kinds = {}, byLand = [], coast = [], others = GEO.filter(l => !l.made);
  const variants = { grass: 3, flowers: 4, bush: 2, rock: 2, wildTree: 3, wildPine: 2 };
  let land, byTile;
  const add = (kind, x, z, size, tile) => {
    if (few && (kind === 'grass' || kind === 'flowers')) { rng(); rng(); return; }
    const place = { pos: new THREE.Vector3(x, heightAt(land, x, z) - 0.01, z), turn: rng() * TAU, size, land, low: kind === 'grass' || kind === 'flowers' };
    ((kinds[kind] ??= Array.from({ length: variants[kind] }, () => []))[Math.floor(rng() * variants[kind])]).push(place);
    (tile !== undefined ? byTile[tile] : coast).push(place);
  };
  const taken = [];
  for (land of geo) {
  byLand.push(byTile = Array.from({ length: land.w * land.h }, () => []));
  const often = kind => land.wild[kind] ?? 1;
  for (let ty = 0; ty < land.h; ty++) for (let tx = 0; tx < land.w; tx++) {
    if (land.shape && !(land.own ?? land.has)(land.x + tx, land.y + ty)) continue;
    const tile = ty * land.w + tx, spot = (r = 0.4) => [land.x + tx - HOME + (rng() - 0.5) * 2 * r, land.y + ty - HOME + (rng() - 0.5) * 2 * r];
    const wood = bumps(tx * 0.8 + 3, ty * 0.8 - 2); // trees gather in groves
    for (let i = 0, n = (2 + Math.floor(rng() * 3)) * Math.min(1, often('grass')); i < n; i++) add('grass', ...spot(0.44), 0.8 + rng() * 0.6, tile);
    if (rng() < 0.3 * often('flowers')) add('flowers', ...spot(), 0.8 + rng() * 0.4, tile);
    if (rng() < 0.1) add('bush', ...spot(0.3), 0.7 + rng() * 0.4, tile);
    if (rng() < 0.07 * often('rock')) add('rock', ...spot(0.3), 0.5 + rng() * 0.4, tile);
    if (rng() < (wood > 0.68 ? 0.4 : 0.03) * often('wildTree')) add(rng() < 0.6 && !land.pines ? 'wildTree' : 'wildPine', ...spot(0.25), 0.6 + rng() * 0.2, tile);
  }
  const wide = land.w + 9 * land.margin, deep = land.h + 9 * land.margin;
  for (let i = 0; i < land.tries; i++) {
    const r = land.made && land.rim[Math.floor(rng() * land.rim.length)], x = r ? r.x + (rng() - 0.5) * 4 : land.cx + (rng() - 0.5) * wide, z = r ? r.z + (rng() - 0.5) * 4 : land.cz + (rng() - 0.5) * deep, { off, south, inland, full } = survey(land, x, z), y = heightAt(land, x, z);
    if (off < 0.35 || inland < -0.5 || r && others.some(l => Math.abs(x - l.cx) < l.hx + 4 && Math.abs(z - l.cz) < l.hz + 4 && survey(l, x, z).inland > -0.2)) continue; // where another shore is there are plants already
    const front = south > 0.45, dry = inland > Math.min(0.75, full * 0.45) && y > -0.1, roll = rng();
    const room = r => !taken.some(([tx, tz, tr]) => Math.hypot(tx - x, tz - z) < r + tr) && taken.push([x, z, r]);
    if (!dry) { if (roll < 0.05 && room(0.25)) add('rock', x, z, 0.6 + rng() * 0.8); continue; }
    if (natureOf(land) !== 'home' && rng() > often(['grass', 'flowers', 'bush', 'rock', 'wildTree'][[0.36, 0.43, 0.5, 0.53, 1].findIndex(k => roll < k)])) continue;
    if (roll < 0.36) add('grass', x, z, 0.8 + rng() * 0.8);
    else if (roll < 0.43) add('flowers', x, z, 0.8 + rng() * 0.5);
    else if (roll < 0.5) { if (off > 0.5 && room(0.25)) add('bush', x, z, 0.8 + rng() * 0.6); }
    else if (roll < 0.53) { if (off > 0.5 && room(0.25)) add('rock', x, z, 0.7 + rng() * 0.7); }
    else if (!front && off > 0.6 && room(0.3)) add(land.pines || bumps(x * 0.6, z * 0.6 + 4) > 0.5 && often('wildPine') ? 'wildPine' : 'wildTree', x, z, 0.8 + rng() * 0.45);
  }
  }
  let seed = 3; const meshes = [];
  for (const [kind, lists] of Object.entries(kinds)) lists.forEach((places, i) => {
    if (!places.length) return;
    const key = kind + i; seed += 7;
    if (!models.has(key)) models.set(key, flatten(scenery[kind](seed)));
    meshes.push(...scatter(scene, models.get(key), places, material, kind !== 'grass' && kind !== 'flowers'));
  });
  return { byLand, coast, meshes };
}

// ---------- jetties ----------
/** Where the jetty of a shore tile runs: from the edge of the board out to water deep enough for a boat. Where the coast bends back in front of it, that is only found diagonally. */
function jettyOf(x, y) {
  const l = GEO[LANDS.indexOf(landAt(x, y))], from = [x - HOME, y - HOME];
  const run = ([dx, dz]) => {
    let d = 0.5; while (d < 6 && inlandAt(l, from[0] + dx * d, from[1] + dz * d) > -0.45) d += 0.05;
    const wet = d < 6;
    // Out into deep water, but not onto the other side of a narrow bay.
    let more = 0.55; while (more > 0 && (l.shape || MADE) && inlandAt(l, from[0] + dx * (d + more), from[1] + dz * (d + more)) > -0.4) more -= 0.05;
    d += more;
    return { l, x: from[0], z: from[1], dx, dz, wet, length: d, end: new THREE.Vector3(from[0] + dx * d, 0, from[1] + dz * d) };
  };
  const shortest = ways => ways.map(run).sort((a, b) => b.wet - a.wet || a.length - b.length)[0], sides = shoreSides(x, y), straight = shortest(sides);
  if (!straight || straight.wet) return straight;
  const aslant = shortest(sides.flatMap(([dx, dz]) => [1, -1].map(k => [dx + k * dz, dz + k * dx])).filter(([dx, dz]) => !landAt(x + dx, y + dz)).map(([dx, dz]) => [dx * Math.SQRT1_2, dz * Math.SQRT1_2]));
  return aslant?.wet ? aslant : straight;
}
/** How high the planks of a jetty lie at distance d from the middle of its tile. */
function planksAt(j, d) {
  const level = d => Math.max(groundHeight(j.l, j.x + j.dx * d, j.z + j.dz * d) + 0.05, SEA + 0.27);
  return Math.max(level(d - 0.2), level(d), level(d + 0.2));
}
function jettyModel(j, boat) {
  const g = new THREE.Group(), turn = Math.atan2(j.dx, j.dz), STEP = 0.125;
  for (let d = 0.52, i = 0; d < j.length; d += STEP, i++) {
    const px = j.x + j.dx * d, pz = j.z + j.dz * d, y = planksAt(j, d);
    g.add(box(0.46 - (i % 3) * 0.015, 0.03, STEP - 0.012, i % 2 ? C.wood : C.woodLight, [px, y, pz], { rot: [0, turn, 0] }));
    if (i % 5 === 4 || d + STEP >= j.length) for (const s of [-1, 1]) g.add(cyl(0.026, 0.03, y - SEA + 0.62, C.woodDark, [px + s * j.dz * 0.21, SEA - 0.5, pz - s * j.dx * 0.21], { sides: 6 }));
  }
  if (boat) { const b = rowboat(), d = j.length - 0.3; b.position.set(j.x + j.dx * d + j.dz * 0.4, SEA + 0.04, j.z + j.dz * d - j.dx * 0.4); b.rotation.y = turn - Math.PI / 2; b.scale.setScalar(1.25); g.add(b); }
  return g;
}

/** Hills in the haze. Its userData.places tells where: { x, z, r }, r how far land has to keep away. */
const tooClose = (l, { x, z, r }) => Math.hypot(x - l.cx, z - l.cz) < Math.max(l.hx, l.hz) + r;
function farIslands() {
  const rng = rngFrom(12), sand = new THREE.Color('#e8d3a2'), leaf = new THREE.Color('#6da356'), dark = new THREE.Color('#4a8054'), c = new THREE.Color(), list = [], places = [];
  for (let i = 0; i < 11; i++) {
    const a = i / 11 * TAU + rng() * 0.45, w = 4 + rng() * 6, h = 1.8 + rng() * 4.2, twin = 0.4 + rng() * 0.5; let far = 44 + rng() * 38;
    const at = () => ({ x: Math.sin(a) * far, z: Math.cos(a) * far, r: w * 1.3 + 14 });
    while (GEO.some(l => tooClose(l, at()))) far += 4; // well away from every land and its ships
    places.push(at());
    const g = new THREE.IcosahedronGeometry(1, 7), p = g.attributes.position, colors = new Float32Array(p.count * 3);
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), y = p.getY(k), z = p.getZ(k), b = 1 + 0.2 * Math.sin(x * 5 + i) * Math.cos(z * 4 + i * 2) + 0.07 * Math.sin(x * 11 + z * 9);
      const peak = Math.max(0, y) ** 1.6 * b * (0.75 + twin * Math.max(0, Math.sin(x * 2.4 + i)));
      p.setXYZ(k, x * w * b, y < 0 ? y : peak * h, z * w * 0.7 * b);
    }
    for (let k = 0; k < p.count; k += 3) {
      const y = (p.getY(k) + p.getY(k + 1) + p.getY(k + 2)) / 3;
      c.copy(y < 0.22 ? sand : leaf); if (y >= 0.22) c.lerp(dark, clamp(y / h + (rng() - 0.5) * 0.3, 0, 1));
      for (let j = k; j < k + 3; j++) c.toArray(colors, j * 3);
    }
    g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(colors, 3)); g.computeVertexNormals();
    g.rotateY(rng() * TAU).translate(Math.sin(a) * far, SEA, Math.cos(a) * far); list.push(g);
  }
  const m = new THREE.Mesh(mergeGeometries(list), dress(matte.clone(), 'matte'));
  m.userData.places = places;
  return m;
}

function sailboat() {
  const hull = prism([[-0.3, 0.26], [-0.2, 0], [0.24, 0], [0.42, 0.28]], 0.24, C.wood);
  return bake(group(hull, box(0.6, 0.03, 0.28, C.woodLight, [0.02, 0.24, 0]), cyl(0.018, 0.022, 0.95, C.woodDark, [0.04, 0.2, 0], { sides: 6 }),
    prism([[0, 0], [-0.4, 0], [0, 0.72]], 0.014, C.cream, [0.02, 0.36, 0]), prism([[0, 0], [0.28, 0], [0, 0.56]], 0.014, C.roofRose, [0.07, 0.36, 0])));
}

/** The ship with colours of its own marked (aPaint: 1 sail and trim, 2 heart, 3 and 4 the arms of a warship, 4 in the colour of the sail). */
function armed(root) {
  const arms = [];
  for (const side of [-1, 1]) for (let i = 0; i < 4; i++) arms.push(cyl(0.075, 0.075, 0.025, '#ffffff', [side * 0.2, 0.22, -0.3 + i * 0.19], { sides: 8, rot: [0, 0, Math.PI / 2] }), cyl(0.026, 0.026, 0.045, C.iron, [side * 0.21, 0.21, -0.3 + i * 0.19], { sides: 6, rot: [0, 0, Math.PI / 2] }));
  for (const [x, z] of [[-0.1, -0.2], [0.1, -0.24], [-0.11, 0.3], [0.09, 0.34]]) arms.push(cyl(0.009, 0.009, 0.5, C.woodDark, [x, 0.22, z], { sides: 5 }), cone(0.022, 0.08, C.stoneLight, [x, 0.72, z], { sides: 5 }));
  const hull = flatten(root).find(o => o.material === matte), kit = flatten(bake(group(...arms)))[0].geometry, colour = new THREE.Color();
  const same = (c, i, hex) => { colour.set(hex); return Math.abs(c.getX(i) - colour.r) + Math.abs(c.getY(i) - colour.g) + Math.abs(c.getZ(i) - colour.b) < 0.004; };
  const mark = (g, of) => g.setAttribute('aPaint', new THREE.BufferAttribute(Float32Array.from({ length: g.attributes.position.count }, (_, i) => of(g.attributes.color, i)), 1));
  mark(hull.geometry, (c, i) => same(c, i, '#fbf0da') ? 1 : same(c, i, C.heart) ? 2 : 0);
  mark(kit, (c, i) => same(c, i, '#ffffff') ? 4 : 3);
  hull.geometry = mergeGeometries([hull.geometry, kit]);
  return root;
}

/** The spot closest to this one with nothing but sea around it: ships come out of the haze there. */
function openSea({ inland, x, z, w, d }, [px, pz]) {
  const open = (i, j) => inland(i, j) < -4;
  if (open(px, pz)) return [px, pz];
  let best = [px, pz], least = Infinity;
  for (let i = x + 2; i < x + w - 2; i++) for (let j = z + 2; j < z + d - 2; j++) { const far = Math.hypot(i - px, j - pz); if (far < least && open(i, j)) { least = far; best = [i, j]; } }
  return best;
}

/** The way for a ship between two spots: a search over the chart in steps of one unit, then the line is pulled tight between the shores. */
function seaWay({ inland, x, z, w, d }, x0, z0, x1, z1) {
  const CLEAR = 2.3, cost = new Float64Array(w * d).fill(Infinity), came = new Int32Array(w * d).fill(-1), heap = [];
  const cell = (px, pz) => clamp(Math.floor(pz - z), 0, d - 1) * w + clamp(Math.floor(px - x), 0, w - 1), start = cell(x0, z0), goal = cell(x1, z1);
  const push = (c, k) => { let i = heap.length; heap.push([c, k]); while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= c) break; heap[i] = heap[p]; heap[p] = [c, k]; i = p; } };
  const pop = () => {
    const top = heap[0], last = heap.pop(); if (!heap.length) return top;
    let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= last[0]) break; heap[i] = heap[c]; i = c; }
    heap[i] = last; return top;
  };
  cost[start] = 0; push(0, start);
  while (heap.length) {
    const [c, k] = pop(); if (k === goal) break; if (c > cost[k]) continue;
    const cx = k % w, cz = Math.floor(k / w);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const nx = cx + dx, nz = cz + dz; if (!dx && !dz || nx < 0 || nz < 0 || nx >= w || nz >= d) continue;
      const deep = -inland(x + nx + 0.5, z + nz + 0.5), n = nz * w + nx;
      const step = c + Math.hypot(dx, dz) * (1 + 3 * Math.max(0, CLEAR - deep) + (deep < 0.9 ? 60 : 0)); // land is no way, unless there is no other
      if (step < cost[n]) { cost[n] = step; came[n] = k; push(step, n); }
    }
  }
  const way = []; for (let k = came[goal]; k !== start && k >= 0; k = came[k]) way.push([x + k % w + 0.5, z + Math.floor(k / w) + 0.5]);
  way.push([x0, z0]); way.reverse(); way.push([x1, z1]);
  for (let round = 0; round < 90; round++) for (let i = 1; i < way.length - 1; i++) {
    const p = way[i]; p[0] += 0.5 * ((way[i - 1][0] + way[i + 1][0]) / 2 - p[0]); p[1] += 0.5 * ((way[i - 1][1] + way[i + 1][1]) / 2 - p[1]);
    const over = inland(p[0], p[1]) + Math.min(CLEAR, 0.95 + 0.6 * Math.min(i, way.length - 1 - i)); if (over <= 0) continue;
    const e = 0.3, gx = inland(p[0] + e, p[1]) - inland(p[0] - e, p[1]), gz = inland(p[0], p[1] + e) - inland(p[0], p[1] - e), g = Math.hypot(gx, gz) || 1;
    p[0] -= gx / g * over; p[1] -= gz / g * over;
  }
  return way;
}

export function createWorld({ renderer, scene, camera, reducedMotion = false }) {
  GEO.splice(0, GEO.length, ...geoOf(LANDS));
  const small = Math.min(window.innerWidth, window.innerHeight) < 600;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
  camera.near = Math.max(camera.near, 0.5); camera.far = Math.max(camera.far, 260); camera.updateProjectionMatrix();

  const time = { value: 0 }, nightAmount = LOOK.uNight, uSea = SEASON_SEA;
  let chart = drawChart(GEO);
  scene.fog = new THREE.Fog('#aee0f6', 48, 150);
  scene.environment = environmentMap(renderer);

  // Light: one lamp is the sun by day and the moon by night. It is dark at the moment they change places.
  const lamp = new THREE.DirectionalLight(); lamp.castShadow = true;
  lamp.shadow.mapSize.setScalar(small || HANDHELD ? 2048 : Math.min(4096, renderer.capabilities.maxTextureSize));
  lamp.shadow.bias = -0.0002;
  /** How much land has shadows, as a multiple of what is around the town: everything grows alike, so that the filter stays right. The light has to stand SUN_FAR * k away. */
  function takeIn(light, k) {
    const { camera: eye } = light.shadow, half = SHADOW_SPAN / 2 * k;
    Object.assign(eye, { left: -half, right: half, top: half, bottom: -half, near: SHADOW_NEAR * k, far: SHADOW_FAR * k }); eye.updateProjectionMatrix();
    light.shadow.normalBias = 0.018 * k;
  }
  takeIn(lamp, 1);
  const fill = new THREE.HemisphereLight();
  scene.add(lamp, lamp.target, fill);

  // Land and sea.
  function layBoard(l, into = scene, geometry) {
    const grid = { value: 0 }, town = { value: 1 }, n = l.w * l.h, { data, tiles } = tileMap(l), ground = groundOf(l, GEO.length > 6, tiles, { uTime: time, uNight: nightAmount, uGrid: grid, uTown: town }, geometry);
    into.add(ground);
    return { l, ground, data, tiles, grid, town, used: new Uint8Array(n), stands: standsOn(l), shown: new Float32Array(n), wanted: new Float32Array(n), wait: new Float32Array(n), lined: 0 };
  }
  const boards = GEO.map(l => layBoard(l)), charted = chartOf(chart);
  const sea = new THREE.Mesh(new THREE.CircleGeometry(190, 64).rotateX(-Math.PI / 2), seaMaterial({ ...charted, uSea, uTime: time }));
  sea.position.y = SEA; sea.receiveShadow = true; sea.renderOrder = LAST.sea;
  const nearby = new THREE.Group(); // what the map leaves out: it is too small there, in the way, or no island to go to
  const aloft = new THREE.Group(), hills = new THREE.Group(); // of that: what is in the air, which goes first, and the hills in the haze, which sink
  let haze = farIslands(), wild = 0, standing = 0; // wild: how far the land has turned into the map, 0 to 1; standing: the same for the town that stays the longest
  let goneOf = () => 0; // and for each of the LANDS, see setMapped()
  const goneAt = (l, x, y) => goneOf(l.made ? landAt(x, y) ?? LANDS[0] : l.land);
  hills.add(haze); nearby.add(hills, aloft); scene.add(sea, nearby);

  // Plants sway in the wind, more at the top.
  const leafy = dress(matte.clone(), 'matte', { wild: true, uniforms: { uTime: time }, vertex: 'uniform float uTime, uGust;', sway: `
    #ifdef USE_INSTANCING
      vec2 root = instanceMatrix[3].xz; float gust = sin( uTime * ( 1.5 + uGust * 2.5 ) + root.x * 0.6 + root.y * 0.8 ) + 0.4 * sin( uTime * 3.7 + root.x * 2.0 );
      transformed.xz += ${reducedMotion ? '0.0' : '1.0'} * vec2( 0.05, 0.02 ) * ( 1.0 + uGust * 3.0 ) * gust * position.y + ${reducedMotion ? '0.0' : '1.0'} * uGust * 0.04 * position.y * vec2( 1.0, 0.35 );
    #endif` });
  const flora = new Map(), { byLand, coast } = plant(scene, leafy, { models: flora });
  boards.forEach((b, i) => { b.byTile = byLand[i]; });

  const houses = homestead(GEO[0]), marks = scatter(scene, flatten(homesteadModel()), houses, leafy, true); // only on the map
  marks.forEach(m => { m.visible = false; });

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
  let steaming = false;
  /** spots: where smoke leaves the houses, [x, y, z] each, and steam: 1 for warm water, which steams all year. */
  function setSmoke(spots) {
    const each = [0, 0.25, 0.5, 0.75], all = spots.length ? spots : [[0, -9, 0, 0]]; steaming = spots.some(s => s[3]);
    smokeShape.dispose();
    smokeShape.setAttribute('position', new THREE.Float32BufferAttribute(all.flatMap(s => each.flatMap(() => s.slice(0, 3))), 3));
    smokeShape.setAttribute('steam', new THREE.Float32BufferAttribute(all.flatMap(s => each.map(() => s[3] ?? 0)), 1));
    smokeShape.setAttribute('age', new THREE.Float32BufferAttribute(all.flatMap(() => each), 1));
    smoke.visible ||= steaming && !reducedMotion;
  }
  setSmoke([]);

  // Weather: rain, gusts, dust, ice and lightning, and what they do to the light. See sky.js.
  const weather = createSky({ scene: aloft, time, night: nightAmount, scale: air.material.uniforms.uScale, reducedMotion });
  let drift = 0; // the clouds go faster in the wind

  // Clouds circle the island beyond its shores and shrink away when they would come between the player and the board.
  const cloudy = matte.clone(); cloudy.emissive = new THREE.Color('#9fb6d8');
  const cloudRng = rngFrom(21), clouds = Array.from({ length: 9 }, (_, i) => ({ a: i / 9 * TAU + cloudRng() * 0.4, r: 18.5 + cloudRng() * 13, y: 3.8 + cloudRng() * 3.6, size: 0.9 + cloudRng() * 0.9, pace: 0.006 + cloudRng() * 0.006, show: 1, x: 0, z: 0 }));
  for (const l of GEO.filter(l => l.rival)) for (const a of [0.8, 3.1, 5]) clouds.push({ ...clouds[clouds.length - 6], a, r: 10 + cloudRng() * 4, x: l.cx, z: l.cz });
  const cloudMeshes = [4, 9, 15].map(seed => { const part = flatten(scenery.cloud(seed))[0], m = new THREE.InstancedMesh(part.geometry, cloudy, clouds.length / 3); m.userData.local = part.matrixWorld.clone(); m.frustumCulled = false; nearby.add(m); return m; });

  // On the map a few wisps of cloud hang around islands that are still free, and drift apart once somebody settles there.
  const veilMeshes = cloudMeshes.map(m => { const v = new THREE.InstancedMesh(m.geometry, cloudy, 96); v.userData.local = m.userData.local; v.frustumCulled = false; v.count = 0; scene.add(v); return v; });
  let veils = []; // { land, l, open, going, puffs }: open: how far they have gone, 0 to 1
  /** has(land): whether there are any. */
  function setVeils(has) {
    const old = new Map(veils.map(v => [v.land, v]));
    veils = GEO.flatMap(l => {
      const some = has(l.land), was = old.get(l.land);
      if (was) { was.going = !some; if (some) was.open = 0; return [was]; }
      if (!some) return [];
      const rng = rngFrom(300 + l.x * 7 + l.y * 13), from = rng() * TAU;
      const puffs = Array.from({ length: 3 }, (_, i) => { const a = from + i / 3 * TAU; return { x: Math.sin(a) * 1.1 * (l.hx + l.margin), z: Math.cos(a) * 1.1 * (l.hz + l.margin), y: 0.9, size: 0.42 + rng() * 0.2, yaw: rng() * TAU, sway: rng() * 9 }; });
      return [{ land: l.land, l, puffs, open: 0, going: false }];
    });
  }
  function moveVeils(t, dt) {
    const counts = [0, 0, 0];
    if (wild > 0) for (const v of veils) {
      if (v.going) v.open = Math.min(1, v.open + dt / 3);
      const k = smooth(0.3, 1, goneOf(v.land)) * (1 - smooth(0.35, 1, v.open)); if (k < 0.01) continue;
      v.puffs.forEach((p, i) => {
        const mesh = veilMeshes[i % 3], out = 1 + 1.3 * smooth(0, 1, v.open); if (counts[i % 3] === 96) return;
        m4.compose(at.set(v.l.cx + p.x * out + 0.25 * Math.sin(t * 0.13 + p.sway), p.y, v.l.cz + p.z * out + 0.18 * Math.cos(t * 0.11 + p.sway)), quat.setFromEuler(turn.set(0, p.yaw, 0)), one.set(p.size * k, p.size * k * 0.5, p.size * k)).multiply(mesh.userData.local);
        mesh.setMatrixAt(counts[i % 3]++, m4);
      });
    }
    veils = veils.filter(v => v.open < 1);
    veilMeshes.forEach((m, i) => { m.count = counts[i]; m.visible = counts[i] > 0; m.instanceMatrix.needsUpdate = true; });
  }

  // Birds: one model, posed once per bird and frame, so the flock costs as many draws as one bird.
  const feathers = matte.clone(), model = scenery.bird(3), birdParts = flatten(model), birds = Array.from({ length: 6 }, (_, i) => ({ a: i < 3 ? i * 0.16 : 3 + i * 0.7, r: i < 3 ? 10.5 + (i % 2) * 0.7 : 12 + i, y: 3.4 + i * 0.35, pace: i < 3 ? 0.17 : -0.1 - i * 0.01 }));
  const birdMeshes = birdParts.map(p => { const m = new THREE.InstancedMesh(p.geometry, feathers, birds.length); m.frustumCulled = false; nearby.add(m); return m; });

  const boat = sailboat(); boat.scale.setScalar(1.35); scene.add(boat);
  const life = createSeaLife({ scene, camera, level: SEA, time, reducedMotion });

  // ---------- jetties and ships ----------
  const KNOTS = 1.1, exits = () => [[23, -30], [-22, -30], [24, 20], [-24, 20]].map(e => openSea(chart, e)), CREAM = new THREE.Color('#fbf0da'), MOST = 48;
  let EXITS = exits();
  const quayWood = dress(matte.clone(), 'matte'), lights = misty(glow.clone()), shipParts = flatten(armed(ship()));
  // Every ship paints its own sail and trim; an army also shows its shields and spears (aSail.a = 1).
  const wood = dress(matte.clone(), 'matte', { vertex: 'attribute float aPaint; attribute vec4 aSail;', sway: `
    if ( aPaint > 2.5 ) transformed *= aSail.a;
    if ( aPaint == 1.0 || aPaint == 4.0 ) vColor.rgb = aSail.rgb;
    if ( aPaint == 2.0 ) vColor.rgb = mix( vColor.rgb, vec3( 0.03, 0.025, 0.03 ), aSail.a );` });
  const sails = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
  const shipMeshes = shipParts.map(p => {
    const lit = p.material === glow, m = new THREE.InstancedMesh(p.geometry, lit ? lights : wood, MOST);
    if (!lit) p.geometry.setAttribute('aSail', sails);
    m.castShadow = !lit; m.receiveShadow = false; /* their own shadow lags behind a moving ship and would jump about on its deck */ m.frustumCulled = false; m.count = 1; m.setMatrixAt(0, new THREE.Matrix4().makeScale(1e-4, 1e-4, 1e-4)); scene.add(m); return m;
  });
  const piers = new THREE.Group(); scene.add(piers);
  const jetties = new Map(); // land -> { key, model }, so that only the land where something changed is done anew
  let jettyKey = '', fleet = [], guests = new Map(), today = 1, quays = new Map();
  const lanes = new Map();
  /** A sea lane from one quay to another or out to the horizon: the shortest way that stays well clear of every shore, pulled smooth. */
  function lane(from, to) {
    const key = [from.x, from.z, to?.x, to?.z].map(v => v?.toFixed(1)).join();
    if (lanes.has(key)) return lanes.get(key);
    const wrap = a => Math.abs(a - TAU * Math.round(a / TAU)), bearing = Math.atan2(from.x, from.z);
    const [ex, ez] = to ? [to.x, to.z] : EXITS.reduce((m, e) => wrap(Math.atan2(...e) - bearing) < wrap(Math.atan2(...m) - bearing) ? e : m);
    const pts = seaWay(chart, from.x, from.z, ex, ez).map(([x, z]) => new THREE.Vector3(x, 0, z));
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal'); curve.arcLengthDivisions = 300;
    const found = { curve, length: curve.getLength(), ends: [from, to] };
    if (lanes.size > 60) lanes.delete(lanes.keys().next().value);
    lanes.set(key, found);
    return found;
  }
  /** Jetties for everything on the shore, and one ship for each the kingdom owns: ferries, voyages, and the rest at rest. */
  function setShore(game, kingdoms, animate) {
    const all = kingdoms.flatMap(k => k.figures.filter(f => JETTY.has(f.type))), built = game.figures.filter(f => JETTY.has(f.type)), key = all.map(f => f.type + f.x + ',' + f.y).sort().join();
    if (key !== jettyKey) {
      jettyKey = key;
      const runs = all.filter(f => shoreSides(f.x, f.y).length).map(f => ({ f, j: jettyOf(f.x, f.y) })), byLand = new Map(), keyOf = own => own?.map(({ f }) => f.type + f.x + ',' + f.y).sort().join();
      for (const r of runs) byLand.set(r.j.l, [...byLand.get(r.j.l) ?? [], r]);
      for (const [l, { key, model }] of jetties) if (keyOf(byLand.get(l)) !== key) { piers.remove(model); model.traverse(o => o.geometry?.dispose()); jetties.delete(l); }
      for (const [l, own] of byLand) if (!jetties.has(l)) {
        const model = bake(group(...own.map(({ f, j }) => jettyModel(j, f.type === 'Fishery' || f.type === 'Pearlery'))));
        model.traverse(o => { if (o.material === matte) o.material = quayWood; });
        piers.add(model); jetties.set(l, { key: keyOf(own), model });
      }
      sinkPiers();
      // Where ships from abroad put in: beside the harbour of a land, or its landing.
      quays = new Map(all.filter(f => shoreSides(f.x, f.y).length).filter(f => f.type === 'Landing' || f.type === 'Harbour' && !landAt(f.x, f.y).shape).map(f => [landAt(f.x, f.y).name, f]));
      for (const p of coast) {
        const hidden = runs.some(({ j }) => { const ax = p.pos.x - j.x, az = p.pos.z - j.z, along = ax * j.dx + az * j.dz; return along > 0 && along < j.length && Math.abs(ax * j.dz - az * j.dx) < 0.5; });
        if (hidden !== Boolean(p.hidden)) { p.hidden = hidden; growCoast(p); }
      }
    }
    const berths = built.filter(f => f.type === 'Harbour').flatMap(f => { const j = jettyOf(f.x, f.y); let n = 0; return Array.from({ length: game.ships ? f.level : 0 }, (_, i) => {
      const spot = k => ({ side: k % 2 ? -1 : 1, out: Math.floor(k / 2) * 2 }), afloat = k => { const { x, z } = dockAt(j, spot(k)); return chart.inland(x, z) < -0.25; };
      if (MADE) for (let k = n; k < n + 8; k++) if (afloat(k)) { n = k; break; } // created ground may lie where a ship would
      return { j, id: f.x + ',' + f.y + '/' + i, ...spot(n++) };
    }); });
    const old = new Map(fleet.map(s => [s.id, s])), next = [];
    const jobs = [...game.settled.filter(l => shoreSides(l.landing.x, l.landing.y).length && !game.joinedTo('Home').includes(l)).map(l => ({ id: 'ferry ' + l.name, land: l })), ...game.voyages.map(v => ({ id: v, voyage: v }))];
    for (const [i, berth] of berths.slice(0, MOST).entries()) {
      const job = jobs[i], id = job?.id ?? 'rest ' + berth.id, kept = old.get(id);
      if (kept && kept.home === berth.j.x + ',' + berth.j.z && (!MADE || chart.inland(kept.dock.x, kept.dock.z) < -0.2)) { next.push(kept); continue; }
      const out = new THREE.Vector3(berth.j.dx, 0, berth.j.dz), dock = dockAt(berth.j, berth);
      while ((berth.j.l.shape || MADE) && chart.inland(dock.x, dock.z) > -0.6 && dock.distanceTo(berth.j.end) > 1) dock.addScaledVector(out, -0.1); // a narrow bay has no room further out
      const s = { id, home: berth.j.x + ',' + berth.j.z, dock, yaw: Math.atan2(out.x, out.z), age: animate ? 0 : 1e6 + i * 17, bob: i * 1.7 };
      if (job?.land) { const { x, y } = job.land.landing, j = jettyOf(x, y); s.lane = lane(dock, j.end.clone().add(new THREE.Vector3(j.dx * 0.5 + j.dz * 0.4, 0, j.dz * 0.5 - j.dx * 0.4))); s.back = true; }
      else if (job?.voyage.kind === 'friends') { s.lane = lane(dock, mooring('Old Kingdom', 0, false)); s.back = true; }
      else if (job) s.lane = lane(dock);
      next.push(s);
    }
    fleet = next;
  }
  /** The jetties of a town go down with it. */
  function sinkPiers() { for (const [l, { model }] of jetties) { const k = goneOf(l.land); model.position.y = -1.6 * smooth(0, 0.6, k); model.visible = k < 0.6; } }
  /** Where a ship lies at a jetty: on which side, and how far out from its end. */
  const dockAt = (j, { side, out }) => new THREE.Vector3(j.end.x + j.dx * (out - 0.1) + j.dz * 0.8 * side, j.end.y, j.end.z + j.dz * (out - 0.1) - j.dx * 0.8 * side);
  const quayOf = name => { const l = LANDS.find(l => l.name === name); const f = quays.get(name) ?? l.landing ?? { x: l.x + l.size - 1, y: l.y + l.size - 4 }; if (shoreSides(f.x, f.y).length) return f;
    let best = f, least = Infinity; for (const o of LANDS) for (const [x, y] of TILES.get(o)) { const far = Math.hypot(x - f.x, y - f.y); if (far < least && shoreSides(x, y).length) { least = far; best = { x, y }; } } return best; }; // no sea there any more: the closest shore
  /** Where the nth foreign ship lies off a land. An army stays further out. */
  function mooring(name, n, army) {
    const f = quayOf(name); return offshore(jettyOf(f.x, f.y), n, army);
  }
  function offshore(j, n, army) {
    const out = army ? 2.6 : 0.9, along = (n % 2 ? -1 : 1) * (1.9 + 1.1 * Math.floor(n / 2));
    const p = j.end.clone(); p.x += j.dx * out + j.dz * along; p.z += j.dz * out - j.dx * along;
    for (let i = 0; i < 200 && chart.inland(p.x, p.z) > -1.1; i++) { p.x += j.dx * 0.25; p.z += j.dz * 0.25; }
    return p;
  }
  /** Where the ships of an army put in at a land: the tile of the quay, or without one the shore closest to the town, and the way out to sea from there (dx, dz). inland: how far a spot is from the water, negative at sea; height: of the ground or the planks there; decks: the jetties, { x, z, dx, dz, length }. */
  function shoreOf(name, figures) {
    let j = null;
    if (!quays.has(name)) {
      const l = LANDS.find(l => l.name === name), middle = k => figures.reduce((n, f) => n + f[k], 0) / figures.length - HOME, mx = middle('x'), mz = middle('y'), taken = new Set(figures.filter(f => JETTY.has(f.type)).map(f => f.x + ',' + f.y)); let best = Infinity;
      for (const [x, y] of TILES.get(l)) if (shoreSides(x, y).length) {
        const to = jettyOf(x, y), score = Math.hypot(x - HOME - mx, y - HOME - mz) + (to.dz < 0 ? 5 : 0) + (taken.has(x + ',' + y) ? 3 : 0); // not behind the town, as the player looks at it
        if (score < best) { best = score; j = to; }
      }
    }
    if (!j) { const f = quayOf(name); j = jettyOf(f.x, f.y); }
    const decks = figures.filter(f => JETTY.has(f.type) && shoreSides(f.x, f.y).length).map(f => jettyOf(f.x, f.y));
    return { x: j.x, z: j.z, dx: j.dx, dz: j.dz, decks, mooring: offshore(j, 0, true), inland: (x, z) => inlandAt(j.l, x, z), height(x, z) {
      for (const k of decks) { const d = (x - k.x) * k.dx + (z - k.z) * k.dz; if (d > 0.46 && d < k.length && Math.abs((x - k.x) * k.dz - (z - k.z) * k.dx) < 0.23) return planksAt(k, d) + 0.03; }
      return Math.max(groundHeight(j.l, x, z), SEA - 0.05);
    } };
  }
  /** During a battle: { army, ships, clear }. army: the id of the one that is on land and not at sea now, see setTraffic(); ships: [{ x, z, yaw, color, size }] on the beach; clear(x, z): where no wild plants may stand. null: it is over. */
  let landing = null;
  /** A plant of the wild shore: not where ground was made or comes tomorrow, nor in the way of a battle or the map. */
  const growCoast = p => p.grow(p.built || p.wet ? 0 : p.hidden || p.trodden ? goneAt(p.land, Math.round(p.pos.x + HOME), Math.round(p.pos.z + HOME)) : 1);
  function setLanding(next) {
    landing = next;
    for (const p of coast) { const trodden = Boolean(next?.clear(p.pos.x, p.pos.z)); if (trodden !== Boolean(p.trodden)) { p.trodden = trodden; growCoast(p); } }
  }
  /** Ships of the rivals and of visitors: [{ id, kind: 'trade'|'army'|'visitor', from, to, color, leave, until }]. Traders come and go,
   *  an army is as far along as its days, a visitor sails in, stays, and leaves once it is no longer on the list. */
  function setTraffic(list = []) {
    const here = new Set(), known = name => LANDS.some(l => l.name === name);
    list.forEach((o, i) => {
      const id = o.kind + o.id; here.add(id);
      const old = guests.get(id); if (old) Object.assign(old, { leave: o.leave, until: o.until, gone: false });
      if (old && (old.to === o.to || !old.army)) return; // an army that turns for home gets a new way
      const to = known(o.to) ? o.to : 'Home', army = o.kind === 'army', open = !known(o.from);
      const n = [...guests.values()].filter(g => g.to === to && g.id !== id).length, dock = mooring(to, n, army);
      const way = lane(open ? dock : mooring(o.from, i, false), open ? null : dock);
      guests.set(id, { id, kind: o.kind, to, leave: o.leave, until: o.until, lane: way, open, color: new THREE.Color(o.color ?? '#c98f2c'), army, at: 0, size: 0, age: i * 23, bob: i * 2.3, gone: false });
      if (old) Object.assign(guests.get(id), { size: 1, at: 0.04 });
    });
    for (const g of guests.values()) if (!here.has(g.id)) g.gone = true;
  }
  let madeKey = LANDS.map(() => '').join('|'), madeBefore = new Set();
  const rise = createRise(scene, HOME);
  const sunken = createSunken(HOME, reducedMotion), touched = (l, tiles) => tiles.some(([x, y]) => Math.abs(x - HOME - l.cx) < l.hx + 9 && Math.abs(y - HOME - l.cz) < l.hz + 9);
  function takeAway(gone) {
    for (const { l, ground, tiles, plants, coast: own } of gone) {
      scene.remove(ground, ...plants); ground.geometry.dispose(); ground.material.dispose(); ground.userData.meadow.dispose(); tiles.dispose(); plants.forEach(m => m.dispose()); // the models are shared
      for (const [key, c] of cleared) if (c.b.l === l) cleared.delete(key);
      if (l.made) { const lost = new Set(own); boards.splice(boards.findIndex(b => b.l === l), 1); coast.splice(0, coast.length, ...coast.filter(p => !lost.has(p))); }
    }
  }
  /**
   * Brings the scene up to the land in use when islands of the open sea came or went, without building the rest anew: call it before setTiles(). Tells whether anything changed.
   * The land of the map itself cannot change: another map needs another page. animate: created ground that is new stays under water until raiseLand().
   */
  function syncLands(animate = false) {
    const same = LANDS.length === GEO.length && LANDS.every((l, i) => GEO[i].land === l), key = madeNames(), grown = key !== madeKey;
    if (same && !grown) return false;
    let work = null;
    if (ready) { if (same && animate && ready.key === key) { workAhead(Infinity); work = ready.work; } ready = null; } // else the night brought something else than was ordered
    if (grown) rise.finish();
    const gone = boards.filter(b => !b.l.made && !LANDS.includes(b.l.land));
    if (!work) {
      const kept = new Map(GEO.map(g => [g.land, g])), geo = LANDS.map(l => kept.get(l) ?? geoOf([l])[0]), added = geo.filter(g => !GEO.includes(g)), old = new Map(boards.map(b => [b.l.land, b])), before = MADE;
      takeAway(gone); GEO.splice(0, GEO.length, ...geo); if (grown) MADE = madeGeo();
      boards.splice(0, boards.length, ...GEO.map(l => { if (old.has(l.land)) return old.get(l.land); const b = lay(l); coast.push(...b.coast); return b; }), ...boards.filter(b => b.l.made));
      work = atOnce(workOut({ before, added, grown, animate, afresh: gone.length > 0 }));
    }
    const { board, into, shores, changed, added, rises, calm } = work;
    if (grown) {
      takeAway(boards.filter(b => b.l.made)); madeKey = key; MADE = work.made; madeBefore = new Set(MADE?.tiles.map(String));
      if (board) { scene.add(...into.children.slice()); boards.push(board); coast.push(...board.coast); }
      for (const [b, geometry] of shores) { b.ground.geometry.dispose(); b.ground.geometry = geometry; } // their wild shores make way, or come back
      for (const [l, { model }] of jetties) if (touched(l, changed)) { piers.remove(model); model.traverse(o => o.geometry?.dispose()); jetties.delete(l); }
    }
    const madeCoast = new Set(boards.find(b => b.l.made)?.coast);
    for (const p of coast) { const built = Boolean(MADE) && (madeCoast.has(p) ? besideMade(p.pos.x, p.pos.z) < 0 : besideMade(p.pos.x, p.pos.z) < 0.6 || heightAt(p.land, p.pos.x, p.pos.z) < p.pos.y - 0.08); if (built !== Boolean(p.built)) { p.built = built; growCoast(p); } }
    const lost = new Set(gone.flatMap(b => b.coast)); if (lost.size) coast.splice(0, coast.length, ...coast.filter(p => !lost.has(p)));
    chart = work.chart;
    const showShore = c => { const old = charted.uShore.value; Object.entries(chartOf(c)).forEach(([k, { value }]) => { charted[k].value = value; }); if (old !== c.texture) old.dispose(); };
    if (gone.length || added.some(l => haze.userData.places.some(p => tooClose(l, p)))) { hills.remove(haze); haze.geometry.dispose(); haze.material.dispose(); hills.add(haze = farIslands()); }
    // Ships keep their way unless it leads over new land.
    EXITS = exits(); lanes.clear();
    for (const s of [...fleet, ...guests.values()]) if (s.lane?.curve.points.some((p, i) => i > 3 && i < s.lane.curve.points.length - 4 && chart.inland(p.x, p.z) > -0.9)) s.lane = lane(...s.lane.ends);
    if (rises) rise.hold(rises, () => showShore(chart));
    showShore(calm ?? chart);
    jettyKey = ''; renderer.shadowMap.needsUpdate = true;
    return true;
  }
  function lay(l, into = scene, geometry) {
    const b = layBoard(l, into, geometry), { byLand: [byTile], coast: own, meshes } = plant(into, leafy, { geo: [l], seed: 1 + (l.x + 128) * 256 + l.y + 128, models: flora });
    return Object.assign(b, { byTile, coast: own, plants: meshes });
  }
  /**
   * All that takes long about new land, step by step and without a change to the scene. MADE is the new ground already, before the old. added: islands that are new. grown: whether ground came or went. afresh: nothing of the chart can be kept.
   * board: the new ground, in a group of its own. shores: [board, geometry] of the islands around it. rises: how it climbs, see land-works.js, and calm: the chart until it is up.
   */
  function* workOut({ before, added, grown, animate, afresh }) {
    const was = madeBefore, now = new Set(MADE?.tiles.map(String)), fromSea = grown ? MADE?.tiles.filter(t => !was.has(String(t))) ?? [] : [], changed = grown ? [...fromSea, ...before?.tiles.filter(t => !now.has(String(t))) ?? []] : [];
    // No shore depends on created ground more than eight tiles away.
    const blockOf = (x, y) => ((x >> 3) + 64) * 256 + (y >> 3) + 64, blocks = new Set(changed.flatMap(([x, y]) => [-8, 0, 8].flatMap(i => [-8, 0, 8].map(j => blockOf(x + i, y + j))))), near = (x, z) => blocks.has(blockOf(Math.round(x + HOME), Math.round(z + HOME)));
    const into = new THREE.Group(), shores = [], known = afresh || changed.length > fromSea.length ? null : chart; let board = null, rises = null, calm = null;
    if (grown && MADE) { added = [...added, MADE]; const geometry = yield* shapeSteps(MADE); yield; board = lay(MADE, into, geometry); yield; }
    for (const b of boards) if (!b.l.made && touched(b.l, changed)) { shores.push([b, groundGeometry(b.l, GEO.length > 6)]); yield; }
    const next = yield* chartSteps(MADE ? [...GEO, MADE] : GEO, 4, known, added, near);
    if (animate && !reducedMotion && fromSea.length) {
      rises = yield* rise.steps(board.ground.geometry, fromSea, (x, y) => Boolean(landAt(x, y)), (x, y) => was.has(`${x},${y}`), [...board.byTile.flat(), ...board.coast]);
      // Until it is up the sea has no shore there yet: it would show as white water. Nor has older ground a beach where the new ground is still below.
      const isNew = (x, y) => isMade(x, y) && !was.has(`${x},${y}`), bare = r => [-1, 0, 1].some(dx => [-1, 0, 1].some(dy => isNew(r.x + HOME + dx, r.z + HOME + dy))) ? { ...r, wide: 0.1 } : r;
      calm = yield* chartSteps(before ? [...GEO, { ...before, has: (x, y) => Boolean(landAt(x, y)) && !isNew(x, y), blocks: before.blocks.map(b => ({ ...b, rim: b.rim.map(bare) })) }] : GEO, 4, known, added, near);
    }
    return { made: MADE, board, into, shores, changed, added, chart: next, rises, calm };
  }
  let ready = null; // { tiles, key, steps, made, work }
  /** Works out the land of tomorrow for so many milliseconds. To the rest of the world nothing has changed meanwhile. */
  function workAhead(ms) {
    const until = performance.now() + ms, today = MADE; ahead = ready.tiles;
    try {
      if (!ready.steps) { ready.key = madeNames(); MADE = ready.made = madeGeo(); ready.steps = workOut({ before: today, added: [], grown: true, animate: true }); }
      MADE = ready.made;
      while (!ready.work && performance.now() < until) { const { done, value } = ready.steps.next(); if (done) ready.work = value; }
    } finally { MADE = today; ahead = null; }
  }
  const seaAt = new THREE.Vector3(), heading = new THREE.Vector3();
  let afloat = 0;
  function float(t, x, z, yaw, size, bob, color, army) {
    if (size < 0.01 || afloat === MOST) return;
    m4.compose(at.set(x, SEA + 0.05 + Math.sin(t * 1.1 + bob) * 0.025, z), quat.setFromEuler(turn.set(Math.sin(t * 0.9 + bob) * 0.035, yaw, Math.sin(t * 1.2 + bob) * 0.045, 'YXZ')), one.setScalar(size)); turn.order = 'XYZ';
    for (let i = 0; i < shipMeshes.length; i++) shipMeshes[i].setMatrixAt(afloat, m5.multiplyMatrices(m4, shipParts[i].matrixWorld));
    sails.setXYZW(afloat++, color.r, color.g, color.b, army ? 1 : 0);
  }
  /** There and back again for ever, with a rest at both ends. Leaves the spot in seaAt and returns the heading. */
  function shuttle(s, REST) {
    const trip = s.lane.length / KNOTS, leg = trip + REST, k = s.age % (leg * 2), home = k < leg, at = home ? k : k - leg, u = clamp(at / trip, 0, 1), e = u * u * (3 - 2 * u);
    s.lane.curve.getPointAt(home ? e : 1 - e, seaAt); s.lane.curve.getTangentAt(home ? e : 1 - e, heading);
    // Turn round at the quay before setting off again.
    return Math.atan2(heading.x, heading.z) + (home ? 0 : Math.PI) + (u === 1 ? Math.PI * smooth(1.5, REST, at - trip) : 0);
  }
  function moveFleet(t, dt) {
    afloat = 0; life.begin(look.x, look.z);
    for (const s of fleet) {
      s.age += dt;
      let yaw = s.yaw, size = 0.95; seaAt.copy(s.dock);
      if (s.back) yaw = shuttle(s, 5);
      else if (s.lane) {
        const u = clamp(s.age * KNOTS / s.lane.length, 0, 1), k = clamp(u * u * (2 - u), 0, 1);
        s.lane.curve.getPointAt(k, seaAt); s.lane.curve.getTangentAt(k, heading);
        yaw = Math.atan2(heading.x, heading.z); size *= 1 - smooth(0.8, 1, k);
      }
      float(t, seaAt.x, seaAt.z, yaw, size, s.bob, CREAM, false); life.sail(s, seaAt.x, seaAt.z, yaw, size, dt);
    }
    for (const s of landing?.ships ?? []) float(t, s.x, s.z, s.yaw, s.size, s.x, s.color, true);
    for (const g of guests.values()) {
      if (landing && g.id === landing.army) { if (g.gone) guests.delete(g.id); continue; }
      g.age += dt; g.size = clamp(g.size + (g.gone && (g.kind !== 'visitor' || g.at < 0.02) ? -dt : dt), 0, 1);
      if (g.gone && g.size === 0) { guests.delete(g.id); continue; }
      let yaw;
      if (g.kind === 'trade') yaw = shuttle(g, 7);
      else {
        const goal = g.gone ? (g.army ? g.at : 0) : g.army ? clamp((today - g.leave + 0.4) / Math.max(g.until - g.leave, 1), 0.08, 0.94) : 1;
        // Overnight an army covers a day's way: it hurries after its goal, then drifts.
        const pace = (g.army ? 2.4 : 1.6) * KNOTS * clamp(Math.abs(goal - g.at) * g.lane.length / 2, 0, 1) * dt / g.lane.length;
        g.at = goal > g.at ? Math.min(goal, g.at + pace) : Math.max(goal, g.at - pace);
        // A lane to the horizon starts at the quay, so it is sailed backwards.
        const k = g.open ? 1 - g.at : g.at, back = g.open !== (g.gone && !g.army);
        g.lane.curve.getPointAt(k, seaAt); g.lane.curve.getTangentAt(k, heading); yaw = Math.atan2(heading.x, heading.z) + (back ? Math.PI : 0);
        if (g.open) g.show = smooth(0, 0.15, g.at);
      }
      const size = 0.95 * smooth(0, 1, g.size) * (g.show ?? 1);
      if (!g.army) { float(t, seaAt.x, seaAt.z, yaw, size, g.bob, g.color, false); life.sail(g, seaAt.x, seaAt.z, yaw, size, dt); continue; }
      // An army comes in a wedge of three.
      const fx = Math.sin(yaw), fz = Math.cos(yaw), { x, z } = seaAt; life.sail(g, x, z, yaw, size * 1.15, dt);
      for (let i = 0; i < 3; i++) { const side = i === 1 ? 0.8 : i === 2 ? -0.8 : 0, behind = i ? 0.95 : 0; float(t, x - fx * behind + fz * side, z - fz * behind - fx * side, yaw, size * (i ? 0.95 : 1.15), g.bob + i * 1.3, g.color, true); }
    }
    for (const m of shipMeshes) { m.count = afloat; m.instanceMatrix.needsUpdate = true; }
    sails.needsUpdate = true;
    lights.emissiveIntensity = glow.emissiveIntensity;
  }

  // ---------- picture ----------
  const picture = createPicture(renderer, scene, camera);
  // On slow graphics the picture is drawn at a lower resolution; the interface stays sharp.
  let quality = 1, saving = false, wide = 4, high = 4, frames = 0, since = 0;
  function resize(width, height) {
    wide = width; high = height; frames = 0;
    // At most about three million pixels, whatever the screen claims; far fewer where they would warm somebody's hand.
    const ratio = quality * (saving ? 0.75 : 1) * Math.min(renderer.getPixelRatio(), HANDHELD ? 1.5 : small ? 1.75 : 2, Math.sqrt((HANDHELD ? 1.6e6 : 3e6) / Math.max(width * height, 1)));
    picture.resize(width * ratio, height * ratio);
    dots.uniforms.uScale.value = ratio * height / 900;
    stars.material.uniforms.uScale.value = Math.max(1, ratio); flies.material.uniforms.uScale.value = air.material.uniforms.uScale.value = ratio * height / 900;
  }
  const view = renderer.getSize(new THREE.Vector2()); resize(view.x, view.y);

  // ---------- time of day ----------
  const now = {}; for (const c of COLORS) now[c] = new THREE.Color();
  const sunAt = new THREE.Vector3(), restSun = direction(SUN[0][1], SUN[0][2]);
  const look = new THREE.Vector3(), focus = new THREE.Vector3(), toSun = new THREE.Vector3(), right = new THREE.Vector3(), above = new THREE.Vector3();
  /** Home has the shadow map to itself; near the islands it moves along, in whole texels so that edges do not crawl. */
  let taken = 1; // see takeIn()
  function follow(x, z) {
    look.set(x, 0, z);
    const texel = SHADOW_SPAN * taken / lamp.shadow.mapSize.x, whole = (v, n) => n.multiplyScalar(Math.round(v / texel) * texel);
    toSun.copy(lamp.position).sub(lamp.target.position).normalize();
    right.set(toSun.z, 0, -toSun.x).normalize(); above.crossVectors(toSun, right);
    focus.copy(look); if (taken === 1) focus.multiplyScalar(smooth(7, 16, look.length()));
    const u = focus.dot(right), v = focus.dot(above);
    lamp.target.position.copy(toSun).multiplyScalar(focus.dot(toSun)).add(whole(u, right)).add(whole(v, above));
    lamp.position.copy(toSun).multiplyScalar(SUN_FAR * taken).add(lamp.target.position);
  }
  function aimLight(dir) {
    lamp.position.copy(dir).multiplyScalar(SUN_FAR * taken).add(lamp.target.position);
    const h = clamp(dir.y, 0.1, 0.99), slope = Math.sqrt(1 - h * h) / h;
    lamp.shadow.radius = Math.max(slope, 1) * 1.25; // how fast depth changes across the blur: the filter's bias
  }
  // ---------- seasons ----------
  const TINTED = [['light', 3], ['sky', 6], ['zenith', 9], ['horizon', 12]], TURN = 1.8;
  const year = [...YEAR.summer]; let yearFrom = null, yearTo = YEAR.summer, yearAge = 0, moment = 0, mildness = 1, places = null, placesKey = ''; // places: see findPlaces
  const inAir = [0, 0, 0];
  const smokes = () => { smoke.visible = !reducedMotion && (steaming || year[2] > 0.02 || Boolean(places?.snow)); };
  function dressWorld(k) {
    for (let i = 0; i < year.length; i++) year[i] = yearFrom ? THREE.MathUtils.lerp(yearFrom[i], yearTo[i], k) : yearTo[i];
    LOOK.uSpring.value = year[0]; LOOK.uAutumn.value = year[1]; LOOK.uSnow.value = year[2]; uSea.value.fromArray(year, 15);
    paintPlaces(k); smokes();
  }
  /** What is in the air belongs to the place under the view. */
  function fillAir(x, z, dt) {
    const at = places ? 4 * (Math.round(clamp(z + HOME + PLACES / 2, 0, PLACES - 1)) * PLACES + Math.round(clamp(x + HOME + PLACES / 2, 0, PLACES - 1))) : -1, own = i => places ? places.data[at + i] / 255 : 0, { uniforms: u } = air.material;
    ['uSpring', 'uAutumn', 'uSnow'].forEach((k, i) => { const want = year[i] * (1 - own(3)) + own(i); inAir[i] += (want - inAir[i]) * (Math.abs(want - inAir[i]) < 0.004 ? 1 : 1 - Math.exp(-4 * dt)); u[k].value = inAir[i]; });
    air.visible = !reducedMotion && Math.max(...inAir) > 0.02;
  }
  /** Finds the places whose season is not that of the calendar, or was not until now, so that they too turn from one look to the next: the grass of a warm island must not see a moment of snow. ownOf(land) tells the id of a season, or null. */
  function findPlaces(id, ownOf) {
    const list = LANDS.map(land => ({ land, own: ownOf(land), old: places?.list.find(p => p.land === land) })).filter(p => p.own || p.old), R = 4;
    places?.texture.dispose(); places = null; LOOK.uPlaces.value = NOWHERE;
    if (!list.length) return;
    const data = new Uint8Array(PLACES * PLACES * 4), much = new Float32Array(PLACES * PLACES), whose = new Map();
    for (const p of list) {
      p.from = p.old?.looks ?? year.slice(0, 3); p.to = YEAR[p.own ?? id].slice(0, 3); p.looks = p.from; p.spots = [];
      for (const [x, y] of p.land.tiles) for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
        const a = isMade(x + i, y + j) ? 1 - smooth(0.4, 1.9, Math.hypot(i, j)) : 1 - smooth(2.2, 3.8, Math.hypot(i, j)), k = (y + j + PLACES / 2) * PLACES + x + i + PLACES / 2;
        if (a > much[k]) { much[k] = a; whose.set(k, p); }
      }
    }
    for (const [k, p] of whose) p.spots.push(k);
    places = { data, much, list, texture: placesTexture(data), snow: list.some(p => p.from[2] || p.to[2]) }; LOOK.uPlaces.value = places.texture;
  }
  /** Paints them. k: how far they are on their way to the new season. */
  function paintPlaces(k) {
    if (!places) return;
    const { data, much, list, texture } = places;
    for (const p of list) {
      p.looks = p.to.map((v, i) => THREE.MathUtils.lerp(p.from[i], v, k)); const all = [...p.looks, 1];
      for (const at of p.spots) for (let i = 0; i < 4; i++) data[at * 4 + i] = Math.round(all[i] * much[at] * 255);
    }
    texture.needsUpdate = true;
  }
  /** id: spring, summer, autumn or winter. animate: let it change over a second or two. ownOf: the season of a land that has its own, see Kingdom.ownSeason. */
  function setSeason(id, animate = false, ownOf = () => null) {
    const key = LANDS.map(l => [l, ownOf(l)]).filter(([, own]) => own).map(([l, own]) => `${l.name} ${l.x},${l.y} ${own}`).join();
    if (yearTo === YEAR[id] && key === placesKey) return; // the calendar alone never makes work here
    if (key || placesKey) findPlaces(id, ownOf);
    placesKey = key;
    yearTo = YEAR[id]; yearFrom = animate && !reducedMotion ? [...year] : null; yearAge = 0;
    if (!yearFrom) { dressWorld(1); setTime(moment, mildness); renderer.shadowMap.needsUpdate = true; }
  }

  /** What the weather is: { id, severity } as the game says. animate: let it come over a second or two. */
  function setWeather(w, animate = false) {
    weather.set(w, animate && !reducedMotion);
    if (!animate || reducedMotion) setTime(moment, mildness);
  }
  const then = {}, aim = [0, 0], aimThen = [0, 0]; for (const c of COLORS) then[c] = new THREE.Color(); // aim: where the sun is, by azimuth and height
  function lightAt(p, into, sun) {
    const [a, b, k] = track(KEYS, p, key => key.at), [s, e, j] = track(SUN, p, key => key[0]);
    for (const c of COLORS) into[c].lerpColors(a[c], b[c], k);
    for (const n of NUMBERS) into[n] = THREE.MathUtils.lerp(a[n], b[n], k);
    sun[0] = THREE.MathUtils.lerp(s[1], e[1], j); sun[1] = THREE.MathUtils.lerp(s[2], e[2], j);
  }
  // The day: from the low sun of the morning over the afternoon to the evening, where it waits for the night. Some mornings are misty.
  let hour = null, early = null; // hour: how far the day has gone, 0 to 1, null: the light stands still; early: the moment of the morning when the next evening began
  const momentOf = h => { if (h === null) return 0; const k = h / NOON; return h < NOON ? DAWN + (1 - DAWN) * k * (1.6 - 0.6 * k) : DUSK * ((h - NOON) / (1 - NOON)) ** 1.5; };
  /** The night comes, by itself or because the town rests. In the morning it has to begin with the light there is, not with that of the afternoon. */
  const leaveDay = () => { const m = momentOf(hour); early = m > 0.5 ? m : null; return early ? 0 : m; };
  const mist = { much: 0, now: 0, age: 0, left: 1, lifted: false }, steam = noSteam(); // much: of this morning, now: at this moment; left: goes to 0 once it is lifted
  function moveMist(dt) {
    if (!night) mist.age += dt;
    if (mist.lifted) mist.left = Math.max(0, mist.left - dt / 0.7);
    // It comes with the first light; what is left of it when evening falls goes quickly.
    mist.now = night && moment < 0.6 ? Math.max(0, mist.now - dt) : mist.much * (night ? smooth(0.66, DAWN, moment) : 1 - smooth(...MISTY, mist.age)) * mist.left;
    LOOK.uMist.value = 0.78 * mist.now * (1 - 0.4 * wild) * (1 - standing); // thinner from high up, where much more sea is in view
    LOOK.uMistTone.value.copy(now.horizon).lerp(WHITE, 0.6 * (1 - now.night)).multiplyScalar(1 - 0.35 * now.night);
    if (!reducedMotion) { LOOK.uMistAt.value.x += dt * 0.021; LOOK.uMistAt.value.y += dt * 0.009; }
    // Around hot springs there is always some.
    LOOK.uSteam.value = steam; let i = 0; for (const s of steam) s.w = 0;
    for (const l of GEO) if (l.kind === 'springs' && i < steam.length) steam[i++].set(l.cx, l.cz, Math.max(l.hx, l.hz) + 3, 0.42 * (1 - goneOf(l.land)));
  }
  /** p: 0..1 through one night. mild: how much of it to show (reduced motion dims without moving the sun). */
  let posing = false; // for a portrait, in fair weather
  function setTime(p, mild = 1) {
    moment = p; mildness = mild;
    lightAt(p, now, aim);
    if (early !== null && p < KEYS[1].at && !posing) {
      const k = 1 - smooth(0, KEYS[1].at, p); lightAt(early, then, aimThen); for (const c of COLORS) now[c].lerp(then[c], k); for (const n of NUMBERS) now[n] += (then[n] - now[n]) * k; aim.forEach((v, i) => { aim[i] = v + (aimThen[i] - v) * k; });
    }
    for (const c of COLORS) now[c].lerp(KEYS[0][c], 1 - mild);
    for (const n of NUMBERS) now[n] = THREE.MathUtils.lerp(KEYS[0][n], now[n], mild);
    // By day the season colours light and sky; at night only a little of it is left.
    const strong = 1 - now.night * 0.7;
    for (const [c, i] of TINTED) { const v = now[c]; v.setRGB(v.r * (1 + (year[i] - 1) * strong), v.g * (1 + (year[i + 1] - 1) * strong), v.b * (1 + (year[i + 2] - 1) * strong)); }
    const glare = 1 - 0.3 * year[2] * now.night; now.power *= glare; now.fill *= glare; // snow under the moon is bright enough
    if (!posing) weather.grade(now);
    direction(aim[0], aim[1], sunAt);
    if (mild < 1) sunAt.copy(restSun);
    aimLight(mild === 1 && p > 0.32 && p < 0.70 ? MOON : sunAt);
    lamp.color.copy(now.light); lamp.intensity = now.power;
    fill.color.copy(now.sky); fill.groundColor.copy(now.earth); fill.intensity = now.fill;
    scene.environmentIntensity = now.env; scene.fog.color.copy(now.horizon); renderer.toneMappingExposure = now.exposure;
    skyUniforms.uZenith.value.copy(now.zenith); skyUniforms.uHorizon.value.copy(now.horizon); skyUniforms.uGlow.value.copy(now.glow);
    skyUniforms.uSun.value.copy(sunAt); skyUniforms.uNight.value = now.night; flies.visible = stars.visible = now.night > 0.02;
    cloudy.emissiveIntensity = 0.5 * (1 - now.night * 0.88);
    picture.glow.strength = 0.16 + now.night * 0.15; picture.glow.threshold = 1.15 - now.night * 0.35;
    setNight(now.night);
  }
  dressWorld(1); setTime(0);

  let night = null, started = 0, sunset = 0; // sunset: the moment the night began with
  const nightLength = (reducedMotion ? NIGHT_SECONDS_REDUCED : NIGHT_SECONDS) * 1000;
  function playNight() {
    if (night) return night;
    sunset = leaveDay(); Object.assign(mist, { much: 0, age: 0, left: 1, lifted: false }); started = performance.now();
    // A timer ends the night, so a hidden tab that draws no frames still gets its morning.
    night = new Promise(done => setTimeout(() => { night = early = null; hour = reducedMotion ? null : 0; setTime(momentOf(hour)); renderer.shadowMap.needsUpdate = true; done(); }, nightLength));
    return night;
  }

  // ---------- tiles ----------
  let changing = false, first = true;
  function showTile(b, i) {
    const x = b.l.x + i % b.l.w, y = b.l.y + Math.floor(i / b.l.w), gone = wild && goneAt(b.l, x, y), back = gone && wildOn(gone, x, y), trodden = b.shown[i] * (1 - back);
    b.data[i * 4] = Math.round(trodden * 255); b.tiles.needsUpdate = true;
    const k = cleared.has(i + b.l.name) ? 0 : 1 - smooth(0, 0.6, b.stands.has(i) ? b.shown[i] : trodden);
    const tufts = cleared.has(i + b.l.name) || b.used[i] ? 0 : 0.8 * b.shown[i]; // grass on ground that nobody uses
    b.byTile[i].forEach((p, j) => p.grow(p.low && j % 2 === 0 ? Math.max(k, tufts) : k));
  }
  /** While the player builds: lines between the tiles of these LANDS, and no wild plants on the tiles of the plan. */
  const cleared = new Map(); // tile and land -> { b, i, kept }: kept until the ground there is trodden, or the plan is given up
  function showLand(lands, tiles = []) {
    for (const b of boards) b.lined = b.l.made ? Math.min(1, lands.length) : lands.some(l => l.name === b.l.name) ? 1 : 0;
    for (const c of cleared.values()) c.kept = false;
    for (const { x, y } of tiles) {
      const b = isMade(x, y) ? boards.find(({ l }) => l.made) : boards.find(({ l }) => l.name === landAt(x, y)?.name); if (!b) continue;
      const i = (y - b.l.y) * b.l.w + x - b.l.x, key = i + b.l.name;
      if (cleared.has(key)) cleared.get(key).kept = true; else { cleared.set(key, { b, i, kept: true }); showTile(b, i); }
    }
  }
  /** kingdoms: everybody whose land is raked and lit, the player first. sights: what else stands on the land, as [{ x, y, w, h, lit, tiles }]. */
  function setTiles(game, kingdoms = [game], sights = []) {
    today = game.day; const under = new Set(sights.flatMap(o => o.tiles.map(String)));
    const lamps = kingdoms.flatMap(k => k.figures.filter(f => !UNLIT.has(f.type)));
    const full = new Map(); // tile -> what stands there, as tileMap() counts it
    for (const k of kingdoms) for (const f of k.figures) { const [w, h] = spanOf(f), much = GREEN.has(f.type) ? 128 : 255; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) full.set(f.x + i + ',' + (f.y + j), much); }
    for (const t of under) full.set(t, 255);
    for (const b of boards) {
      const { l, data, shown, wanted, wait } = b, lit = lamps.filter(f => MADE ? f.x > l.x - 7 && f.y > l.y - 7 && f.x < l.x + l.w + 3 && f.y < l.y + l.h + 3 : landAt(f.x, f.y).name === l.name).map(f => [f.x, f.y, ...spanOf(f)]).concat(sights.filter(o => o.lit && landAt(o.x, o.y) === l.land).map(o => [o.x, o.y, o.w, o.h]));
      for (let i = 0; i < shown.length; i++) {
        const tx = i % l.w, ty = Math.floor(i / l.w), x = l.x + tx, y = l.y + ty; if (l.made && !l.has(x, y)) continue;
        const want = kingdoms.some(k => k.isAvailable(x, y)) || under.has(x + ',' + y) ? 1 : 0;
        data[i * 4 + 1] = 255 * Math.min(1, lit.reduce((sum, [fx, fy, w, h]) => { const d = Math.max(fx - x, 0, x - fx - w + 1) ** 2 + Math.max(fy - y, 0, y - fy - h + 1) ** 2; return d > 9 ? sum : sum + 0.75 * Math.exp(-d * 1.3); }, 0));
        const used = full.get(x + ',' + y) ?? 0; if (used !== b.used[i]) { b.used[i] = data[i * 4 + 3] = used; if (want === wanted[i]) showTile(b, i); }
        if (want === wanted[i]) continue;
        wanted[i] = want; wait[i] = ((tx * 7 + ty * 13) % 5) * 0.05; changing = true;
        if (first || reducedMotion) { shown[i] = want; showTile(b, i); }
      }
      b.tiles.needsUpdate = true;
    }
    setShore(game, kingdoms, !first);
    first = false;
  }

  // ---------- each frame ----------
  const flat = new THREE.Vector3(), one = new THREE.Vector3(), at = new THREE.Vector3(), turn = new THREE.Euler(), quat = new THREE.Quaternion(), m4 = new THREE.Matrix4(), m5 = new THREE.Matrix4();
  /** x, z: the spot on the ground the player looks at. */
  function update(t, dt, x = 0, z = 0) {
    follow(x, z);
    const calm = reducedMotion ? 0.3 : 1; t *= calm; time.value = t;
    if (night) { const p = clamp((performance.now() - started) / nightLength, 0, 1); if (reducedMotion) setTime(0.5, Math.sin(p * Math.PI) * 0.6); else setTime(sunset + (DAWN - sunset) * p); }
    moveMist(dt);
    if (yearFrom) {
      yearAge = Math.min(1, yearAge + dt / TURN); dressWorld(smooth(0, 1, yearAge));
      if (yearAge === 1) { yearFrom = null; if (places && !placesKey) { places.texture.dispose(); places = null; LOOK.uPlaces.value = NOWHERE; } } // all go with the calendar again
      setTime(moment, mildness);
    }
    drift += dt * (reducedMotion ? 0.3 : 1) * weather.hurry();
    const fx = weather.update(t, dt, x, z);
    if (!night && !yearFrom && (fx.moved || fx.changed && !fx.flash)) setTime(moment, mildness); // the weather changes the light slowly; lightning only for a moment
    if (fx.flash > 0) { // lightning: the whole sky lights up
      const f = fx.flash; fill.intensity = now.fill + f * 2.4; renderer.toneMappingExposure = now.exposure * (1 + 0.3 * f); scene.environmentIntensity = now.env + 0.6 * f;
      skyUniforms.uHorizon.value.copy(now.horizon).lerp(WHITE, 0.5 * f);
    }
    if (ready && !ready.work) workAhead(8);
    sunken.update(dt); if (rise.update(dt)) renderer.shadowMap.needsUpdate = true;
    for (const b of boards) if (b.grid.value !== b.lined) b.grid.value = b.lined > b.grid.value ? Math.min(1, b.grid.value + dt * 5) : Math.max(0, b.grid.value - dt * 5);
    for (const [key, { b, i, kept }] of cleared) if (!kept && b.shown[i] === b.wanted[i]) { cleared.delete(key); showTile(b, i); }
    if (changing) {
      changing = false;
      for (const b of boards) for (let i = 0; i < b.shown.length; i++) {
        const { shown, wanted, wait } = b;
        if (shown[i] === wanted[i]) continue;
        changing = true;
        if ((wait[i] -= dt) > 0) continue;
        shown[i] = wanted[i] > shown[i] ? Math.min(1, shown[i] + dt / 0.55) : Math.max(0, shown[i] - dt / 0.55);
        showTile(b, i);
      }
    }
    sea.position.set(x, SEA + Math.sin(t * 0.9) * 0.018, z); air.material.uniforms.uCentre.value.set(x, z); fillAir(x, z, dt);

    clouds.forEach((c, i) => {
      const a = c.a + drift * c.pace; at.set(c.x + Math.sin(a) * c.r, c.y, c.z + Math.cos(a) * c.r);
      // Where the line from the eye through the cloud meets the ground.
      let hides = wild > 0; flat.copy(at).sub(camera.position);
      if (flat.y < -0.01) { const k = -camera.position.y / flat.y; hides = k > 1 && Math.hypot(camera.position.x + flat.x * k - look.x, camera.position.z + flat.z * k - look.z) < 15; }
      if (at.distanceTo(camera.position) < 7) hides = true;
      c.show = clamp(c.show + (hides ? -dt : dt) * 2.2, 0.0001, 1);
      const k = c.size * smooth(0, 1, c.show) + 1e-4, mesh = cloudMeshes[i % 3];
      m4.compose(at, quat.setFromEuler(turn.set(0, a, 0)), one.setScalar(k)).multiply(mesh.userData.local);
      mesh.setMatrixAt(Math.floor(i / 3), m4); mesh.instanceMatrix.needsUpdate = true;
    });
    birds.forEach((b, i) => {
      const a = b.a + t * b.pace, dir = Math.sign(b.pace);
      model.userData.tick?.(t * 0.55 + i * 0.37, dt); model.updateMatrixWorld(true);
      at.set(Math.sin(a) * b.r, b.y + Math.sin(t * 0.5 + i) * 0.3, Math.cos(a) * b.r);
      m4.compose(at, quat.setFromEuler(turn.set(0, a + dir * Math.PI / 2, -dir * 0.3, 'YXZ')), one.setScalar(1.7 * (1 - wild) + 1e-4)); turn.order = 'XYZ';
      birdMeshes.forEach((m, j) => { m.setMatrixAt(i, m5.multiplyMatrices(m4, birdParts[j].matrixWorld)); m.instanceMatrix.needsUpdate = true; });
    });
    const s = 0.7 - t * 0.03; boat.position.set(4 + Math.sin(s) * 9, SEA - 0.1 + Math.sin(t * 1.1) * 0.03, 17.5 + Math.cos(s) * 3); boat.visible = !MADE || chart.inland(boat.position.x, boat.position.z) < -0.4;
    boat.rotation.set(Math.sin(t * 0.8) * 0.06, Math.atan2(-Math.cos(s) * 9, Math.sin(s) * 3) - Math.PI / 2, Math.sin(t * 1.1 + 1) * 0.05);
    moveFleet(t, dt); life.update(t, dt, { chart, on: wild === 0, calm: weather.look.rain < 0.1 && weather.look.gust < 0.6 });
    moveVeils(t, dt);
  }

  // A lower resolution is a last resort: it has to help, it has a floor, and it is taken back when things run well.
  const LOWEST = 0.7, reached = new Map(); // pace -> the speed it gets at best, where fewer pixels did not help
  let pace = 60, shadowAt = 0, drawn = 0, trial = null, slowAt = 0, slowPace = 0, patience = 30000;
  const setQuality = q => { quality = q; resize(wide, high); };
  function watchSpeed(rate) {
    if (saving) return; // already drawn with fewer pixels
    const now = performance.now(), hoped = Math.min(60, rate), paused = now - drawn > 250;
    drawn = now;
    if (frames === 0 || hoped !== pace || paused) { frames = 1; since = now; pace = hoped; return; } // just started, another pace, or nothing was drawn for a while
    if (frames++ < 120) return;
    const fps = 120000 / (now - since);
    frames = 0;
    if (trial) {
      if (trial.pace !== pace) return;
      const { fps: before, quality: sharper } = trial; trial = null;
      if (fps < before * 1.08) { reached.set(pace, fps); setQuality(sharper); return; } // something else holds it back, such as a phone's low power mode
    }
    if (fps > (reached.get(pace) ?? pace) * 1.15) reached.delete(pace); // whatever held it back is gone
    if (fps < (reached.get(pace) ?? pace) * 0.87) {
      slowAt = now; slowPace = pace;
      if (quality * 0.85 > LOWEST) { trial = { pace, fps, quality }; setQuality(quality * 0.85); }
    } else if (quality < 1 && pace >= slowPace && now - slowAt > patience) { patience *= 2; slowAt = now; setQuality(Math.min(1, quality / 0.85)); } // each new try waits longer
  }
  /**
   * The map shows the islands alone, as they were before anybody came. of(land): how far each is on the way there, 0 to 1. k: how far most of them are, last: how far the one is whose town stays the longest.
   * The caller lets the figures recede() alike.
   */
  function setMapped(of, k, last) {
    goneOf = of; wild = k; standing = last;
    for (const b of boards) {
      const gone = b.l.made ? last : of(b.l.land); b.town.value = 1 - smooth(0, 0.5, gone);
      if (!b.l.made && gone === b.gone) continue;
      b.gone = gone; for (let i = 0; i < b.shown.length; i++) if (b.shown[i] > 0) showTile(b, i);
    }
    for (const p of coast) if (p.hidden && !p.built && !p.wet) growCoast(p);
    sinkPiers();
    const rise = smooth(0.5, 1, of(LANDS[0])); houses.forEach(p => p.grow(rise)); marks.forEach(m => { m.visible = rise > 0; });
    hills.position.y = -7 * smooth(0, 1, k); aloft.visible = k < 0.2; nearby.visible = k < 1;
    // Half way, while everything changes, the shadows go over to more of the land around, or back to the town.
    const next = k < 0.5 ? 1 : last < 0.5 ? AROUND : WIDE;
    if (next !== taken) { taken = next; takeIn(lamp, taken); follow(look.x, look.z); }
    renderer.shadowMap.needsUpdate = true;
  }
  /** Battery saver: fewer pixels and slower shadows. The caller also draws fewer pictures. */
  function setSaving(on) { saving = on; trial = null; setQuality(1); }
  /** rate: how many pictures a second the caller means to draw. */
  function render(rate = 60) {
    watchSpeed(rate);
    sky.position.copy(camera.position);
    // Seen from high up nothing is close by: a farther near plane tells apart surfaces that almost touch. Buildings stay below 3.5, and clouds fade out within 7.
    // Higher up, over the map, the haze and the edge of the sea move away as well.
    const high = Math.max(1, camera.position.y / 26), near = clamp((camera.position.y - 3.5) * 0.6, 0.5, 4 * high);
    if (near !== camera.near) { camera.near = near; camera.far = 260 * high; camera.updateProjectionMatrix(); }
    const [thin, thick] = weather.fogOf().map(f => f + (1 - f) * wild); // no weather on the map: every island can be read
    scene.fog.near = 48 * thin * high; scene.fog.far = 150 * thick * high; sea.scale.set(high, 1, high);
    // Figures move slowly, so their shadows need fewer pictures than they do; at night the light itself moves.
    const now = performance.now();
    if (now - shadowAt > 1000 / ((HANDHELD || saving) && !night ? 15 : 60) - 2) { shadowAt = now; renderer.shadowMap.needsUpdate = true; }
    picture.render();
  }
  /** Draws one hidden day and night so that every shader is ready before play. */
  function warmUp() {
    const flying = air.visible, smoking = smoke.visible; air.visible = smoke.visible = true; life.warm();
    for (const p of [0.5, 0]) { setTime(p); renderer.shadowMap.needsUpdate = true; sky.position.copy(camera.position); picture.render(); }
    air.visible = flying; smoke.visible = smoking;
  }
  // ---------- pictures of other land ----------
  /**
   * Land as nobody has settled it yet, seen from the air, as a small picture on a canvas of its own. lands: as in lands.js, home first; islands of the open sea too, or one of them alone, see landOf(). season: as for setSeason.
   * It is drawn over the view, so the caller has to draw the kingdom again at once. Everything made for it is let go.
   */
  function portrait(lands, season, width, height) {
    const made = MADE; MADE = null; // that is ground of the kingdom in play
    const geo = geoOf(lands), map = drawChart(geo, 2), view = new THREE.Scene(), eye = new THREE.PerspectiveCamera(24, width / height, 5, 400), out = document.createElement('canvas');
    out.width = width; out.height = height;
    const kept = { yearFrom, yearTo, moment, mildness }, air = [LOOK.uDry, LOOK.uWet, LOOK.uGust, LOOK.uMist, SUNK.uSunkOn].map(u => [u, u.value]), alone = geo.length === 1;
    posing = true; for (const [u] of air) u.value = 0;
    yearFrom = null; yearTo = YEAR[season]; LOOK.uPlaces.value = NOWHERE; LOOK.uSteam.value = noSteam(); dressWorld(1); setTime(0);
    const sun = lamp.clone(), blanks = [];
    const mid = (k, half) => (Math.min(...geo.map(l => l[k] - l[half])) + Math.max(...geo.map(l => l[k] + l[half]))) / 2, middle = new THREE.Vector3(mid('cx', 'hx'), 0, mid('cz', 'hz'));
    const around = alone ? 1 : 3; takeIn(sun, around);
    sun.target.position.copy(middle); sun.position.copy(restSun).multiplyScalar(SUN_FAR * around).add(middle);
    view.fog = new THREE.Fog(scene.fog.color, 300, 900); view.environment = scene.environment; view.environmentIntensity = scene.environmentIntensity;
    for (const l of geo) {
      const { tiles } = tileMap(l); blanks.push(tiles);
      view.add(groundOf(l, true, tiles, { uTime: time, uNight: nightAmount, uGrid: { value: 0 }, uTown: { value: 1 } }));
    }
    const water = new THREE.Mesh(sea.geometry, seaMaterial({ ...chartOf(map), uSea, uTime: time })); water.position.set(middle.x, SEA, middle.z); water.receiveShadow = true; water.renderOrder = LAST.sea;
    view.add(sun, sun.target, fill.clone(), water);
    const { byLand } = plant(view, leafy, { geo, few: !alone, models: flora });
    if (!geo[0].shape) scatter(view, flatten(homesteadModel()), homestead(geo[0]), leafy, true);
    geo.forEach((l, i) => {
      for (const tile of standsOn(l)) byLand[i][tile].forEach(p => p.grow(0));
      const wide = l.kind === 'volcano' ? 0.5 : 0;
      (l.stands ?? []).forEach(([x, y], n) => scatter(view, flatten(NATIVE[STANDS[l.kind]](1, n % 4 + 1)), [{ pos: new THREE.Vector3(l.x + x + wide - HOME, 0, l.y + y + wide - HOME), turn: 0, size: 1 }], leafy, true));
    });
    // As close as every shore allows.
    const corners = geo.flatMap(l => [-1, 1].flatMap(a => [-1, 1].map(b => new THREE.Vector3(l.cx + a * (l.hx + 3 * l.margin), 0, l.cz + b * (l.hz + 3 * l.margin)))));
    for (let far = alone ? 16 : 40; far < 260; far += alone ? 1 : 2) {
      const spots = () => { eye.position.set(0, 0.68, 0.73).multiplyScalar(far).add(middle); eye.lookAt(middle); eye.updateMatrixWorld(); return corners.map(c => c.clone().project(eye)); };
      const ys = spots().map(c => c.y); middle.z -= (Math.max(...ys) + Math.min(...ys)) / 2 * far * 0.25; // the near half takes more room than the far one
      if (spots().every(c => Math.abs(c.x) < 0.94 && Math.abs(c.y) < 0.92)) break;
    }
    const print = createPicture(renderer, view, eye);
    Object.assign(print.glow, picture.glow); print.resize(width, height);
    renderer.shadowMap.needsUpdate = true; print.render();
    out.getContext('2d').drawImage(renderer.domElement, 0, 0, width, height);
    MADE = made; posing = false; for (const [u, value] of air) u.value = value;
    LOOK.uSteam.value = steam; LOOK.uPlaces.value = places?.texture ?? NOWHERE; ({ yearFrom, yearTo } = kept); dressWorld(smooth(0, 1, yearAge)); setTime(kept.moment, kept.mildness);
    const shared = new Set([sea.geometry, ...[...flora.values()].flat().map(o => o.geometry)]);
    view.traverse(o => { if (o.isMesh && !shared.has(o.geometry)) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); else if (o.isMesh) { o.material.dispose(); o.userData.meadow?.dispose(); } });
    sun.dispose(); blanks.forEach(t => t.dispose()); map.texture.dispose(); print.dispose();
    return out;
  }
  /** The unsettled or settled island around a spot of ground, or null: { name, ... } from LANDS. */
  const islandAt = (x, z) => { const own = landAt(Math.round(x + HOME), Math.round(z + HOME)); if (own) return own === LANDS[0] ? null : own; const i = GEO.findIndex((l, k) => k && survey(l, x, z).inland > -0.3); return i < 0 ? null : LANDS[i]; };
  /** Where a land lies; front: its southern edge. null for an island that came in the night and is not in the scene before the morning, see syncLands(). */
  const centreOf = land => { const l = GEO.find(l => l.land === land); return l ? { x: l.cx, z: l.cz, front: l.cz + l.hz } : null; };
  return { get night() { return now.night; },
    /** What is in the air at the spot the player looks at, each about 0 to 1: the season there, and the weather. */
    get air() { const { rain, gust, ice, rise } = weather.look; return { spring: inAir[0], autumn: inAir[1], snow: inAir[2], rain, gust, ice, rise }; }, get strikes() { return weather.strikes; },
    /** Whether new land is moving. */ get rising() { return rise.moving || sunken.moving; },
    /** The night begins, and these tiles will be land: what takes long about it is done bit by bit before every picture, so that syncLands() need not stop the game. */
    readyLand(works) { ready = works.length && !reducedMotion ? { tiles: new Map(works.map(({ x, y, land }) => [numberOf(x, y), [x, y, land]])), work: null } : null; },
    get landReady() { return !ready || Boolean(ready.work); },
    /** Lets the ground that syncLands() left under water climb out. Tells for how many seconds; 0: there is none. */
    raiseLand() { if (rise.waiting) sunken.release(); return rise.start(); },
    /** Where land comes tomorrow: it lies just under water. */
    setWorks(works, animate) {
      if (!works.length && rise.waiting) return;
      sunken.show(works, animate);
      const under = p => works.some(w => Math.hypot(Math.max(Math.abs(p.pos.x + HOME - w.x) - 0.5, 0), Math.max(Math.abs(p.pos.z + HOME - w.y) - 0.5, 0)) < 0.5);
      for (const p of coast) { const wet = works.length > 0 && under(p); if (wet !== Boolean(p.wet)) { p.wet = wet; growCoast(p); } }
    },
    islandAt, centreOf, syncLands, setTiles, setSmoke, setSeason, setWeather, showLand, setTraffic, shoreOf, setLanding, playNight, update, render, resize, setSaving, setMapped, setVeils, warmUp, portrait,
    /** How far the day has gone, 0 to 1. With reduced motion the sun stands still. */
    setHour(h) { if (night || reducedMotion) return; early = null; hour = h; const m = momentOf(h); if (m !== moment) setTime(m); },
    /** Whether a night goes by. */ get passing() { return Boolean(night); },
    /** The light of a moment of the night, see KEYS, while the town rests. The next setHour() ends it. */ setTime(p) { leaveDay(); setTime(p); },
    /** The moment of this hour of the day. */ get moment() { return momentOf(hour); },
    /** How thick the mist of the coming morning is, 0 to 1: told during the night. */ setMist(much) { mist.much = much; },
    /** Takes the mist away: the player wants to see the ground. */ liftMist() { mist.lifted = true; } };
}
