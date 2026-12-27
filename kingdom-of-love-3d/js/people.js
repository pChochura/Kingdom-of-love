// The villagers: who is outside, what they do there, and how they are drawn. They follow the state of the
// kingdoms but never change it. One instanced mesh draws everybody: every hat, hairstyle and tool lies in a texture,
// from which the vertex shader takes what a person wears, and then it bends the limbs. So the crowd is one draw call,
// plus one for its shadow.
import * as THREE from 'three';
import { PALETTE as P, matte, rngFrom, part, box, cyl, cone, ball, heartShape, group } from './kit.js';
import { LANDS, TYPES, SIZE } from './kingdom.js';

const MOST = 90, FLOATS = 24, HALF = (SIZE - 1) / 2, TAU = Math.PI * 2;
/** Share of the inhabitants that is outside. */
const OUTSIDE = { spring: 0.7, summer: 0.85, autumn: 0.6, winter: 0.35 };
/** Most people outside in a rival's town. */
const RIVAL_CROWD = 12;

// ---------- the model ----------
const BODY = 0, HEAD = 1, ARM_L = 2, ARM_R = 3, LEG_L = 4, LEG_R = 5, TOOL = 6, DROPS = 7; // limbs
const ALWAYS = 0, HAT = 1, HAIR = 2, HOLD = 3, DRESS = 4; // what a piece belongs to
const SLOTS = ['skin', 'top', 'bottom', 'hair', 'accent']; // colours that differ from person to person
const HATS = { none: 0, straw: 1, cap: 2, scarf: 3, wool: 4, helmet: 5, party: 6 };
const HAIRS = { none: 0, short: 1, long: 2, bun: 3, tails: 4, beard: 5 };
const CLOTHES = { trousers: 0, dress: 1, apron: 2, armour: 3 };
const T = { none: 0, can: 1, pour: 2, basket: 3, log: 4, sack: 5, axe: 6, rod: 7, spear: 8, hammer: 9, hoe: 10, crate: 11, broom: 12, book: 13, sickle: 14, pick: 15, balloon: 16, mug: 17, flowers: 18, rodUp: 19 };
const HIP = 0.055, SHOULDER = 0.11, ARM_X = 0.044, HAND_Y = 0.058, NECK = 0.122, FACE = 0.165;
const STEEL = '#b9c3cc', STRAW = '#ecc766', SACK = '#e3c793', CUT = '#efd09a';

const KINDS = 5, CHOICES = 24, WIDE = 512; // belongings, most different ones of each, width of the texture

/** Eyes, buttons, berries: too small for more than eight triangles, and there are many of them. */
const bead = (r, color, pos, o) => part(new THREE.OctahedronGeometry(r * 1.15), color, pos, o);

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
  add(BODY, HOLD, T.basket, cyl(0.041, 0.03, 0.036, P.woodLight, [0, 0.066, 0.073], { sides: 8 }), cyl(0.044, 0.044, 0.008, P.wood, [0, 0.098, 0.073], { sides: 8 }), ...[['#e2563f', 0.016, 0.06], ['#f2b632', -0.018, 0.068], [P.leafLight, 0.002, 0.092], ['#e2563f', -0.012, 0.088]].map(([c, x, z]) => bead(0.017, c, [x, 0.108, z])));
  const lying = (r, len, color, pos) => part(new THREE.CylinderGeometry(r, r, len, 7), color, pos, { rot: [Math.PI / 2, 0, 0] });
  add(BODY, HOLD, T.log, lying(0.023, 0.2, P.wood, [-0.072, 0.138, 0.005]), lying(0.018, 0.206, CUT, [-0.072, 0.138, 0.005]));
  add(BODY, HOLD, T.sack, ball(0.047, SACK, [-0.012, 0.108, -0.066], { scale: [1, 1.15, 0.85] }), cone(0.022, 0.03, SACK, [-0.02, 0.155, -0.05], { sides: 6 }));
  add(TOOL, HOLD, T.axe, pole(0.1), box(0.011, 0.034, 0.042, STEEL, [X, HAND_Y + 0.07, 0.022]));
  add(TOOL, HOLD, T.pick, pole(0.11), box(0.012, 0.014, 0.1, STEEL, [X, HAND_Y + 0.1, 0]));
  add(TOOL, HOLD, T.hammer, pole(0.06, 0.02), box(0.026, 0.026, 0.05, '#7f8a96', [X, HAND_Y + 0.05, 0]));
  add(TOOL, HOLD, T.hoe, pole(0.15, 0.06), box(0.05, 0.01, 0.03, '#7f8a96', [X, HAND_Y + 0.145, 0.012]), ...[-1, 0, 1].map(i => box(0.007, 0.009, 0.03, '#7f8a96', [X + i * 0.02, HAND_Y + 0.145, 0.034])));
  add(TOOL, HOLD, T.broom, pole(0.13, 0.08), cyl(0.028, 0.014, 0.05, STRAW, [X, HAND_Y + 0.115, 0], { sides: 6 }));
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
      float a = limb < 4.5 ? iArms.z : -iArms.z; at = vec3( 0.0, ${HIP}, 0.0 ); p = tipX( p - at, a ) + at; n = tipX( n, a );
    } else if ( limb > 0.5 && limb < 1.5 ) {
      at = vec3( 0.0, ${NECK}, 0.0 ); p = turnY( tipX( p - at, -iHead.y ), iHead.x ) + at; n = turnY( tipX( n, -iHead.y ), iHead.x );
    }
    if ( limb < 3.5 || limb > 5.5 && limb < 6.5 ) { at = vec3( 0.0, ${HIP}, 0.0 ); p = tipX( p - at, -iArms.w ) + at; n = tipX( n, -iArms.w ); }
    p = turnY( p * iHead.w, iPlace.w ) + iPlace.xyz; n = turnY( n, iPlace.w );
  }`;

/** A tiny pack: a colour as one number, so five of them fit beside the pose. */
const ink = color => new THREE.Color(color).getHex();

// ---------- looks ----------
const SKINS = ['#efb88e', '#e2a375', '#cf8f60', '#b87548', '#8f5636', '#6b3f28'].map(ink);
const HAIR_COLORS = ['#3a2620', '#5b3a26', '#8a5a30', '#c98a3c', '#e8c266', '#b5502c', '#d8d2c8', '#25222b'].map(ink);
const TOPS = ['#c94f5c', '#2f7f86', '#7a3b69', '#4f7fb8', '#e08a3c', '#5b9a4c', '#e8dcc0', '#d977a0', '#4a5fa0', '#e3b23c'].map(ink);
const BOTTOMS = ['#5a4636', '#3f4a66', '#7a5a3a', '#4c4a55', '#6a3f4c', '#4a6350'].map(ink);
const ACCENTS = ['#fbf0da', '#d1495b', '#f2b632', '#2f7f86', '#7a3b69', '#7fb35a'].map(ink);

// ---------- what people do ----------
let motions = 0;
const M = Object.fromEntries(['idle', 'chop', 'hoe', 'hammer', 'water', 'reap', 'tend', 'fish', 'sweep', 'read', 'sell', 'bend', 'guard', 'drill', 'dance', 'drink', 'admire', 'mine'].map(n => [n, motions++]));
/** What the hands do at each workplace: motion and tool. */
const WORK = {
  Sawmill: [['chop', 'axe'], ['chop', 'axe']], Mill: [['bend', 'none'], ['sweep', 'broom']], Granary: [['bend', 'none'], ['sweep', 'broom']],
  Church: [['read', 'book'], ['sweep', 'broom']], Library: [['read', 'book']], Nursery: [['water', 'pour'], ['hoe', 'hoe']], Farm: [['hoe', 'hoe'], ['reap', 'sickle']],
  Apiary: [['tend', 'none'], ['sell', 'basket']], Fishery: [['sell', 'basket'], ['tend', 'none']], Harbour: [['bend', 'none'], ['hammer', 'hammer']],
  Lighthouse: [['sweep', 'broom']], Landing: [['hammer', 'hammer'], ['bend', 'none']], Market: [['sell', 'none'], ['sell', 'basket']], Inn: [['drink', 'mug'], ['sweep', 'broom']],
  Vineyard: [['reap', 'sickle'], ['tend', 'none']], Quarry: [['mine', 'pick']], Pearlery: [['tend', 'none'], ['sell', 'basket']], Guildhall: [['read', 'book'], ['hammer', 'hammer']], Monument: [['sweep', 'broom']],
};
const CHORE = { water: ['water', 'pour'], harvest: ['reap', 'sickle'], tend: ['tend', 'none'], haul: ['bend', 'none'], repair: ['hammer', 'hammer'] };
/** What a tool turns into while its owner walks. */
const ON_THE_WAY = { [T.pour]: T.can, [T.book]: T.none, [T.rod]: T.rodUp };
const LOAD = { Timber: T.log, Flour: T.sack, Honey: T.basket, Fish: T.basket, Wine: T.crate, Stone: T.crate, Pearls: T.basket };
/** Worth a walk: what there is to do for someone without work. */
const SIGHTS = { Monument: ['admire', 'flowers'], Well: ['bend', 'can'], Pond: ['fish', 'rod'], Canal: ['fish', 'rod'], Market: ['idle', 'basket'], Inn: ['drink', 'mug'], Church: ['admire', 'none'], Library: ['read', 'book'], Plaza: ['idle', 'none'], GreatOak: ['read', 'book'], Guildhall: ['idle', 'none'], Tree: ['admire', 'none'] };
const POSTS = new Set(['Barracks', 'Watchtower']);
const HANDS = f => TYPES[f.type].jobs?.[f.level - 1] ?? (WORK[f.type] && TYPES[f.type].cap?.[f.level - 1] ? 2 : 0);
const hasDoor = f => Boolean(TYPES[f.type].cap?.[f.level - 1] || TYPES[f.type].jobs && f.type !== 'Market' || f.type === 'Barracks');

const HIDDEN = 0, OUT = 1, IN = 2, THINK = 3, WALK = 4, DO = 5, TALK = 6, PLAY = 7, DODGE = 8, RUSH = 9, JUMP = 10; // states
const DX = [0, 1, -1, 0, 1, -1, 1, -1], DY = [1, 0, 0, -1, 1, 1, -1, -1]; // sides: front first, as it faces the usual camera; then the corners
const OPEN = 1, ROAD = 2;
const random = Math.random, between = (a, b) => a + random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const ease = k => k * k * (3 - 2 * k);
const wrap = a => a - TAU * Math.round(a / TAU);

export function createPeople(scene, { reducedMotion = false } = {}) {
  // ---- drawing
  const base = buildPerson(), geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', base.corners);
  const data = new Float32Array(MOST * FLOATS), buffer = new THREE.InstancedInterleavedBuffer(data, FLOATS).setUsage(THREE.DynamicDrawUsage);
  ['iPlace', 'iArms', 'iHead', 'iLook', 'iInk', 'iMore'].forEach((n, i) => geometry.setAttribute(n, new THREE.InterleavedBufferAttribute(buffer, 4, i * 4)));
  geometry.instanceCount = 0;
  const time = { value: 0 }, uniforms = { uTime: time, uModel: { value: base.model }, uRanges: { value: base.ranges } };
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
  const mesh = new THREE.Mesh(geometry, cloth);
  Object.assign(mesh, { customDepthMaterial: shade, castShadow: true, receiveShadow: true, frustumCulled: false });
  scene.add(mesh);

  // ---- the crowd: a fixed set of people, used again and again
  const people = Array.from({ length: MOST }, (_, i) => ({
    i, used: false, state: HIDDEN, timer: 0, town: null, home: null, work: null, chore: null, soldier: false, child: false, leaving: false, idleNow: false,
    x: 0, y: 0, z: 0, yaw: 0, scale: 0, size: 1, pace: 0.36, lane: 0.1, phase: random() * TAU, clock: random() * 50, speed: 0,
    path: new Uint8Array(100), steps: 0, step: 0, wx: 0, wz: 0, gx: 0, gz: 0, target: null, faceX: 0, faceZ: 0,
    motion: 0, hold: 0, tool: 0, stay: 0, load: 0, sink: null, partner: null, back: 0, nr: 0, shy: 0, vx: 0, vz: 0, jumped: 0,
    hat: 0, ownHat: 0, hair: 0, dress: 0, skin: 0, top: 0, bottom: 0, hairColor: 0, accent: 0,
    armL: 0, armR: 0, legs: 0, lean: 0, turn: 0, nod: 0, tilt: 0, spread: 0, hop: 0,
  }));
  const towns = new Map(); // land -> town
  let current = null, season = 'spring', view = { x: 0, z: 0 }, nearest = null, dark = 'day', dawn = false, peak = 0, wait = 0, budget = 0;

  // ---- towns: which tiles people can walk on, and what stands beside them
  function survey(town, chores) {
    const { land, size: n, figures, walk, mask, near } = town;
    figures.fill(null); near.fill(0); mask.fill(0);
    Object.assign(town, { homes: [], works: [], posts: [], sights: [], plaza: null, market: null, population: 0, open: 0 });
    for (const f of town.kingdom.figures) {
      const x = f.x - land.x, y = f.y - land.y;
      if (x < 0 || y < 0 || x >= n || y >= n) continue;
      figures[y * n + x] = f;
      for (let j = Math.max(0, y - 1); j <= Math.min(n - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(n - 1, x + 1); i++) near[j * n + i] = 1;
    }
    for (let i = 0; i < n * n; i++) {
      const f = figures[i];
      // Wild land has trees and rocks of its own: people stay on the ground the town has cleared.
      walk[i] = !f ? near[i] && OPEN : f.type === 'Road' ? ROAD : 0;
      if (walk[i]) town.open++;
      if (walk[i] === ROAD) for (let s = 0; s < 4; s++) { const o = figures[beside(town, i, s)]; if (o && TYPES[o.type].road) mask[i] |= 1 << s; }
    }
    for (let i = 0; i < n * n; i++) {
      const f = figures[i]; town.door[i] = -1;
      if (walk[i]) for (let s = 3; s >= 0; s--) { const o = figures[beside(town, i, s)]; if (o && hasDoor(o)) town.door[i] = s; }
      if (!f || f.type === 'Road') continue;
      let reachable = false; for (let s = 0; s < 4; s++) reachable ||= walk[beside(town, i, s)] > 0;
      const cap = TYPES[f.type].cap?.[f.level - 1] ?? 0; town.population += cap;
      if (!reachable) continue;
      if (cap && !TYPES[f.type].military) town.homes.push(f);
      if (WORK[f.type] && HANDS(f)) town.works.push(f);
      if (POSTS.has(f.type)) town.posts.push(f);
      if (SIGHTS[f.type]) town.sights.push(f);
      if (f.type === 'Plaza') town.plaza = f;
      if (f.type === 'Market' || f.type === 'Harbour' && !town.market) town.market = f;
    }
    town.doors.length = 0; for (let i = 0; i < n * n; i++) if (town.door[i] >= 0) town.doors.push(i);
    flood(town, town.doors, town.homeward);
    town.ground = playground(town);
    town.chores = chores.filter(c => tileOfFigure(town, c.figure) >= 0);
    town.party = Boolean(town.kingdom.festival && town.plaza);
  }
  /** The tile at a side of tile i, or -1 (also outside the land: typed arrays answer undefined there). */
  function beside({ size }, i, s) {
    const x = i % size + DX[s], y = Math.floor(i / size) + DY[s];
    return x < 0 || y < 0 || x >= size || y >= size ? -1 : y * size + x;
  }
  const tileAt = ({ land, size }, x, z) => { const i = Math.round(x + HALF) - land.x, j = Math.round(z + HALF) - land.y; return i < 0 || j < 0 || i >= size || j >= size ? -1 : j * size + i; };
  const tileOfFigure = (town, f) => { const i = f ? tileAt(town, f.x - HALF, f.y - HALF) : -1; return i >= 0 && town.figures[i] === f ? i : -1; };
  const midX = (town, i) => town.land.x + i % town.size - HALF, midZ = (town, i) => town.land.y + Math.floor(i / town.size) - HALF;

  /** The biggest open spot near the middle of the houses, up to 2 by 2 tiles: children play tag there. */
  function playground(town) {
    const { size: n, walk } = town; let best = null, bestScore = -Infinity, cx = 0, cy = 0;
    for (const f of town.homes) { cx += (f.x - town.land.x) / town.homes.length; cy += (f.y - town.land.y) / town.homes.length; }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (const [w, h] of [[2, 2], [2, 1], [1, 2], [1, 1]]) {
      if (x + w > n || y + h > n) continue;
      let ok = true; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = walk[(y + j) * n + x + i]; ok &&= k === OPEN; }
      if (!ok || town.homeward[y * n + x] < 0) continue;
      const score = w * h * 2.2 - Math.hypot(x + (w - 1) / 2 - cx, y + (h - 1) / 2 - cy);
      if (score > bestScore) { bestScore = score; const x0 = midX(town, y * n + x), z0 = midZ(town, y * n + x); best = { x0: x0 - 0.36, x1: x0 + w - 0.64, z0: z0 - 0.36, z1: z0 + h - 0.64, it: null }; }
    }
    return best;
  }

  // ---- finding the way: from the goals outwards, every tile learns which one comes next (itself at a goal, -1 when cut off)
  const cost = new Float32Array(SIZE * SIZE), queue = new Uint16Array(4096), next = new Int16Array(SIZE * SIZE);
  function flood(town, goals, next) {
    const { walk } = town; let head = 0, tail = 0;
    cost.fill(Infinity); next.fill(-1);
    for (const g of goals) { cost[g] = 0; next[g] = g; queue[tail++] = g; }
    while (head !== tail) {
      const a = queue[head]; head = (head + 1) & 4095;
      for (let s = 0; s < 8; s++) {
        const b = beside(town, a, s);
        if (b < 0 || !walk[b]) continue;
        // Corners are cut only across open ground.
        if (s > 3 && (walk[a] !== OPEN || walk[b] !== OPEN || walk[a + DX[s]] !== OPEN || walk[b - DX[s]] !== OPEN)) continue;
        const c = cost[a] + (walk[a] === ROAD ? 0.5 : 1.2) * (s > 3 ? 1.42 : 1) + (walk[b] === ROAD ? 0.5 : 1.2) * (s > 3 ? 1.42 : 1);
        if (c < cost[b] - 1e-4) { cost[b] = c; next[b] = a; queue[tail] = b; tail = (tail + 1) & 4095; }
      }
    }
  }
  const goal = [0];
  /** Plans the walk of p to a spot on tile `to`. False when there is no way. */
  function route(p, to) {
    const from = tileAt(p.town, p.x, p.z);
    if (from < 0 || !p.town.walk[from]) return false;
    p.steps = p.step = 0;
    if (from === to) { aim(p); return true; }
    goal[0] = to; flood(p.town, goal, next);
    if (next[from] < 0) return false;
    for (let i = next[from]; i !== to; i = next[i]) { if (p.steps === p.path.length) return false; p.path[p.steps++] = i; }
    aim(p);
    return true;
  }
  /** The next point to walk to: keep to the right of the road, and straight to the spot on the last tile. */
  function aim(p) {
    const { town, step, steps } = p;
    if (step >= steps) { p.wx = p.gx; p.wz = p.gz; return; }
    const i = p.path[step], x = midX(town, i), z = midZ(town, i);
    const bx = step ? midX(town, p.path[step - 1]) : Math.round(p.x + HALF) - HALF, bz = step ? midZ(town, p.path[step - 1]) : Math.round(p.z + HALF) - HALF;
    const last = step + 1 >= steps, nx = last ? Math.round(p.gx + HALF) - HALF : midX(town, p.path[step + 1]), nz = last ? Math.round(p.gz + HALF) - HALF : midZ(town, p.path[step + 1]);
    const ax = x - bx, az = z - bz, cx = nx - x, cz = nz - z, same = ax === cx && az === cz;
    p.wx = x + clamp(same ? -az : -az - cz, -1, 1) * p.lane; p.wz = z + clamp(same ? ax : ax + cx, -1, 1) * p.lane;
  }

  const taken = (p, x, z) => people.some(o => o !== p && o.used && o.state !== HIDDEN && (o.state === WALK || o.state === DO || o.state === JUMP) && Math.abs(o.gx - x) < 0.17 && Math.abs(o.gz - z) < 0.17);
  /** Reserves a free spot for p at the edge of a tile beside figure f, looking at it. near: any side, the closest first. */
  function spotAt(p, f, near) {
    const { town } = p, i = tileOfFigure(town, f); let best = Infinity;
    if (i < 0) return -1;
    let tile = -1;
    for (let s = 0; s < 4; s++) {
      const t = beside(town, i, s);
      if (t < 0 || !town.walk[t]) continue;
      for (let k = 0; k < 3; k++) {
        const along = [0, -0.27, 0.27][k] + between(-0.03, 0.03), x = f.x - HALF + DX[s] * 0.61 + (DX[s] ? 0 : along), z = f.y - HALF + DY[s] * 0.61 + (DY[s] ? 0 : along);
        const score = (near ? 0 : s * 1.5) + k * 0.1 + Math.hypot(x - p.x, z - p.z) * (near ? 1 : 0.1);
        if (score < best && !taken(p, x, z)) { best = score; tile = t; p.gx = x; p.gz = z; }
      }
    }
    p.faceX = f.x - HALF; p.faceZ = f.y - HALF;
    return tile;
  }
  /** Sends p to figure f to do something there. */
  function go(p, f, motion, tool, stay, { near = false, load = T.none, casual = false } = {}) {
    if (!f) return false;
    const tile = spotAt(p, f, near);
    if (tile < 0 || !route(p, tile)) return false;
    Object.assign(p, { target: f, motion: M[motion], tool: T[tool], stay, idleNow: casual, state: reducedMotion ? JUMP : WALK, jumped: 0 });
    p.hold = load || (ON_THE_WAY[p.tool] ?? p.tool);
    return true;
  }
  /** Sends p to a spot on open ground or on the road. */
  function goTo(p, tile, x, z, motion, tool, stay) {
    p.gx = x; p.gz = z;
    if (!route(p, tile)) return false;
    Object.assign(p, { target: null, motion: M[motion], tool: T[tool], stay, idleNow: true, state: reducedMotion ? JUMP : WALK, jumped: 0, faceX: x + between(-1, 1), faceZ: z + 1 });
    p.hold = ON_THE_WAY[p.tool] ?? p.tool;
    return true;
  }
  const oneOf = list => list[Math.floor(random() * list.length)];

  function decide(p) {
    const { town } = p, stay = reducedMotion ? between(25, 60) : between(6, 14);
    p.partner = null; p.sink = null; p.load = 0; p.hold = 0;
    if (p.leaving) { if (go(p, p.home, 'idle', 'none', 0)) return; p.state = IN; return; }
    if (p.soldier) {
      const post = p.work && tileOfFigure(town, p.work) >= 0 ? p.work : oneOf(town.posts);
      if (post && random() < 0.8 && go(p, post, post.type === 'Barracks' && random() < 0.5 ? 'drill' : 'guard', 'spear', stay * 2)) { p.faceX = 2 * p.gx - p.faceX; p.faceZ = 2 * p.gz - p.faceZ; return; }
      if (wander(p, 'guard', 'spear')) return;
    } else if (town.party && random() < 0.85 && party(p, stay)) return;
    else if (p.child) {
      const g = town.ground;
      if (g && !reducedMotion && random() < 0.8) {
        const x = between(g.x0, g.x1), z = between(g.z0, g.z1);
        if (goTo(p, tileAt(town, x, z), x, z, 'idle', 'none', 0)) { p.stay = -between(18, 40); return; } // less than nothing: play
      }
      if (random() < 0.5 && sightsee(p, stay)) return;
      if (wander(p, 'idle', random() < 0.3 ? 'balloon' : 'none')) return;
    } else {
      if (p.chore && random() < 0.85) {
        const { kind, figure } = p.chore;
        if (kind === 'haul' && !reducedMotion ? haul(p, figure, LOAD[TYPES[figure.type].good] ?? T.sack) : go(p, figure, ...(CHORE[kind] ?? CHORE.tend), stay, { near: true })) return;
      }
      if (p.work && random() < 0.85) {
        const load = LOAD[TYPES[p.work.type].good];
        if (load && !reducedMotion && random() < 0.4 && haul(p, p.work, load)) return;
        if (go(p, p.work, ...oneOf(WORK[p.work.type]), stay)) return;
      }
      if (random() < 0.6 && sightsee(p, stay)) return;
      if (random() < 0.25 && go(p, p.home, 'sweep', 'broom', stay)) return;
      if (wander(p, 'idle', random() < 0.35 ? 'basket' : 'none')) return;
    }
    // Nowhere to go: stay a while.
    Object.assign(p, { state: DO, motion: M.idle, tool: 0, hold: p.soldier ? T.spear : 0, timer: 3, target: null, idleNow: true, gx: p.x, gz: p.z, faceX: p.x + Math.sin(p.yaw), faceZ: p.z + Math.cos(p.yaw) });
  }
  /** Goods go from where they are made to the market, or to the ships. */
  function haul(p, from, load) {
    const to = p.town.market && p.town.market !== from ? p.town.market : p.town.figures.find(f => f?.type === 'Granary' && f !== from) ?? p.home;
    if (to === from || !go(p, from, 'bend', 'none', 1.1)) return false;
    p.load = load; p.sink = to;
    return true;
  }
  function sightsee(p, stay) {
    const f = oneOf(p.town.sights);
    return Boolean(f) && go(p, f, ...SIGHTS[f.type], stay, { near: true, casual: true });
  }
  function wander(p, motion, tool) {
    const { town } = p, n = town.size ** 2;
    for (let tries = 0; tries < 12; tries++) {
      const i = Math.floor(random() * n);
      if (!town.walk[i] || town.walk[i] !== ROAD && tries < 6) continue;
      const x = midX(town, i) + between(-0.3, 0.3), z = midZ(town, i) + (random() < 0.5 ? -1 : 1) * between(0.22, 0.34);
      if (!taken(p, x, z) && goTo(p, i, x, z, motion, tool, between(2, 5))) return true;
    }
    return false;
  }
  /** A festival: rings of dancers around the plaza. */
  function party(p, stay) {
    const { town } = p, cx = town.plaza.x - HALF, cz = town.plaza.y - HALF;
    for (let tries = 0; tries < 14; tries++) {
      const r = tries < 8 ? between(0.6, 0.85) : between(0.8, 1.4), a = random() * TAU, x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r, i = tileAt(town, x, z);
      if (i < 0 || !town.walk[i] || taken(p, x, z)) continue;
      const roll = random();
      if (!goTo(p, i, x, z, roll < 0.7 ? 'dance' : roll < 0.85 ? 'drink' : 'idle', roll < 0.7 ? 'none' : roll < 0.85 ? 'mug' : 'balloon', stay)) continue;
      p.faceX = cx; p.faceZ = cz; p.idleNow = false;
      return true;
    }
    return false;
  }

  // ---- who is outside
  function dressUp(p) {
    const r = rngFrom((p.home.x + 41) * 7919 + (p.home.y + 41) * 104729 + p.nr * 31 + 1), pick = a => a[Math.floor(r() * a.length)];
    r();
    const woman = r() < 0.5;
    p.skin = pick(SKINS); p.hairColor = pick(HAIR_COLORS); p.top = pick(TOPS); p.bottom = pick(BOTTOMS); p.accent = pick(ACCENTS);
    if (p.accent === p.top) p.accent = ACCENTS[0];
    p.size = p.child ? 0.74 + r() * 0.12 : 1.08 + r() * 0.12;
    p.pace = (p.child ? 0.42 : 0.34) + r() * 0.08; p.lane = 0.05 + r() * 0.11;
    p.hair = woman ? pick(p.child ? [HAIRS.tails, HAIRS.long, HAIRS.tails] : [HAIRS.long, HAIRS.bun, HAIRS.long]) : p.child || r() < 0.65 ? HAIRS.short : HAIRS.beard;
    p.dress = woman && r() < 0.8 ? r() < 0.45 && !p.child ? CLOTHES.apron : CLOTHES.dress : CLOTHES.trousers;
    p.ownHat = r() < (p.child ? 0.25 : 0.5) ? pick(woman ? [HATS.scarf, HATS.straw] : [HATS.cap, HATS.straw]) : HATS.none;
    if (p.soldier) Object.assign(p, { dress: CLOTHES.armour, hat: HATS.helmet, top: ink('#7c8792'), bottom: BOTTOMS[1], accent: ink(p.town.kingdom.info?.color ?? P.roofRed), size: 1.2, hair: HAIRS.short });
    else changeHat(p);
  }
  function changeHat(p) {
    if (p.soldier) return;
    p.hat = season === 'winter' ? HATS.wool : p.town.party && p.nr % 2 ? HATS.party : season === 'summer' && p.ownHat === HATS.none && p.nr % 3 ? HATS.straw : p.ownHat;
  }
  function settle(p, town, home, soldier, atOnce) {
    let nr = 0; while (people.some(o => o.used && o.home === home && o.nr === nr)) nr++;
    Object.assign(p, { used: true, town, home, nr, soldier, child: !soldier && home.type === 'House' && nr % 3 === 2, work: null, chore: null, leaving: false, state: HIDDEN, scale: 0, timer: dark === 'day' ? between(0.1, 2.5) : 1e9, target: null, partner: null, hold: 0, shy: between(0, 6) });
    dressUp(p);
    if (atOnce && atDoor(p)) {
      // The town is already busy when it comes into view: some are at work, others on their way.
      p.x = p.gx; p.z = p.gz; decide(p); p.scale = 1;
      if (p.state === WALK && p.steps > 1 && random() < 0.5) { p.step = Math.floor(random() * (p.steps - 1)); const i = p.path[p.step]; p.x = midX(town, i); p.z = midZ(town, i); p.step++; aim(p); p.yaw = Math.atan2(p.wx - p.x, p.wz - p.z); }
      else if (p.state === WALK) { p.x = p.gx; p.z = p.gz; p.step = p.steps; aim(p); }
      if (p.state === JUMP) { p.x = p.gx; p.z = p.gz; arrive(p); }
    }
  }
  /** Puts p at the door of its home, with the spot in front of it as the goal. */
  function atDoor(p) {
    const { town, home } = p, i = tileOfFigure(town, home);
    if (i < 0) return false;
    for (let s = 0; s < 4; s++) {
      const t = beside(town, i, s);
      if (t < 0 || !town.walk[t]) continue;
      const x = home.x - HALF + (s === 0 ? -0.13 : 0), z = home.y - HALF, d = s === 0 ? 0.38 : 0.47;
      p.x = x + DX[s] * d; p.z = z + DY[s] * d; p.gx = x + DX[s] * 0.6; p.gz = z + DY[s] * 0.6; p.yaw = Math.atan2(DX[s], DY[s]);
      return true;
    }
    return false;
  }
  /** Brings the number of people in every town in line with its inhabitants, the season and the view. */
  function recruit(atOnce) {
    const list = [...towns.values()].sort((a, b) => a.away - b.away); let left = MOST;
    for (const town of list) {
      const rival = Boolean(town.kingdom.info), guards = town.posts.length ? Math.min((town.kingdom.soldiers ?? 0) - (town.kingdom.away ?? 0), town.posts.length * 3, 12) : 0;
      let quota = Math.min(Math.ceil(town.population * (OUTSIDE[season] ?? 0.7)), Math.ceil(town.open * 1.1), left);
      if (rival) quota = Math.min(quota, RIVAL_CROWD);
      const soldiers = Math.min(guards, left); quota = town.homes.length ? Math.min(quota, left - soldiers) : 0;
      left -= quota + soldiers;
      for (const soldier of [true, false]) {
        const want = soldier ? soldiers : quota; let have = 0;
        for (const p of people) if (p.used && p.town === town && p.soldier === soldier) {
          p.leaving = ++have > want;
          if (p.leaving && (town !== nearest || p.state === HIDDEN)) p.used = false; // nobody is looking
        }
        const homes = soldier ? town.posts : town.homes;
        for (let k = have; k < want; k++) {
          const p = people.find(o => !o.used);
          if (!p) return;
          // The house with the most room left.
          let home = null, room = -Infinity;
          for (const h of homes) {
            let n = 0; for (const o of people) if (o.used && o.home === h) n++;
            const cap = TYPES[h.type].cap?.[h.level - 1] ?? 1, r = soldier ? -n : (cap - n) / cap;
            if (r > room) { room = r; home = h; }
          }
          settle(p, town, home, soldier, atOnce || town !== nearest);
        }
      }
      employ(town);
    }
  }
  /** Jobs and chores go to people of the town; who has either keeps it. */
  function employ(town) {
    const mine = people.filter(p => p.used && p.town === town && !p.child && !p.soldier && !p.leaving);
    for (const p of mine) {
      if (p.work && !town.works.includes(p.work)) p.work = null;
      if (p.chore) p.chore = town.chores.find(c => c.figure === p.chore.figure && c.kind === p.chore.kind) ?? null;
    }
    const far = (p, f) => Math.hypot(p.home.x - f.x, p.home.y - f.y);
    for (const c of town.chores) {
      if (mine.some(p => p.chore === c)) continue;
      const p = mine.filter(p => !p.chore).sort((a, b) => Boolean(a.work) - Boolean(b.work) || far(a, c.figure) - far(b, c.figure))[0];
      if (!p) break;
      p.chore = c; p.work = null;
      if (p.state === WALK && p.idleNow || p.state === DO && p.idleNow) p.state = THINK;
    }
    for (const f of town.works) {
      let room = Math.min(3, HANDS(f)); for (const p of mine) if (p.work === f) room--;
      while (room-- > 0) {
        const p = mine.filter(p => !p.chore && !p.work).sort((a, b) => far(a, f) - far(b, f))[0];
        if (!p) return;
        p.work = f;
      }
    }
    // Guards spread over the posts.
    let k = 0; if (town.posts.length) for (const p of people) if (p.used && p.town === town && p.soldier) p.work = town.posts[k++ % town.posts.length];
  }

  function measure() {
    nearest = null;
    for (const town of towns.values()) {
      const c = (town.size - 1) / 2; town.away = Math.hypot(town.land.x + c - HALF - view.x, town.land.y + c - HALF - view.z) - c;
      if (!nearest || town.away < nearest.away) nearest = town;
    }
  }

  /** After every change of the game. Everybody stays where they are unless something stands there now. */
  function sync(game, kingdoms = [game]) {
    const fresh = game !== current; current = game;
    if (fresh) { towns.clear(); for (const p of people) { p.used = false; p.state = HIDDEN; } }
    const id = game.season?.id, chores = game.plannedChores?.() ?? []; if (id) season = id;
    for (const land of LANDS) {
      const kingdom = kingdoms.find(k => k.lands.includes(land.name)), any = kingdom?.figures.some(f => f.x >= land.x && f.y >= land.y && f.x < land.x + land.size && f.y < land.y + land.size);
      if (!any) { if (towns.delete(land)) for (const p of people) if (p.town?.land === land) p.used = false; continue; }
      const n = land.size ** 2;
      if (!towns.has(land)) towns.set(land, { land, size: land.size, figures: Array(n).fill(null), walk: new Uint8Array(n), near: new Uint8Array(n), mask: new Uint8Array(n), door: new Int8Array(n), homeward: new Int16Array(n), doors: [], away: 0 });
      const town = towns.get(land), was = town.party;
      if (town.kingdom && town.kingdom !== kingdom) for (const p of people) if (p.town === town) p.used = false; // new masters
      town.kingdom = kingdom; survey(town, kingdom === game ? chores : []);
      if (town.party !== was) for (const p of people) if (p.used && p.town === town) changeHat(p);
    }
    for (const p of people) if (p.used) check(p);
    measure(); recruit(fresh);
  }
  /** Makes sure p still has a home and a floor under its feet after a change. */
  function check(p) {
    const { town } = p, homeless = !(p.soldier ? town.posts : town.homes).includes(p.home);
    if (homeless) {
      const home = p.soldier ? town.posts[0] : town.homes.find(h => people.filter(o => o.used && o.home === h).length < TYPES[h.type].cap[h.level - 1]);
      if (home) { p.home = home; p.nr = 90 + p.i; } else if (p.state === HIDDEN) { p.used = false; return; } else { p.leaving = true; }
    }
    if (p.state === HIDDEN) return;
    const i = tileAt(town, p.x, p.z);
    if ((p.state === OUT || p.state === IN) && !homeless) { if (p.state === OUT && !town.walk[tileAt(town, p.gx, p.gz)]) p.state = IN; return; }
    if (i < 0 || !town.walk[i]) { dodge(p, i); return; }
    if (p.state === WALK) {
      let ok = town.walk[tileAt(town, p.gx, p.gz)] && (!p.target || tileOfFigure(town, p.target) >= 0);
      for (let k = p.step; k < p.steps; k++) ok &&= town.walk[p.path[k]];
      if (!ok) p.state = THINK;
    } else if (p.state === DO && p.target && tileOfFigure(town, p.target) < 0) p.state = THINK;
    else if (p.state === PLAY) p.state = THINK;
  }
  /** Something was built on p: run to the closest free tile, or slip away when there is none. */
  function dodge(p, i) {
    let best = 0.8; p.state = IN; p.partner = null;
    if (i >= 0) for (let s = 0; s < 8; s++) {
      const t = beside(p.town, i, s);
      if (t < 0 || !p.town.walk[t]) continue;
      const x = clamp(p.x, midX(p.town, t) - 0.38, midX(p.town, t) + 0.38), z = clamp(p.z, midZ(p.town, t) - 0.38, midZ(p.town, t) + 0.38), d = Math.hypot(x - p.x, z - p.z);
      if (d < best) { best = d; p.wx = x; p.wz = z; p.state = DODGE; }
    }
    if (p.state === DODGE && reducedMotion) { p.x = p.wx; p.z = p.wz; p.state = THINK; }
  }

  // ---- each frame
  function step(p, speed, dt) {
    const dx = p.wx - p.x, dz = p.wz - p.z, d = Math.hypot(dx, dz), go = speed * dt;
    p.speed = speed;
    if (d > 0.02) face(p, p.wx, p.wz, dt);
    if (d <= go) { p.x = p.wx; p.z = p.wz; return true; }
    p.x += dx / d * go; p.z += dz / d * go;
    return false;
  }
  function face(p, x, z, dt) { p.yaw += wrap(Math.atan2(x - p.x, z - p.z) - p.yaw) * Math.min(1, dt * 9); }
  function arrive(p) {
    if (p.leaving) { p.state = IN; return; }
    p.hold = p.tool; p.state = DO; p.timer = p.stay;
    if (p.stay < 0) { p.state = PLAY; p.timer = -p.stay; p.vx = p.vz = 0; }
  }
  function finished(p) {
    if (p.sink) {
      // Picked something up: bring it. Then put it down.
      const to = p.sink, load = p.load; p.sink = null;
      if (go(p, to, 'bend', 'none', 1.1, { load })) return;
    }
    p.state = THINK;
  }
  /** Tag: one chases, the others run, and everybody stops for breath now and then. */
  function play(p, dt) {
    const g = p.town.ground;
    if (!g) { p.state = THINK; return; }
    if (!g.it || !g.it.used || g.it.state !== PLAY || g.it.town !== p.town) g.it = p;
    let other = null, best = Infinity;
    for (const o of people) if (o !== p && o.used && o.state === PLAY && o.town === p.town && (g.it === p || o === g.it)) { const d = Math.hypot(o.x - p.x, o.z - p.z); if (d < best) { best = d; other = o; } }
    let ax, az; const rest = (p.clock + p.i * 1.7) % 9 < 1.6 || p.shy > 5.2;
    if (!other || g.it !== p && best > 0.75) { ax = Math.sin(p.clock * 0.9 + p.i * 2); az = Math.cos(p.clock * 0.7 + p.i * 5); }
    else { const s = g.it === p ? 1 : -1; ax = (other.x - p.x) / best * s + Math.sin(p.clock * 1.3 + p.i) * 0.5; az = (other.z - p.z) / best * s + Math.cos(p.clock * 1.1 + p.i) * 0.5; }
    // Bend back before the edge of the ground.
    ax += (clamp(p.x, g.x0 + 0.15, g.x1 - 0.15) - p.x) * 14; az += (clamp(p.z, g.z0 + 0.15, g.z1 - 0.15) - p.z) * 14;
    const len = Math.hypot(ax, az) || 1, want = rest && (!other || best > 0.3) ? 0 : g.it === p ? 0.6 : 0.52, k = Math.min(1, dt * 5);
    p.vx += (ax / len * want - p.vx) * k; p.vz += (az / len * want - p.vz) * k;
    p.x = clamp(p.x + p.vx * dt, g.x0, g.x1); p.z = clamp(p.z + p.vz * dt, g.z0, g.z1); p.speed = Math.hypot(p.vx, p.vz);
    if (p.speed > 0.06) face(p, p.x + p.vx, p.z + p.vz, dt); else if (other) face(p, other.x, other.z, dt);
    if (g.it === p && other && best < 0.13 && p.shy <= 0) { g.it = other; other.shy = 6; p.shy = 2; }
  }
  /** Evening: into the closest door. The night is short, so they run, and who is too far away slips off. */
  function rush(p, dt, night) {
    const { town } = p, i = tileAt(town, p.x, p.z), to = i < 0 ? -1 : town.homeward[i];
    if (to < 0 || night > 0.93) { p.state = IN; return; }
    if (to === i) { const s = town.door[i]; p.wx = midX(town, i) + DX[s] * 0.52; p.wz = midZ(town, i) + DY[s] * 0.52; if (step(p, 1.9, dt)) p.state = IN; }
    else { p.wx = midX(town, to); p.wz = midZ(town, to); step(p, 1.9, dt); }
  }
  /** Keeps people off each other's toes, and lets those with time to spare stop for a chat. */
  function mingle(dt) {
    for (let i = 0; i < MOST; i++) {
      const a = people[i];
      if (!a.used || a.state < WALK || a.state > PLAY) continue;
      for (let j = i + 1; j < MOST; j++) {
        const b = people[j];
        if (!b.used || b.state < WALK || b.state > PLAY || b.town !== a.town) continue;
        const dx = b.x - a.x, dz = b.z - a.z, dd = dx * dx + dz * dz;
        if (dd > 0.12) continue;
        const d = Math.sqrt(dd) || 0.001, room = 0.065 * (a.size + b.size);
        if (d < room) {
          const push = (room - d) * Math.min(1, dt * 8) / d, sx = dx * push - dz * push * 0.6, sz = dz * push + dx * push * 0.6; // a little sideways, or they would block each other
          if (a.state !== DO && a.state !== TALK) shove(a, -sx, -sz);
          if (b.state !== DO && b.state !== TALK) shove(b, sx, sz);
        } else if (!reducedMotion && dark === 'day' && d > 0.16 && a.idleNow && b.idleNow && a.shy <= 0 && b.shy <= 0 && a.state <= DO && b.state <= DO && !a.leaving && !b.leaving) {
          a.shy = b.shy = between(12, 30);
          if (random() < 0.6) { a.partner = b; b.partner = a; a.back = a.state; b.back = b.state; a.state = b.state = TALK; a.timer = b.timer = between(4, 9); }
        }
      }
    }
  }
  function shove(p, dx, dz) {
    const x = p.x + dx, z = p.z + dz, i = tileAt(p.town, x + Math.sign(dx) * 0.07, z + Math.sign(dz) * 0.07);
    if (i >= 0 && p.town.walk[i]) { p.x = x; p.z = z; }
  }
  /** Height of the ground: the paving of a road is a little higher than the earth beside it. */
  function floor(p) {
    const { town } = p, i = tileAt(town, p.x, p.z), kind = i < 0 ? 0 : town.walk[i];
    if (kind !== ROAD) return 0;
    const x = p.x - midX(town, i), z = p.z - midZ(town, i), m = town.mask[i], nx = Math.abs(x) < 0.2, nz = Math.abs(z) < 0.2;
    return nx && nz || nz && m & (x > 0 ? 2 : 4) || nx && m & (z > 0 ? 1 : 8) ? 0.036 : 0;
  }

  /** Bends the limbs: p.armL and so on, from what p does and how fast it goes. */
  function pose(p, dt) {
    const c = p.clock, calm = reducedMotion ? 0.35 : 1;
    let armL = 0.08, armR = 0.08, legs = 0, lean = 0, turn = 0, nod = 0, tilt = null, spread = 0.12, hop = 0;
    const moving = p.speed > 0.02;
    if (moving) {
      p.phase += Math.min(p.speed, 0.95) * dt * 33 / p.size;
      const s = Math.sin(p.phase), run = p.speed > 0.48 ? 1 : 0;
      legs = s * (0.62 + run * 0.25); armL = -s * (0.5 + run * 0.4); armR = s * (0.5 + run * 0.4); hop = Math.abs(Math.cos(p.phase)) * (0.007 + run * 0.007); lean = 0.05 + run * 0.13;
    } else p.phase = 0;
    const doing = !moving && p.state === DO ? p.motion : -1;
    // One stroke: up slowly, down fast, a short rest.
    const stroke = rate => { const k = c * rate % 1; return k < 0.55 ? ease(k / 0.55) : k < 0.68 ? 1 - ease((k - 0.55) / 0.13) : 0; };
    if (p.state === TALK && !moving) {
      const mine = Math.floor(c * 0.55 + (p.partner?.i > p.i ? 1 : 0)) % 2;
      armR = mine ? 0.9 + Math.sin(c * 6) * 0.35 : 0.15; armL = mine ? 0.5 + Math.sin(c * 4.3) * 0.3 : 0.15; nod = mine ? 0 : Math.max(0, Math.sin(c * 5)) * 0.16; hop = mine ? Math.abs(Math.sin(c * 6)) * 0.003 : 0;
    } else if (p.state === PLAY && !moving) { armL = armR = 2.6 + Math.sin(c * 9) * 0.3; spread = 0.35; hop = Math.abs(Math.sin(c * 6.5)) * 0.022; }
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

    // What is carried decides where the arms are.
    const h = p.hold;
    if (doing === -1 || h === T.basket || h === T.crate) {
      if (h === T.basket || h === T.crate) { armL = 1.05; if (doing !== M.sell || armR < 2) armR = 1.05; spread = -0.22; }
      else if (h === T.log) { armR = 2.35; spread = 0.12; }
      else if (h === T.sack) { armR = 2.2; armL = 0.35; lean += 0.2; }
      else if (h === T.spear) { armR = 0.55; tilt = 0.05; spread = 0.16; }
      else if (h === T.balloon) { armR = 0.75; tilt = -0.12 + Math.sin(c * 2) * 0.08; }
      else if (h === T.axe || h === T.pick || h === T.hoe || h === T.broom || h === T.rodUp || h === T.hammer) { armR = 1.45; tilt = -0.75; } // over the shoulder
      else if (h === T.can) { armR *= 0.3; tilt = 0; }
      else if (h === T.mug || h === T.flowers) { armR = 1.0; tilt = 0; }
      else if (h === T.sickle) tilt = 0.4;
    } else if (h === T.spear && doing !== M.drill) { armR = 0.55; tilt = 0.05; }
    else if (h === T.flowers || h === T.can) { tilt = 0; }
    else if (h === T.balloon) { armR = 0.75; tilt = Math.sin(c * 2) * 0.1; }
    // Poses melt into each other.
    const k = Math.min(1, dt * 14), tool = tilt === null ? 0 : -tilt - armR;
    p.armL += (armL - p.armL) * k; p.armR += (armR - p.armR) * k; p.legs += (legs - p.legs) * Math.min(1, dt * 25); p.lean += (lean - p.lean) * k;
    p.turn += (turn - p.turn) * k; p.nod += (nod - p.nod) * k; p.tilt += (tool - p.tilt) * k; p.spread += (spread - p.spread) * k; p.hop += (hop - p.hop) * Math.min(1, dt * 25);
  }

  function live(p, dt, night) {
    p.clock += dt; p.shy -= dt; p.speed = 0;
    switch (p.state) {
      case HIDDEN:
        if ((p.timer -= dt) <= 0) { if (p.leaving) p.used = false; else if (atDoor(p)) { p.state = OUT; p.y = 0; } else p.timer = 2; }
        return;
      case OUT:
        p.wx = p.gx; p.wz = p.gz;
        p.scale = Math.min(1, p.scale + dt * 4);
        if (reducedMotion) { p.x = p.gx; p.z = p.gz; p.state = THINK; } else if (step(p, p.pace, dt)) p.state = THINK;
        break;
      case IN:
        p.scale -= dt * 6;
        if (p.scale <= 0) { p.scale = 0; if (p.leaving) p.used = false; p.state = HIDDEN; p.timer = dark === 'day' ? between(1, 4) : 1e9; p.hold = 0; return; }
        break;
      case THINK:
        if (dark !== 'day' && !p.soldier) p.state = IN; else if (budget > 0) { budget--; decide(p); }
        break;
      case WALK:
        if (step(p, p.pace * (p.hold === T.log || p.hold === T.sack || p.hold === T.crate ? 0.8 : 1), dt)) { if (p.step >= p.steps) arrive(p); else { p.step++; aim(p); } }
        break;
      case JUMP: // calm motion: gone here, back there
        if (!p.jumped) { if ((p.scale -= dt * 5) <= 0) { p.scale = 0; p.jumped = 1; p.x = p.gx; p.z = p.gz; p.yaw = Math.atan2(p.faceX - p.x, p.faceZ - p.z); } }
        else if ((p.scale += dt * 5) >= 1) arrive(p);
        break;
      case DO:
        face(p, p.faceX, p.faceZ, dt);
        if ((p.timer -= dt) <= 0) finished(p);
        break;
      case TALK: {
        const o = p.partner;
        if (!o || !o.used || o.partner !== p || o.state !== TALK || (p.timer -= dt) <= 0) { p.partner = null; p.state = p.back; if (p.back === DO) p.timer = 1 + random() * 3; break; }
        face(p, o.x, o.z, dt);
        break;
      }
      case PLAY:
        play(p, dt);
        if ((p.timer -= dt) <= 0) p.state = THINK;
        break;
      case DODGE:
        if (step(p, 2.6, dt)) p.state = THINK;
        break;
      case RUSH: rush(p, dt, night); break;
    }
    if (p.state !== IN && p.state !== OUT && p.state !== JUMP) p.scale = Math.min(1, p.scale + dt * 4);
    p.y += (floor(p) - p.y) * Math.min(1, dt * 14);
    pose(p, dt);
  }

  function clockwork(night) {
    peak = Math.max(night, dark === 'day' ? 0 : peak);
    if (dark === 'day' && night > 0.04) {
      dark = 'evening'; peak = night;
      for (const p of people) if (p.used && !p.soldier) { if (p.state === HIDDEN) p.timer = 1e9; else p.state = reducedMotion ? IN : RUSH; p.partner = null; p.hold = 0; }
    } else if (dark === 'evening' && night < peak * 0.6) {
      dark = 'day'; peak = 0; dawn = true; // wait: until it is light, or the evening would start again
      for (const p of people) if (p.used && !p.soldier) { if (p.state !== HIDDEN) { p.state = HIDDEN; p.scale = 0; } p.timer = reducedMotion ? 0.1 : between(0, 2.6); }
    }
  }

  /** night: how dark it is, 0..1. season: its id. x, z: the spot on the ground the player looks at. */
  function update(t, dt, { night = 0, season: now, x = 0, z = 0 } = {}) {
    now = now?.id ?? now; dt = Math.max(0, dt); // the first frame can be stamped before the clock started
    time.value = t; view.x = x; view.z = z; budget = 3;
    if (now && now !== season) { season = now; for (const p of people) if (p.used) changeHat(p); wait = 0; }
    if (dawn) { if (night < 0.03) dawn = false; } else clockwork(night);
    if ((wait -= dt) <= 0 && dark === 'day' && towns.size) { wait = 1.5; measure(); recruit(false); }
    let n = 0;
    for (const p of people) {
      if (!p.used) continue;
      live(p, dt, night);
      if (p.used && p.scale > 0.01) write(n++, p);
    }
    mingle(dt);
    geometry.instanceCount = n;
    if (n) buffer.needsUpdate = true;
  }
  function write(n, p) {
    const o = n * FLOATS, d = data;
    d[o] = p.x; d[o + 1] = p.y + p.hop; d[o + 2] = p.z; d[o + 3] = p.yaw;
    d[o + 4] = p.armL; d[o + 5] = p.armR; d[o + 6] = p.legs; d[o + 7] = p.lean;
    d[o + 8] = p.turn; d[o + 9] = p.nod; d[o + 10] = p.tilt; d[o + 11] = p.size * p.scale;
    d[o + 12] = p.hat; d[o + 13] = p.hair; d[o + 14] = p.hold; d[o + 15] = p.dress;
    d[o + 16] = p.skin; d[o + 17] = p.top; d[o + 18] = p.bottom; d[o + 19] = p.hairColor;
    d[o + 20] = p.accent; d[o + 21] = p.spread;
  }
  /** Call right before world.warmUp(): draws one person, so the shaders are ready before play. The next update() takes it away. */
  function warm() {
    data.fill(0, 0, FLOATS); data[11] = 1;
    geometry.instanceCount = 1; buffer.needsUpdate = true;
  }
  return { sync, update, warm };
}
