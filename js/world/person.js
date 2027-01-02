// How a person looks and moves: one model for every body, hat, hairstyle and tool, the clothes to choose from, and what the limbs do.
// Whoever lives in a town (people.js) and whoever fights over it (fighters.js) is drawn with it. Every hat, hairstyle and tool lies in
// a texture, from which the vertex shader takes what a person wears, and then it bends the limbs. So a crowd is one draw call, plus one for its shadow.
import * as THREE from 'three';
import { HANDHELD, PALETTE as P, matte, part, box, cyl, cone, ball, heartShape, group } from './kit.js';
import { misty } from './figures.js';
import { STEEL, bead, aLog, aSack, aBasket } from './models/piles.js';

const FLOATS = 24; // numbers per person

// ---------- the model ----------
const BODY = 0, HEAD = 1, ARM_L = 2, ARM_R = 3, LEG_L = 4, LEG_R = 5, TOOL = 6, DROPS = 7; // limbs
const ALWAYS = 0, HAT = 1, HAIR = 2, HOLD = 3, DRESS = 4; // what a piece belongs to
const SLOTS = ['skin', 'top', 'bottom', 'hair', 'accent']; // colours that differ from person to person
export const HATS = { none: 0, straw: 1, cap: 2, scarf: 3, wool: 4, helmet: 5, party: 6 };
export const HAIRS = { none: 0, short: 1, long: 2, bun: 3, tails: 4, beard: 5 };
export const CLOTHES = { trousers: 0, dress: 1, apron: 2, armour: 3 };
export const T = { none: 0, can: 1, pour: 2, basket: 3, log: 4, sack: 5, axe: 6, rod: 7, spear: 8, hammer: 9, hoe: 10, crate: 11, broom: 12, book: 13, sickle: 14, pick: 15, balloon: 16, mug: 17, flowers: 18, rodUp: 19, fork: 20, bow: 21 };
const HIP = 0.055, SHOULDER = 0.11, ARM_X = 0.044, HAND_Y = 0.058, NECK = 0.122, FACE = 0.165;
const STRAW = '#ecc766';

const KINDS = 5, CHOICES = 24, WIDE = 512; // belongings, most different ones of each, width of the texture

/** The model as a texture, with three texels per vertex: position and limb, normal and colour slot, colour. */
function buildPerson() {
  const pieces = new Map(), spot = new THREE.Color();
  /** Adds meshes to a limb. Coloured meshes may name a slot instead of a colour. */
  const add = (limb, belongs, id, ...meshes) => {
    const root = group(...meshes); root.updateMatrixWorld(true);
    root.traverse(m => {
      if (!m.isMesh) return;
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(), n = g.attributes.position.count;
      g.applyMatrix4(m.matrixWorld); g.deleteAttribute('uv');
      if (!m.userData.smooth) g.computeVertexNormals();
      const slot = SLOTS.indexOf(m.userData.color) + 1, { position, normal } = g.attributes, key = belongs * CHOICES + id;
      spot.set(slot ? '#ffffff' : m.userData.color);
      if (!pieces.has(key)) pieces.set(key, []);
      const out = pieces.get(key);
      for (let i = 0; i < n; i++) out.push(position.getX(i), position.getY(i), position.getZ(i), limb, normal.getX(i), normal.getY(i), normal.getZ(i), slot, spot.r, spot.g, spot.b, 0);
      g.dispose(); m.geometry.dispose();
    });
  };
  for (const [s, leg, arm] of [[1, LEG_L, ARM_L], [-1, LEG_R, ARM_R]]) {
    add(leg, ALWAYS, 0, box(0.027, 0.046, 0.03, 'bottom', [s * 0.019, 0.012, 0]), box(0.03, 0.018, 0.046, P.woodDark, [s * 0.019, 0, 0.007]));
    add(arm, ALWAYS, 0, cyl(0.013, 0.015, 0.048, 'top', [s * ARM_X, 0.064, 0], { sides: 6 }), ball(0.015, 'skin', [s * ARM_X, HAND_Y, 0], { detail: 0 }));
  }
  add(BODY, ALWAYS, 0, cyl(0.031, 0.041, 0.074, 'top', [0, 0.048, 0], { sides: 8 }));
  add(BODY, DRESS, CLOTHES.trousers, cyl(0.042, 0.042, 0.011, P.woodDark, [0, 0.054, 0], { sides: 8 }));
  add(BODY, DRESS, CLOTHES.dress, cyl(0.036, 0.06, 0.066, 'top', [0, 0.02, 0], { sides: 9 }), cyl(0.0605, 0.0625, 0.011, 'accent', [0, 0.018, 0], { sides: 9 }));
  add(BODY, DRESS, CLOTHES.apron, cyl(0.036, 0.055, 0.062, 'top', [0, 0.024, 0], { sides: 9 }), box(0.05, 0.07, 0.012, 'accent', [0, 0.028, 0.044], { rot: [-0.2, 0, 0] }));
  add(BODY, DRESS, CLOTHES.armour, box(0.046, 0.075, 0.09, 'accent', [0, 0.035, 0]), cyl(0.044, 0.044, 0.012, P.woodDark, [0, 0.056, 0], { sides: 8 }), ...[1, -1].map(s => bead(0.023, STEEL, [s * 0.04, 0.112, 0])));

  add(HEAD, ALWAYS, 0, ball(0.048, 'skin', [0, FACE, 0], { smooth: true }), bead(0.009, 'skin', [0, FACE - 0.007, 0.048]),
    ...[1, -1].map(s => ball(0.0066, '#33222a', [s * 0.0185, FACE + 0.004, 0.0445], { detail: 0 })));
  const mop = () => ball(0.052, 'hair', [0, FACE + 0.01, -0.009], { scale: [1, 0.92, 0.95] });
  add(HEAD, HAIR, HAIRS.short, mop());
  add(HEAD, HAIR, HAIRS.long, mop(), ball(0.046, 'hair', [0, FACE - 0.022, -0.022], { scale: [1, 1.05, 0.68] }));
  add(HEAD, HAIR, HAIRS.bun, mop(), ball(0.024, 'hair', [0, FACE + 0.052, -0.022], { detail: 0 }));
  add(HEAD, HAIR, HAIRS.tails, mop(), ...[1, -1].map(s => bead(0.021, 'hair', [s * 0.056, FACE - 0.006, -0.012], { scale: [0.8, 1.4, 0.8] })));
  add(HEAD, HAIR, HAIRS.beard, mop(), ball(0.032, 'hair', [0, FACE - 0.031, 0.021], { scale: [1.05, 0.95, 0.85] }));

  add(HEAD, HAT, HATS.straw, cyl(0.079, 0.083, 0.008, STRAW, [0, FACE + 0.026, -0.004], { sides: 10 }), cyl(0.036, 0.049, 0.036, STRAW, [0, FACE + 0.03, -0.004], { sides: 9 }), cyl(0.0465, 0.051, 0.012, 'accent', [0, FACE + 0.034, -0.004], { sides: 9 }));
  add(HEAD, HAT, HATS.cap, ball(0.054, 'accent', [0, FACE + 0.022, -0.006], { scale: [1, 0.72, 1] }), box(0.062, 0.009, 0.034, 'accent', [0, FACE + 0.018, 0.05]));
  add(HEAD, HAT, HATS.scarf, ball(0.056, 'accent', [0, FACE + 0.009, -0.011], { scale: [1, 0.95, 0.95] }), cone(0.02, 0.035, 'accent', [0, FACE - 0.05, -0.05], { sides: 5 }));
  add(HEAD, HAT, HATS.wool, ball(0.055, 'accent', [0, FACE + 0.026, -0.005], { scale: [1, 0.86, 1] }), cyl(0.055, 0.057, 0.02, P.cream, [0, FACE + 0.013, -0.005], { sides: 9 }), bead(0.017, P.cream, [0, FACE + 0.078, -0.005]));
  add(BODY, HAT, HATS.wool, cyl(0.041, 0.046, 0.021, 'accent', [0, 0.104, 0], { sides: 8 }), box(0.02, 0.05, 0.012, 'accent', [0.02, 0.06, 0.042]));
  add(HEAD, HAT, HATS.helmet, ball(0.056, STEEL, [0, FACE + 0.014, -0.006], { scale: [1, 0.95, 1] }), cyl(0.058, 0.061, 0.011, '#8d98a3', [0, FACE + 0.014, -0.006], { sides: 10 }), box(0.011, 0.032, 0.012, '#8d98a3', [0, FACE - 0.008, 0.05]), box(0.012, 0.03, 0.075, 'accent', [0, FACE + 0.055, -0.01]));
  add(HEAD, HAT, HATS.party, cone(0.034, 0.075, 'accent', [0, FACE + 0.038, 0], { sides: 7 }), bead(0.012, P.gold, [0, FACE + 0.115, 0]));

  // Long tools are modelled upright in the right hand; the pose tilts them.
  const X = -ARM_X, pole = (up, down = 0.03, r = 0.0062) => cyl(r, r, up + down, P.wood, [X, HAND_Y - down, 0], { sides: 5 });
  const can = () => [cyl(0.021, 0.024, 0.036, '#3f9aa3', [X, HAND_Y - 0.05, 0.012], { sides: 8 }), box(0.007, 0.018, 0.034, '#2f7f86', [X, HAND_Y - 0.016, 0.01]), box(0.009, 0.009, 0.052, '#3f9aa3', [X, HAND_Y - 0.03, 0.05], { rot: [-0.6, 0, 0] }), cyl(0.013, 0.009, 0.01, '#2f7f86', [X, HAND_Y - 0.014, 0.072], { sides: 6 })];
  add(TOOL, HOLD, T.can, ...can());
  add(TOOL, HOLD, T.pour, ...can());
  for (let i = 0; i < 5; i++) add(DROPS + i / 10, HOLD, T.pour, bead(0.008, '#8fdcf2', [X + (i % 3 - 1) * 0.011, 0, 0.128 + (i % 2) * 0.012], { scale: [0.8, 1.3, 0.8] }));
  add(BODY, HOLD, T.basket, ...aBasket([0, 0.066, 0.073]));
  add(BODY, HOLD, T.log, ...aLog([-0.072, 0.138, 0.005]));
  add(BODY, HOLD, T.sack, ...aSack([-0.012, 0.108, -0.066]));
  add(TOOL, HOLD, T.axe, pole(0.1), box(0.011, 0.034, 0.042, STEEL, [X, HAND_Y + 0.07, 0.022]));
  add(TOOL, HOLD, T.pick, pole(0.11), box(0.012, 0.014, 0.1, STEEL, [X, HAND_Y + 0.1, 0]));
  add(TOOL, HOLD, T.hammer, pole(0.06, 0.02), box(0.026, 0.026, 0.05, '#7f8a96', [X, HAND_Y + 0.05, 0]));
  add(TOOL, HOLD, T.hoe, pole(0.15, 0.06), box(0.05, 0.01, 0.03, '#7f8a96', [X, HAND_Y + 0.145, 0.012]), ...[-1, 0, 1].map(i => box(0.007, 0.009, 0.03, '#7f8a96', [X + i * 0.02, HAND_Y + 0.145, 0.034])));
  add(TOOL, HOLD, T.broom, pole(0.13, 0.08), cyl(0.028, 0.014, 0.05, STRAW, [X, HAND_Y + 0.115, 0], { sides: 6 }));
  add(TOOL, HOLD, T.fork, pole(0.14, 0.07), box(0.05, 0.007, 0.008, STEEL, [X, HAND_Y + 0.135, 0]), ...[-1, 0, 1].map(i => box(0.006, 0.05, 0.006, STEEL, [X + i * 0.021, HAND_Y + 0.14, 0])));
  // The bow is held out in the right hand, with its string towards the archer.
  add(TOOL, HOLD, T.bow, ...[[0, 0.034, 0], [1, 0.052, 0.42], [-1, 0.052, -0.42]].map(([s, long, tip]) => box(0.009, long, 0.011, P.woodDark, [X, HAND_Y - long / 2 + s * 0.04, 0.012 - Math.abs(s) * 0.011], { rot: [-tip, 0, 0] })), box(0.0025, 0.124, 0.0025, P.cream, [X, HAND_Y - 0.062, -0.012]));
  add(TOOL, HOLD, T.sickle, pole(0.02, 0.02), box(0.008, 0.012, 0.05, STEEL, [X, HAND_Y + 0.02, 0.02]), box(0.008, 0.04, 0.012, STEEL, [X, HAND_Y + 0.026, 0.046], { rot: [-0.5, 0, 0] }));
  // The line hangs straight down while the rod leans forward by 0.95.
  const tip = [X, HAND_Y + 0.27, 0], line = 0.21;
  add(TOOL, HOLD, T.rod, pole(0.27, 0.03, 0.005), part(new THREE.BoxGeometry(0.0035, line, 0.0035), P.cream, [tip[0], tip[1] - Math.cos(0.95) * line / 2, Math.sin(0.95) * line / 2], { rot: [-0.95, 0, 0] }), bead(0.012, P.heart, [tip[0], tip[1] - Math.cos(0.95) * line, Math.sin(0.95) * line]));
  add(TOOL, HOLD, T.rodUp, pole(0.27, 0.03, 0.005));
  add(TOOL, HOLD, T.spear, pole(0.22, 0.055, 0.007), cone(0.017, 0.045, STEEL, [X, HAND_Y + 0.215, 0], { sides: 4 }));
  add(ARM_L, HOLD, T.spear, part(new THREE.CylinderGeometry(0.042, 0.042, 0.014, 9), 'accent', [ARM_X + 0.022, 0.078, 0.004], { rot: [0, 0, Math.PI / 2] }), part(new THREE.CylinderGeometry(0.016, 0.016, 0.022, 7), P.gold, [ARM_X + 0.022, 0.078, 0.004], { rot: [0, 0, Math.PI / 2] }));
  add(BODY, HOLD, T.crate, box(0.076, 0.056, 0.058, P.woodLight, [0, 0.064, 0.076]), box(0.08, 0.01, 0.062, P.woodDark, [0, 0.064, 0.076]), box(0.08, 0.01, 0.062, P.woodDark, [0, 0.11, 0.076]));
  add(BODY, HOLD, T.book, ...[1, -1].map(s => box(0.036, 0.006, 0.05, P.cream, [s * 0.018, 0.092, 0.078], { rot: [0.5, 0, s * 0.25] })), ...[1, -1].map(s => box(0.04, 0.005, 0.055, P.roofPlum, [s * 0.019, 0.086, 0.079], { rot: [0.5, 0, s * 0.25] })));
  const heart = new THREE.ExtrudeGeometry(heartShape(0.1), { depth: 0.03, bevelEnabled: false, curveSegments: 3 }); heart.translate(0, 0, -0.015);
  add(TOOL, HOLD, T.balloon, cyl(0.0025, 0.0025, 0.17, P.cream, [X, HAND_Y, 0], { sides: 3 }), part(heart, 'accent', [X, HAND_Y + 0.215, 0]));
  add(TOOL, HOLD, T.mug, cyl(0.017, 0.015, 0.034, P.wood, [X, HAND_Y - 0.004, 0.022], { sides: 7 }), cyl(0.015, 0.018, 0.009, '#fff6e2', [X, HAND_Y + 0.029, 0.022], { sides: 7 }));
  add(TOOL, HOLD, T.flowers, cyl(0.013, 0.005, 0.045, P.leafDark, [X, HAND_Y - 0.01, 0.01], { sides: 5 }), ...[[P.heart, 0.013, 0], ['#ffd15c', -0.012, 0.004], ['#fff3e0', 0, 0.02], [P.roofRose, 0.002, -0.01]].map(([c, x, z]) => bead(0.013, c, [X + x, HAND_Y + 0.043, z + 0.01])));
  // Where each piece starts and how long it is; the mesh has room for the longest of every kind.
  const ranges = Array.from({ length: KINDS * CHOICES }, () => new THREE.Vector2()), longest = Array(KINDS).fill(0), all = [];
  for (const [key, list] of pieces) {
    ranges[key].set(all.length / 12, list.length / 12); for (const v of list) all.push(v);
    const kind = Math.floor(key / CHOICES); longest[kind] = Math.max(longest[kind], list.length / 12);
  }
  const texels = new Float32Array(Math.ceil(all.length / 4 / WIDE) * WIDE * 4); texels.set(all);
  const model = new THREE.DataTexture(texels, WIDE, texels.length / 4 / WIDE, THREE.RGBAFormat, THREE.FloatType); model.needsUpdate = true;
  const corners = longest.flatMap((n, kind) => Array.from({ length: n }, (_, i) => [kind, i, 0])).flat();
  return { model, ranges, corners: new THREE.Float32BufferAttribute(corners, 3) };
}

const DECLARE = `#include <common>
  attribute vec4 iPlace, iArms, iHead, iLook, iInk, iMore; uniform float uTime; uniform highp sampler2D uModel; uniform vec2 uRanges[ ${KINDS * CHOICES} ];
  vec3 tipX( vec3 v, float a ) { float s = sin( a ), c = cos( a ); return vec3( v.x, v.y * c + v.z * s, v.z * c - v.y * s ); }
  vec3 turnY( vec3 v, float a ) { float s = sin( a ), c = cos( a ); return vec3( v.x * c + v.z * s, v.y, v.z * c - v.x * s ); }
  vec3 tipZ( vec3 v, float a ) { float s = sin( a ), c = cos( a ); return vec3( v.x * c - v.y * s, v.x * s + v.y * c, v.z ); }
  vec3 ink( float n ) { return pow( vec3( floor( n / 65536.0 ), mod( floor( n / 256.0 ), 256.0 ), mod( n, 256.0 ) ) / 255.0, vec3( 2.2 ) ); }
  vec4 texel( int i ) { return texelFetch( uModel, ivec2( i % ${WIDE}, i / ${WIDE} ), 0 ); }
  /** position holds the kind of belonging and the number of the vertex in it. */
  void takePerson( out vec3 p, out vec3 n, out vec3 tint ) {
    float choice = position.x < 0.5 ? 0.0 : position.x < 1.5 ? iLook.x : position.x < 2.5 ? iLook.y : position.x < 3.5 ? iLook.z : iLook.w;
    vec2 range = uRanges[ int( position.x * ${CHOICES}.0 + choice + 0.5 ) ];
    p = vec3( 0.0 ); n = vec3( 0.0, 1.0, 0.0 ); tint = vec3( 1.0 );
    if ( position.y > range.y - 0.5 ) return; // nothing left of this piece: triangles without size
    int first = int( range.x + position.y + 0.5 ) * 3;
    vec4 a = texel( first ), b = texel( first + 1 ); float limb = a.w;
    p = a.xyz; n = b.xyz;
    tint = b.w < 0.5 ? texel( first + 2 ).rgb : ink( b.w < 1.5 ? iInk.x : b.w < 2.5 ? iInk.y : b.w < 3.5 ? iInk.z : b.w < 4.5 ? iInk.w : iMore.x );
    if ( limb > 6.5 ) p.y += mod( ( limb - 7.0 ) * 0.11 - uTime * 0.2, 0.066 ); // the fraction says which drop it is
    vec3 at;
    if ( limb > 5.5 && limb < 6.5 ) { at = vec3( ${-ARM_X}, ${HAND_Y}, 0.0 ); p = tipX( p - at, iHead.z ) + at; n = tipX( n, iHead.z ); }
    if ( limb > 1.5 && limb < 3.5 || limb > 5.5 && limb < 6.5 ) {
      float side = limb < 2.5 ? 1.0 : -1.0, a = limb < 2.5 ? iArms.x : iArms.y; at = vec3( side * ${ARM_X}, ${SHOULDER}, 0.0 );
      p = tipZ( tipX( p - at, a ), side * iMore.y ) + at; n = tipZ( tipX( n, a ), side * iMore.y );
    } else if ( limb > 3.5 && limb < 5.5 ) {
      float a = ( limb < 4.5 ? iArms.z : -iArms.z ) + iMore.z; at = vec3( 0.0, ${HIP}, 0.0 ); p = tipX( p - at, a ) + at; n = tipX( n, a );
    } else if ( limb > 0.5 && limb < 1.5 ) {
      at = vec3( 0.0, ${NECK}, 0.0 ); p = turnY( tipX( p - at, -iHead.y ), iHead.x ) + at; n = turnY( tipX( n, -iHead.y ), iHead.x );
    }
    if ( limb < 3.5 || limb > 5.5 && limb < 6.5 ) { at = vec3( 0.0, ${HIP}, 0.0 ); p = tipX( p - at, -iArms.w ) + at; n = tipX( n, -iArms.w ); }
    p = turnY( p * iHead.w, iPlace.w ) + iPlace.xyz; n = turnY( n, iPlace.w );
  }`;

/** A tiny pack: a colour as one number, so five of them fit beside the pose. */
export const ink = color => new THREE.Color(color).getHex();

// ---------- looks ----------
export const SKINS = ['#efb88e', '#e2a375', '#cf8f60', '#b87548', '#8f5636', '#6b3f28'].map(ink);
export const HAIR_COLORS = ['#3a2620', '#5b3a26', '#8a5a30', '#c98a3c', '#e8c266', '#b5502c', '#d8d2c8', '#25222b'].map(ink);
export const TOPS = ['#c94f5c', '#2f7f86', '#7a3b69', '#4f7fb8', '#e08a3c', '#5b9a4c', '#e8dcc0', '#d977a0', '#4a5fa0', '#e3b23c'].map(ink);
export const BOTTOMS = ['#5a4636', '#3f4a66', '#7a5a3a', '#4c4a55', '#6a3f4c', '#4a6350'].map(ink);
export const ACCENTS = ['#fbf0da', '#d1495b', '#f2b632', '#2f7f86', '#7a3b69', '#7fb35a'].map(ink);

// ---------- how they move ----------
const ease = k => k * k * (3 - 2 * k), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
let motions = 0;
export const M = Object.fromEntries(['idle', 'chop', 'hoe', 'hammer', 'water', 'reap', 'tend', 'fish', 'sweep', 'read', 'sell', 'bend', 'guard', 'drill', 'dance', 'drink', 'admire', 'mine', 'talk', 'listen', 'play', 'duel', 'wary', 'shoot', 'hurt', 'cheer', 'support'].map(n => [n, motions++]));
/** Seconds from one blow of a fight to the next, and from one arrow to the next. */
export const DUEL = 2.2, SHOT = 2;
const LEVELLED = new Set([M.drill, M.duel, M.wary, M.hurt, M.cheer]); // where the spear is not simply held upright
/** Bends the limbs: p.armL and so on, from how fast p goes, or the motion it does while it stands (-1: none). calm: how lively all of it is. */
export function pose(p, dt, motion, calm = 1) {
  const c = p.clock;
  let armL = 0.08, armR = 0.08, legs = 0, lean = 0, turn = 0, nod = 0, tilt = null, spread = 0.12, hop = 0, sit = 0;
  const moving = p.speed > 0.02;
  if (moving) {
    p.phase += Math.min(p.speed, 0.95) * dt * 33 / p.size;
    const s = Math.sin(p.phase), run = p.speed > 0.48 ? 1 : 0;
    legs = s * (0.62 + run * 0.25); armL = -s * (0.5 + run * 0.4); armR = s * (0.5 + run * 0.4); hop = Math.abs(Math.cos(p.phase)) * (0.007 + run * 0.007); lean = 0.05 + run * 0.13;
  } else p.phase = 0;
  const doing = moving ? -1 : motion;
  // One stroke: up slowly, down fast, a short rest.
  const stroke = rate => { const k = c * rate % 1; return k < 0.55 ? ease(k / 0.55) : k < 0.68 ? 1 - ease((k - 0.55) / 0.13) : 0; };
  if (doing === M.talk) { armR = 0.9 + Math.sin(c * 6) * 0.35; armL = 0.5 + Math.sin(c * 4.3) * 0.3; hop = Math.abs(Math.sin(c * 6)) * 0.003; }
  else if (doing === M.listen) { armR = armL = 0.15; nod = Math.max(0, Math.sin(c * 5)) * 0.16; }
  else if (doing === M.play) { armL = armR = 2.6 + Math.sin(c * 9) * 0.3; spread = 0.35; hop = Math.abs(Math.sin(c * 6.5)) * 0.022; }
  else if (doing === M.idle) { turn = Math.sin(c * 0.7) * 0.6; armL += Math.sin(c * 1.6) * 0.05; }
  else if (doing === M.chop || doing === M.mine) { const u = stroke(0.8 * calm); armL = armR = 0.95 + u * 1.75; tilt = 1.75 - u * 2.3; lean = 0.32 - u * 0.36; nod = 0.12; spread = -0.18; }
  else if (doing === M.hoe) { const u = stroke(0.7 * calm); armL = armR = 0.85 + u * 0.75; tilt = 2.25 - u * 0.75; lean = 0.3 - u * 0.2; nod = 0.2; spread = -0.18; }
  else if (doing === M.hammer) { const u = stroke(1.7 * calm); armR = 1.15 + u * 1.1; tilt = 1.7 - u * 1.4; armL = 1.05; lean = 0.18; nod = 0.12; }
  else if (doing === M.water) { armR = 1.5 + Math.sin(c * 1.4) * 0.08; tilt = 0.5; armL = 0.35; lean = 0.12; nod = 0.22; turn = Math.sin(c * 0.8) * 0.2; }
  else if (doing === M.reap) { const u = Math.sin(c * 3.4 * calm); armR = 1.05 + u * 0.45; armL = 1.1 - u * 0.2; tilt = 1.5; lean = 0.55; nod = 0.05; spread = 0.1 + u * 0.25; }
  else if (doing === M.tend) { const u = Math.sin(c * 4 * calm); armR = 1.0 + u * 0.35; armL = 1.0 - u * 0.35; lean = 0.62; nod = 0.05; }
  else if (doing === M.fish) { const tug = Math.max(0, Math.sin(c * 0.9) - 0.93) * 6; armR = 1.05 + tug; armL = 0.95 + tug; tilt = 0.95 - tug; spread = -0.15; nod = 0.12; }
  else if (doing === M.sweep) { const u = Math.sin(c * 3 * calm); armR = 0.85 + u * 0.3; armL = 0.95 + u * 0.3; tilt = 2.55 + u * 0.3; lean = 0.16; nod = 0.18; spread = -0.15; turn = u * 0.12; }
  else if (doing === M.read) { armL = armR = 1.1; spread = -0.2; nod = 0.38; turn = Math.sin(c * 1.2) * 0.08; }
  else if (doing === M.sell) { const u = Math.sin(c * 0.8) > 0.2; armR = u ? 2.5 + Math.sin(c * 8 * calm) * 0.25 : 0.4; armL = 0.4; turn = Math.sin(c * 0.6) * 0.5; spread = u ? 0.3 : 0.1; }
  else if (doing === M.bend) { const u = p.stay < 2 ? ease(clamp(Math.sin(clamp(p.timer / p.stay, 0, 1) * Math.PI) * 1.5, 0, 1)) : 0.5 - 0.5 * Math.cos(c * 1.7 * calm); lean = u * 0.95; armL = armR = 0.3 + u * 0.75; nod = u * 0.1; }
  else if (doing === M.guard) { turn = Math.sin(c * 0.5) * 0.7; }
  else if (doing === M.drill) { const u = stroke(0.75 * calm); armR = 1.0 + u * 0.35; tilt = 1.45; lean = 0.22 - u * 0.25; armL = 0.8; legs = 0.35; }
  else if (doing === M.dance) { const b = Math.sin(c * 6.2 * calm); armL = 2.5 + b * 0.4; armR = 2.5 - b * 0.4; spread = 0.45; legs = b * 0.4; hop = Math.abs(b) * 0.02 * calm; turn = b * 0.2; }
  else if (doing === M.drink) { const u = Math.max(0, Math.sin(c * 0.9)); armR = 0.9 + ease(Math.min(1, u * 1.6)) * 1.15; tilt = -0.25 * u; nod = -0.12 * u; armL = 0.2; }
  else if (doing === M.admire) { nod = -0.24; armR = 0.9; armL = 0.9; spread = -0.25; }
  // One blow, then the shield or the shaft goes up against the answer: two people half a DUEL apart fight each other.
  else if (doing === M.duel) {
    const k = c / DUEL % 1, blow = k < 0.24 ? ease(k / 0.24) : k < 0.32 ? 1 - (k - 0.24) / 0.08 : 0, guard = k > 0.5 && k < 0.95 ? Math.sin((k - 0.5) / 0.45 * Math.PI) : 0, hit = k > 0.8 && k < 0.92 ? 1 : 0;
    if (p.hold === T.spear) { armR = 0.95 + (k < 0.36 ? 0.5 - blow * 0.75 : 0); tilt = 1.45; armL = 0.8 + guard * 0.75; spread = 0.12 - guard * 0.3; } else { armL = armR = 1.0 + blow * 1.6; tilt = 1.6 - blow * 2 - guard * 1.2; spread = -0.18; }
    lean = 0.2 - blow * 0.3 - guard * 0.16 - hit * 0.12; legs = 0.38 - guard * 0.16;
  } else if (doing === M.wary) { const u = Math.sin(c * 2.2); armR = 0.95; armL = 0.8; tilt = 1.15 + u * 0.05; lean = 0.12 + u * 0.03; legs = 0.22; turn = Math.sin(c * 0.9) * 0.3; if (p.hold !== T.spear) { armL = armR; spread = -0.18; } }
  else if (doing === M.shoot) { const k = c / SHOT % 1, pull = k < 0.7 ? ease(Math.min(1, k / 0.45)) : 0; armR = 1.75; tilt = 0; armL = 1.65 - pull * 0.5; spread = -0.1 + pull * 0.14; nod = -0.12; lean = -0.04; legs = 0.2; }
  else if (doing === M.hurt) { sit = 1.45; hop = -0.042; lean = 0.16 + Math.sin(c * 1.7) * 0.04; nod = 0.3; armR = 2.05; armL = 0.5; spread = 0.05; turn = Math.sin(c * 0.8) * 0.15; tilt = 1.6; }
  else if (doing === M.cheer) { const b = Math.abs(Math.sin(c * 5.5 * calm)); armR = 2.75 + b * 0.25; armL = 2.45 + Math.sin(c * 7 * calm) * 0.4; tilt = 0; spread = 0.28; hop = b * 0.03 * calm; nod = -0.12; }
  else if (doing === M.support) { armL = armR = 1.0; lean = 0.55; nod = 0.1; }

  // What is carried decides where the arms are.
  const h = p.hold;
  if (doing === -1 || h === T.basket || h === T.crate) {
    if (h === T.basket || h === T.crate) { armL = 1.05; if (doing !== M.sell || armR < 2) armR = 1.05; spread = -0.22; }
    else if (h === T.log) { armR = 2.35; spread = 0.12; }
    else if (h === T.sack) { armR = 2.2; armL = 0.35; lean += 0.2; }
    else if (h === T.spear) { armR = 0.55; tilt = 0.05; spread = 0.16; }
    else if (h === T.balloon) { armR = 0.75; tilt = -0.12 + Math.sin(c * 2) * 0.08; }
    else if (h === T.axe || h === T.pick || h === T.hoe || h === T.broom || h === T.rodUp || h === T.hammer || h === T.fork) { armR = 1.45; tilt = -0.75; } // over the shoulder
    else if (h === T.can) { armR *= 0.3; tilt = 0; }
    else if (h === T.mug || h === T.flowers) { armR = 1.0; tilt = 0; }
    else if (h === T.sickle) tilt = 0.4;
    else if (h === T.bow) { armR = 0.7; tilt = 0; }
  } else if (h === T.spear && !LEVELLED.has(doing)) { armR = 0.55; tilt = 0.05; }
  else if (h === T.flowers || h === T.can) { tilt = 0; }
  else if (h === T.balloon) { armR = 0.75; tilt = Math.sin(c * 2) * 0.1; }
  // Poses melt into each other.
  const k = Math.min(1, dt * 14), tool = tilt === null ? 0 : -tilt - armR;
  p.armL += (armL - p.armL) * k; p.armR += (armR - p.armR) * k; p.legs += (legs - p.legs) * Math.min(1, dt * 25); p.lean += (lean - p.lean) * k;
  p.turn += (turn - p.turn) * k; p.nod += (nod - p.nod) * k; p.tilt += (tool - p.tilt) * k; p.spread += (spread - p.spread) * k; p.hop += (hop - p.hop) * Math.min(1, dt * 25); p.sit += (sit - p.sit) * k;
}

// ---------- a crowd ----------
let shared = null;
/** What all crowds have in common: the model, the time for whatever drips, and the materials. */
function wardrobe() {
  if (shared) return shared;
  const base = buildPerson(), time = { value: 0 }, uniforms = { uTime: time, uModel: { value: base.model }, uRanges: { value: base.ranges } };
  // Its own copies of the materials: three rebuilds programs when different kinds of meshes share one.
  const cloth = matte.clone(), shade = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  cloth.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', DECLARE)
      .replace('#include <color_vertex>', 'vec3 posed, bent, tint; takePerson( posed, bent, tint ); vColor.rgb = tint;')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = bent;').replace('#include <begin_vertex>', 'vec3 transformed = posed;');
  };
  shade.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', DECLARE).replace('#include <begin_vertex>', 'vec3 transformed, bent, tint; takePerson( transformed, bent, tint );');
  };
  return shared = { corners: base.corners, time, cloth: misty(cloth), shade };
}
/** What pose() and draw() need to know of a body, still standing. */
export const newBody = () => ({ x: 0, y: 0, z: 0, yaw: 0, scale: 0, size: 1, speed: 0, phase: 0, clock: 0, hold: 0, hat: 0, hair: 0, dress: 0, skin: 0, top: 0, bottom: 0, hairColor: 0, accent: 0, armL: 0, armR: 0, legs: 0, lean: 0, turn: 0, nod: 0, tilt: 0, spread: 0, hop: 0, sit: 0 });
/** Draws up to `most` people in one go: draw(n, p) for each, then show(how many). */
export function createCrowd(scene, most) {
  const { corners, time, cloth, shade } = wardrobe(), geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', corners);
  const data = new Float32Array(most * FLOATS), buffer = new THREE.InstancedInterleavedBuffer(data, FLOATS).setUsage(THREE.DynamicDrawUsage);
  ['iPlace', 'iArms', 'iHead', 'iLook', 'iInk', 'iMore'].forEach((n, i) => geometry.setAttribute(n, new THREE.InterleavedBufferAttribute(buffer, 4, i * 4)));
  geometry.instanceCount = 0;
  const mesh = new THREE.Mesh(geometry, cloth);
  Object.assign(mesh, { customDepthMaterial: shade, castShadow: !HANDHELD, receiveShadow: true, frustumCulled: false });
  scene.add(mesh);
  function draw(n, p) {
    const o = n * FLOATS, d = data;
    d[o] = p.x; d[o + 1] = p.y + p.hop; d[o + 2] = p.z; d[o + 3] = p.yaw;
    d[o + 4] = p.armL; d[o + 5] = p.armR; d[o + 6] = p.legs; d[o + 7] = p.lean;
    d[o + 8] = p.turn; d[o + 9] = p.nod; d[o + 10] = p.tilt; d[o + 11] = p.size * p.scale;
    d[o + 12] = p.hat; d[o + 13] = p.hair; d[o + 14] = p.hold; d[o + 15] = p.dress;
    d[o + 16] = p.skin; d[o + 17] = p.top; d[o + 18] = p.bottom; d[o + 19] = p.hairColor;
    d[o + 20] = p.accent; d[o + 21] = p.spread; d[o + 22] = p.sit;
  }
  /** t: seconds, for whatever drips. */
  function show(n, t = time.value) { time.value = t; geometry.instanceCount = n; if (n) buffer.needsUpdate = true; }
  /** One person, so that the shaders are ready before play. */
  function warm() { draw(0, { ...newBody(), scale: 1 }); show(1); }
  return { draw, show, warm };
}
