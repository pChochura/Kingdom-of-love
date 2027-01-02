// The villagers: who is outside and what they do there. They follow the state of the kingdoms but never change it.
// How they look and move is in person.js. Also here: the horse carts that bring goods over good roads, all of them one instanced mesh too.
import * as THREE from 'three';
import { HANDHELD, PALETTE as P, matte, rngFrom, box, cyl, ball, group } from './kit.js';
import { LANDS, TYPES, SIZE, hasDoor, landAt, roomIn, spanOf, tilesOf } from '../rules/kingdom.js';
import { boxOf, massOf } from '../rules/land/lands.js';
import { buildCart, CART_LOAD } from './models/crafts.js';
import { STEEL, CUT, bead, aLog, aSack, aBasket } from './models/piles.js';
import { ACCENTS, BOTTOMS, CLOTHES, HAIRS, HAIR_COLORS, HATS, M, SKINS, T, TOPS, createCrowd, ink, newBody, pose } from './person.js';
import { misty } from './figures.js';
import { residentsOf } from '../rules/residents.js';
import { errandsOf } from '../rules/errands.js';

const MOST = 90, HALF = (SIZE - 1) / 2, TAU = Math.PI * 2;
/** Share of the inhabitants that is outside. */
const OUTSIDE = { spring: 0.7, summer: 0.85, autumn: 0.6, winter: 0.35 };
/** Most people outside in a rival's town. */
const RIVAL_CROWD = 12;

// ---------- what people do ----------
/** What the hands do at each workplace: motion and tool. */
const WORK = {
  Sawmill: [['chop', 'axe'], ['chop', 'axe']], Mill: [['bend', 'none'], ['sweep', 'broom']], Granary: [['bend', 'none'], ['sweep', 'broom']],
  Church: [['read', 'book'], ['sweep', 'broom']], Library: [['read', 'book']], Nursery: [['water', 'pour'], ['hoe', 'hoe']], Farm: [['hoe', 'hoe'], ['reap', 'sickle']],
  Bathhouse: [['sweep', 'broom'], ['bend', 'none']], TeaGarden: [['reap', 'sickle'], ['tend', 'none']],
  InstrumentMaker: [['hammer', 'hammer'], ['tend', 'none']],
  Apiary: [['tend', 'none'], ['sell', 'basket']], Fishery: [['sell', 'basket'], ['tend', 'none']], Harbour: [['bend', 'none'], ['hammer', 'hammer']],
  Lighthouse: [['sweep', 'broom']], Station: [['read', 'book']], Bank: [['read', 'book'], ['sell', 'none']], Landing: [['hammer', 'hammer'], ['bend', 'none']], Market: [['sell', 'none'], ['sell', 'basket']], Inn: [['drink', 'mug'], ['sweep', 'broom']],
  Vineyard: [['reap', 'sickle'], ['tend', 'none']], Quarry: [['mine', 'pick']], Pearlery: [['tend', 'none'], ['sell', 'basket']], Guildhall: [['read', 'book'], ['hammer', 'hammer']], Monument: [['sweep', 'broom']],
  Carpenter: [['hammer', 'hammer'], ['bend', 'none']], Weaver: [['tend', 'none'], ['sell', 'basket']], ShepherdHut: [['tend', 'none'], ['bend', 'none']], Stable: [['tend', 'none'], ['sweep', 'broom']],
  Glassworks: [['bend', 'none'], ['hammer', 'hammer']], Forge: [['hammer', 'hammer']], DigSite: [['hoe', 'hoe'], ['mine', 'pick']], Museum: [['read', 'book'], ['sweep', 'broom']], IceCellar: [['bend', 'none']], SledgeRun: [['bend', 'none'], ['sweep', 'broom']],
};
const workOf = f => WORK[f.type] ?? [['sweep', 'broom']];
const CHORE = { water: ['water', 'pour'], harvest: ['reap', 'sickle'], tend: ['tend', 'none'], haul: ['bend', 'none'], repair: ['hammer', 'hammer'] };
/** What a tool turns into while its owner walks. */
const ON_THE_WAY = { [T.pour]: T.can, [T.book]: T.none, [T.rod]: T.rodUp };
const LOAD = { Timber: T.log, Flour: T.sack, Honey: T.basket, Fish: T.basket, Wine: T.crate, Stone: T.crate, Pearls: T.basket, Glass: T.crate, Iron: T.crate, Tea: T.basket, Instruments: T.crate, Wool: T.sack, Milk: T.can, Cloth: T.sack, Cheese: T.basket, Furniture: T.crate, Truffles: T.basket };
/** Worth a walk: what there is to do for someone without work. */
const SIGHTS = { Monument: ['admire', 'flowers'], Well: ['bend', 'can'], Pond: ['fish', 'rod'], Canal: ['fish', 'rod'], Market: ['idle', 'basket'], Inn: ['drink', 'mug'], Church: ['admire', 'none'], Library: ['read', 'book'], Plaza: ['idle', 'none'], GreatOak: ['read', 'book'], Guildhall: ['idle', 'none'], Tree: ['admire', 'none'], HotSpring: ['bend', 'none'], AncientTree: ['admire', 'none'] };
/** Where people go in, in their free time by day. In the evening many who are close go to church or to the inn instead of straight home. */
const VISITS = new Set(['Church', 'Library', 'Inn', 'Museum', 'Bathhouse']), EVENINGS = new Set(['Church', 'Inn']);
const CLOSE_BY = 8; // how long the way there may be in the evening, see flood()
const POSTS = new Set(['Barracks', 'Watchtower']);

const HIDDEN = 0, OUT = 1, IN = 2, THINK = 3, WALK = 4, DO = 5, TALK = 6, PLAY = 7, DODGE = 8, RUSH = 9, JUMP = 10; // states
const DX = [0, 1, -1, 0, 1, -1, 1, -1], DY = [1, 0, 0, -1, 1, 1, -1, -1]; // sides: front first, as it faces the usual camera; then the corners
const OPEN = 1, ROAD = 2;
const random = Math.random, between = (a, b) => a + random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const ease = k => k * k * (3 - 2 * k);
const wrap = a => a - TAU * Math.round(a / TAU);

// ---------- the carts ----------
const CARTS = HANDHELD ? 3 : 6, RIDE = 8; // most carts at once, numbers per cart
const SIDE = 0.13, GRAIN = 0.04, AXLE = 0.15; // how far right of the middle they keep, distance between two points of a round trip, from the middle to an axle
const PAVING = 0.036; // height of the road
const L = { none: 0, logs: 1, sacks: 2, baskets: 3, hay: 4, planks: 5, wool: 6, milk: 7 };
/** What stands on a cart that comes from here. */
const CARGO = { Tree: 'logs', Conifer: 'logs', Cherry: 'logs', Nursery: 'logs', Wheat: 'sacks', Pasture: 'hay', Clover: 'hay', Sawmill: 'planks' };
const cargoOf = (from, to) => L[from.type === 'Walnut' ? to.type === 'Sawmill' ? 'logs' : 'baskets' : from.type === 'Farm' ? to.type === 'Weaver' ? 'wool' : 'milk' : CARGO[from.type] ?? 'sacks'];

/** Horse, cart and every load in one geometry. aPart: 0 stays still, 1 and 2 legs, 3 and 4 wheels, 10 and more loads. */
function buildCarts() {
  const position = [], normal = [], color = [], parts = [], spot = new THREE.Color(), v = new THREE.Vector3();
  const add = (root, partOf) => {
    root.updateMatrixWorld(true);
    root.traverse(m => {
      if (!m.isMesh) return;
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(), { color: c } = g.attributes;
      g.applyMatrix4(m.matrixWorld); if (!c) { g.computeVertexNormals(); spot.set(m.userData.color); }
      for (let i = 0; i < g.attributes.position.count; i++) {
        v.fromBufferAttribute(g.attributes.position, i); position.push(v.x, v.y, v.z);
        normal.push(g.attributes.normal.getX(i), g.attributes.normal.getY(i), g.attributes.normal.getZ(i));
        c ? color.push(c.getX(i), c.getY(i), c.getZ(i)) : color.push(spot.r, spot.g, spot.b);
        parts.push(partOf(v));
      }
      g.dispose(); m.geometry.dispose();
    });
  };
  // The cart comes as one piece: where a corner is says what it belongs to.
  add(buildCart(), ({ x, y, z }) => {
    for (const [k, at] of [[3, -0.057], [4, -0.213]]) if (Math.abs(x) > 0.08 && Math.hypot(y - 0.05, z - at) < 0.056) return k;
    for (const at of [0.236, 0.104]) if (y < 0.105 && Math.abs(x) < 0.045 && Math.abs(z - at) < 0.02) return (x > 0) === (at > 0.2) ? 1 : 2;
    return 0;
  });
  const [X, Y, Z] = CART_LOAD, load = (id, ...meshes) => { const root = group(...meshes); root.position.set(X, Y, Z); add(root, () => 10 + id); };
  load(L.logs, ...[[-0.044, 0.023], [0.001, 0.0235], [0.045, 0.023], [-0.021, 0.061], [0.023, 0.062]].flatMap(([x, y], i) => aLog([x, y, i % 2 * 0.014 - 0.007], 0.25)));
  load(L.sacks, ...[[-0.012, 0.05, 0.085], [0.016, 0.051, 0], [-0.01, 0.05, -0.085], [0.006, 0.118, 0.035]].flatMap(aSack));
  load(L.baskets, ...[0.088, 0, -0.088].flatMap((z, i) => aBasket([i % 2 * 0.02 - 0.01, 0.001, z])));
  load(L.hay, ball(0.068, '#c9c25a', [0, 0.034, 0], { scale: [1, 0.85, 1.85] }), ball(0.05, '#a9bf58', [0.008, 0.077, -0.022], { scale: [1.05, 0.7, 1.7] }), bead(0.03, '#dccb6a', [-0.02, 0.075, 0.075]));
  load(L.planks, ...[P.woodLight, CUT, P.woodLight, CUT, P.woodLight].map((c, i) => box(0.122 - i % 2 * 0.012, 0.0125, 0.29 - i % 3 * 0.01, c, [i % 2 * 0.006 - 0.003, i * 0.0155 + 0.002, 0])));
  load(L.wool, ...[[-0.026, 0.04, 0.085], [0.03, 0.038, 0.05], [-0.028, 0.038, 0], [0.028, 0.04, -0.035], [-0.02, 0.04, -0.088], [0.002, 0.082, 0.03], [0, 0.08, -0.04]].map(([x, y, z], i) => ball(0.045, i % 2 ? '#fff8ea' : '#efe4cf', [x, y, z], { scale: [1, 0.9, 1.1], detail: i > 4 ? 1 : 0 })));
  load(L.milk, ...[-1, 1].flatMap(s => [-0.08, 0, 0.08].flatMap(z => [cyl(0.026, 0.028, 0.056, STEEL, [s * 0.034, 0.001, z], { sides: 6 }), cyl(0.019, 0.017, 0.02, '#8d98a3', [s * 0.034, 0.057, z], { sides: 5 })])));
  const geometry = new THREE.InstancedBufferGeometry(), put = (name, list, n) => geometry.setAttribute(name, new THREE.Float32BufferAttribute(list, n));
  put('position', position, 3); put('normal', normal, 3); put('color', color, 3); put('aPart', parts, 1);
  return geometry;
}
const HARNESS = `#include <common>
  attribute float aPart; attribute vec4 iPlace, iRide; // iRide: size, legs, wheels, load (the fraction says how much of it)
  vec3 rock( vec3 v, float a ) { float s = sin( a ), c = cos( a ); return vec3( v.x, v.y * c - v.z * s, v.z * c + v.y * s ); }
  void takeCart( inout vec3 p, inout vec3 n ) {
    vec3 at = vec3( 0.0 ); float a = 0.0;
    if ( aPart > 9.5 ) { at = vec3( ${CART_LOAD.map(v => v.toFixed(4)).join(', ')} ); p = abs( floor( iRide.w ) - aPart + 10.0 ) < 0.5 ? at + ( p - at ) * min( 1.0, fract( iRide.w ) * 1.02 ) : vec3( 0.0 ); }
    else if ( aPart > 2.5 ) { at = vec3( 0.0, 0.05, aPart < 3.5 ? -0.057 : -0.213 ); a = iRide.z; }
    else if ( aPart > 0.5 ) { at = vec3( 0.0, 0.1, position.z > 0.17 ? 0.236 : 0.104 ); a = aPart < 1.5 ? iRide.y : -iRide.y; }
    p = rock( p - at, a ) + at; n = rock( n, a );
    float s = sin( iPlace.w ), c = cos( iPlace.w );
    p *= iRide.x; p = vec3( p.x * c + p.z * s, p.y, p.z * c - p.x * s ) + iPlace.xyz; n = vec3( n.x * c + n.z * s, n.y, n.z * c - n.x * s );
  }`;

/** The way there on the right side of the road, a turn, the way back and a turn: points at equal distances. unload: the point beside the user, home: where the last turn begins. */
function roundTrip(path) {
  const x = [], z = [], tiles = path.map(([i, j]) => [i - HALF, j - HALF]), last = tiles.length - 1;
  let px, pz, over = 0;
  const to = (qx, qz) => {
    if (x.length === 0) { x.push(qx); z.push(qz); }
    else { const d = Math.hypot(qx - px, qz - pz); let at = GRAIN - over; for (; at <= d; at += GRAIN) { x.push(px + (qx - px) * at / d); z.push(pz + (qz - pz) * at / d); } over = GRAIN - (at - d); }
    px = qx; pz = qz;
  };
  const leg = way => {
    for (let k = 0; k <= last; k++) {
      const [cx, cz] = way[k], [bx, bz] = way[k - 1] ?? [2 * cx - way[1][0], 2 * cz - way[1][1]], [nx, nz] = way[k + 1] ?? [2 * cx - bx, 2 * cz - bz];
      const ax = cx - bx, az = cz - bz, ox = nx - cx, oz = nz - cz;
      if (ax === ox && az === oz) { to(cx - az * SIDE, cz + ax * SIDE); continue; }
      const mx = cx - (az + oz) * SIDE, mz = cz + (ax + ox) * SIDE, r = ax * oz - az * ox > 0 ? 0.24 : 0.36; // to the right it is a tighter corner
      for (let i = 0; i <= 8; i++) { const u = i / 8, a = (1 - u) ** 2 * r, b = u * u * r; to(mx - ax * a + ox * b, mz - az * a + oz * b); }
    }
    const [cx, cz] = way[last], dx = cx - way[last - 1][0], dz = cz - way[last - 1][1], end = x.length - 1;
    for (let i = 1; i <= 12; i++) { const c = Math.cos(i / 12 * Math.PI) * SIDE, s = Math.sin(i / 12 * Math.PI) * SIDE; to(cx - dz * c + dx * s, cz + dx * c + dz * s); }
    return end;
  };
  const unload = leg(tiles), home = leg(tiles.slice().reverse());
  if (Math.hypot(x.at(-1) - x[0], z.at(-1) - z[0]) < GRAIN / 2) { x.pop(); z.pop(); }
  return { x: Float32Array.from(x), z: Float32Array.from(z), n: x.length, unload, home };
}

/** Carts on the good roads of the player. Without deliveries nothing is drawn and nothing is worked out. */
function createCarts(scene, people, reducedMotion) {
  const geometry = buildCarts(), data = new Float32Array(CARTS * RIDE), buffer = new THREE.InstancedInterleavedBuffer(data, RIDE).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('iPlace', new THREE.InterleavedBufferAttribute(buffer, 4, 0)); geometry.setAttribute('iRide', new THREE.InterleavedBufferAttribute(buffer, 4, 4));
  geometry.instanceCount = 0;
  const paint = matte.clone(), shade = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  paint.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', HARNESS).replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normal, driven = position; takeCart( driven, objectNormal );').replace('#include <begin_vertex>', 'vec3 transformed = driven;');
  };
  shade.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', HARNESS).replace('#include <begin_vertex>', 'vec3 transformed = position, bent = vec3( 0.0, 1.0, 0.0 ); takeCart( transformed, bent );'); };
  const mesh = new THREE.Mesh(geometry, misty(paint));
  Object.assign(mesh, { customDepthMaterial: shade, castShadow: true, receiveShadow: true, frustumCulled: false, visible: false });
  scene.add(mesh);

  const carts = Array.from({ length: CARTS }, (_, i) => ({ i, route: null, trip: null, at: 0, x: 0, z: 0, yaw: 0, fx: 0, fz: 1, speed: 0, limit: 1, held: 0, patience: 4, bold: 0, timer: 0, scale: 0, load: 0, full: 0, leaving: false, retire: false, bend: 0, wheel: 0, gait: 0 }));
  let game = null, routes = [], found = [], todo = [], scanning = false, wait = 0, tick = 0, fresh = false;
  const isRoad = ([x, y]) => game.figureAt(x, y)?.type === 'Road';

  /** After every change. The routes are asked for later, a few per picture. */
  function sync(now) {
    if (now !== game) { game = now; routes = []; for (const c of carts) c.route = null; fresh = true; }
    for (const c of carts) if (c.route && !c.route.path.every(isRoad)) c.leaving = true; // something else stands on its way
    const beside = new Set();
    for (const f of game.figures) if (f.type === 'Road' && f.level > 1) for (let s = 0; s < 4; s++) { const o = game.figureAt(f.x + DX[s], f.y + DY[s]); if (o && o.type !== 'Road' && !TYPES[o.type].maxLife) beside.add(o); }
    todo = [...beside]; found = []; scanning = todo.length > 0 || routes.length > 0;
  }
  function scan() {
    const start = performance.now();
    while (todo.length && performance.now() - start < 0.5) {
      const to = todo.pop();
      for (const { figure, path } of game.deliveries(to)) {
        if (path.length < 2) continue; // next door: nowhere to drive
        found.push({ key: `${to.x},${to.y},${figure.x},${figure.y}:${path.join(' ')}`, to, path, cargo: cargoOf(figure, to), tiles: new Set(path.map(String)), away: 0 });
      }
    }
    if (todo.length) return;
    scanning = false; routes = found; found = [];
    for (const c of carts) if (c.route) c.route = routes.find(r => r.key === c.route.key) ?? c.route;
    wait = 0;
  }
  /** Gives the routes near the view a cart, never many on the same road. */
  function choose(view) {
    const picked = [], away = ([x, y]) => Math.hypot(x - HALF - view.x, y - HALF - view.z);
    const driven = new Set(carts.map(c => c.route));
    for (const r of routes) r.away = Math.min(away(r.path[0]), away(r.path.at(-1))) - (driven.has(r) ? 3 : 0);
    while (picked.length < CARTS) {
      let best = null, least = Infinity;
      for (const r of routes) {
        if (picked.includes(r)) continue;
        let near = 0, score = r.away;
        for (const o of picked) { if (o.to === r.to) score += 3; if (r.path.some(q => o.tiles.has(String(q)))) { near++; score += 2; } }
        if (near + 1 <= Math.ceil(r.path.length / 2) && score < least) { least = score; best = r; }
      }
      if (!best) break;
      picked.push(best);
    }
    for (const c of carts) if (c.route && !picked.includes(c.route)) { c.retire = true; if (Math.hypot(c.x - view.x, c.z - view.z) > 20) c.leaving = true; } else c.retire = false;
    for (const r of picked) if (!carts.some(c => c.route === r)) { const c = carts.find(c => !c.route); if (!c) break; start(c, r, fresh || r.away > 12); }
    fresh = false;
  }
  /** anywhere: nobody saw it start, so it can be on its way already. */
  function start(c, route, anywhere) {
    const trip = roundTrip(route.path);
    Object.assign(c, { route, trip, speed: 0, limit: 1, held: 0, bold: 0, timer: 1.5, scale: reducedMotion ? 1 : 0, load: route.cargo, full: 1, leaving: false, retire: false });
    for (let tries = 0; tries < 6; tries++) {
      c.at = anywhere && !reducedMotion && tries < 5 ? Math.floor(random() * trip.n) : 0;
      place(c);
      if (!carts.some(o => o !== c && o.route && Math.hypot(o.x - c.x, o.z - c.z) < 0.7)) { if (c.at) { c.timer = 0; c.full = c.at < trip.unload ? 1 : 0; } return; }
    }
    c.route = null; // no room to start: the next time
  }
  /** Both axles stay on the way, so the cart swings through a corner like a real one. */
  function place(c) {
    const { x, z, n } = c.trip, point = (at, list) => { const i = Math.floor(at), a = list[(i % n + n) % n]; return a + (list[((i + 1) % n + n) % n] - a) * (at - i); };
    const fx = point(c.at + AXLE / GRAIN, x), fz = point(c.at + AXLE / GRAIN, z), bx = point(c.at - AXLE / GRAIN, x), bz = point(c.at - AXLE / GRAIN, z), d = Math.hypot(fx - bx, fz - bz) || 1;
    c.x = (fx + bx) / 2; c.z = (fz + bz) / 2; c.fx = (fx - bx) / d; c.fz = (fz - bz) / d; c.yaw = Math.atan2(c.fx, c.fz); c.bend = 1 - d / (2 * AXLE);
  }
  /** How fast it may go with what is in front of it. */
  function lookAhead(c) {
    let free = Infinity;
    const see = (o, room, wide) => { const dx = o.x - c.x, dz = o.z - c.z, f = dx * c.fx + dz * c.fz; if (f > 0.1 && f < room + 0.5 && Math.abs(dx * c.fz - dz * c.fx) < wide) free = Math.min(free, f - room); };
    for (const o of carts) if (o !== c && o.route && (o.fx * c.fx + o.fz * c.fz > 0.3 || o.i < c.i)) see(o, 0.66, 0.15);
    // It turns at home only when nobody is being loaded there.
    const { x, z, home } = c.trip;
    if (c.at > home - 0.45 / GRAIN && c.at < home + 1 && carts.some(o => o !== c && o.route && Math.hypot(o.x - x[0], o.z - z[0]) < 0.62 && o.fx * (x[1] - x[0]) + o.fz * (z[1] - z[0]) > 0)) free = 0;
    const cart = free < 0.1;
    for (const p of people) if (p.used && p.scale > 0.3) see(p, 0.38, 0.13);
    c.patience = cart ? 9 : 4;
    c.limit = free === Infinity ? 1 : clamp(free * 1.4, 0, 1);
  }
  function drive(c, dt) {
    if (c.leaving) { if ((c.scale -= dt * 2.5) <= 0) c.route = null; return; }
    c.scale = Math.min(1, c.scale + dt * 2.5);
    if (reducedMotion) return;
    const { trip } = c, there = c.at < trip.unload;
    if (c.timer > 0) { // beside the source it is loaded, beside the user unloaded
      c.timer -= dt; c.speed = 0; c.full = clamp(c.full + (c.at === 0 ? dt : -dt) * 1.6, 0, 1);
      return;
    }
    if ((tick + c.i) % 4 === 0) lookAhead(c);
    // Whoever stands in the way for long does not mean to go: slowly past.
    if (c.limit < 0.1) { if ((c.held += dt) > c.patience) c.bold = 2; } else c.held = 0;
    c.bold -= dt;
    const left = ((there ? trip.unload : trip.n) - c.at) * GRAIN, want = Math.min((there ? 0.42 : 0.48) * (1 - Math.min(0.6, c.bend * 2.5)), Math.sqrt(left * 0.9) + 0.03, c.bold > 0 ? Math.max(0.14, c.limit) : c.limit);
    c.speed += clamp(want - c.speed, -1.6 * dt, 0.45 * dt);
    const go = Math.max(0, c.speed) * dt;
    c.at += go / GRAIN; c.wheel = (c.wheel + go / 0.05) % TAU; c.gait = (c.gait + go * 26) % TAU;
    if (go * 1.001 >= left) { c.at = there ? trip.unload : 0; c.timer = 2.2; if (c.at === 0 && c.retire) c.leaving = true; }
    place(c);
  }
  function update(dt, day, view) {
    if (!game) return;
    if (scanning) scan();
    if (!routes.length && !mesh.visible) return;
    if (!day) for (const c of carts) c.leaving = true;
    else if ((wait -= dt) <= 0 && !scanning) { wait = 2; choose(view); }
    let n = 0; tick++;
    for (const c of carts) {
      if (!c.route) continue;
      drive(c, dt);
      if (!c.route || c.scale < 0.01) continue;
      const o = n++ * RIDE;
      data[o] = c.x; data[o + 1] = PAVING; data[o + 2] = c.z; data[o + 3] = c.yaw;
      data[o + 4] = c.scale; data[o + 5] = Math.sin(c.gait) * Math.min(0.5, c.speed * 1.6); data[o + 6] = c.wheel; data[o + 7] = c.full > 0.01 ? c.load + ease(c.full) * 0.99 : 0;
    }
    geometry.instanceCount = n; mesh.visible = n > 0;
    if (n) buffer.needsUpdate = true;
  }
  /** Shows one cart, so that its shaders are ready before play. */
  function warm() { data.fill(0, 0, RIDE); data[4] = 1; geometry.instanceCount = 1; mesh.visible = true; buffer.needsUpdate = true; }
  return { sync, update, warm };
}

export function createPeople(scene, { reducedMotion = false } = {}) {
  const crowd = createCrowd(scene, MOST);

  // ---- the crowd: a fixed set of people, used again and again
  const people = Array.from({ length: MOST }, (_, i) => ({
    i, used: false, state: HIDDEN, timer: 0, town: null, home: null, work: null, chore: null, inside: null, enter: null, vigil: false, id: '', name: '', woman: false, bed: null, soldier: false, child: false, leaving: false, idleNow: false,
    ...newBody(), pace: 0.36, lane: 0.1, phase: random() * TAU, clock: random() * 50,
    path: new Uint16Array(100), steps: 0, step: 0, wx: 0, wz: 0, gx: 0, gz: 0, target: null, faceX: 0, faceZ: 0,
    motion: 0, tool: 0, stay: 0, load: 0, sink: null, partner: null, back: 0, nr: 0, shy: 0, vx: 0, vz: 0, jumped: 0,
    ownHat: 0,
  }));
  const towns = new Map(); // land -> town
  const carts = createCarts(scene, people, reducedMotion);
  let current = null, season = 'spring', view = { x: 0, z: 0 }, nearest = null, absent = null, dark = 'day', dawn = false, low = 0, peak = 0, wait = 0, budget = 0;

  // ---- towns: which tiles people can walk on, and what stands beside them
  function survey(town, residents, errands) {
    const { lands, size: n, deep, figures, walk, mask, near } = town, tiles = n * deep, mine = (x, y) => lands.includes(landAt(x, y)), whole = lands.length === 1 && !lands[0].shape && n * deep === lands[0].size ** 2;
    figures.fill(null); near.fill(0); mask.fill(0);
    Object.assign(town, { homes: [], posts: [], sights: [], visits: [], plaza: null, population: 0, open: 0 });
    for (const f of town.kingdom.figures) {
      if (TYPES[f.type].onTop) continue; // it stands on something else
      const x = f.x - town.x, y = f.y - town.y, [w, h] = spanOf(f);
      if (!mine(f.x, f.y)) continue;
      for (const [i, j] of tilesOf(f)) figures[(j - town.y) * n + i - town.x] = f;
      for (let j = Math.max(0, y - 1); j <= Math.min(deep - 1, y + h); j++) for (let i = Math.max(0, x - 1); i <= Math.min(n - 1, x + w); i++) near[j * n + i] = 1;
    }
    for (let i = 0; i < tiles; i++) {
      const f = figures[i];
      if (!whole && !mine(town.x + i % n, town.y + Math.floor(i / n))) { walk[i] = 0; continue; }
      // Wild land has trees and rocks of its own: people stay on the ground the town has cleared.
      walk[i] = !f ? near[i] && OPEN : f.type === 'Road' ? ROAD : 0;
      if (walk[i]) town.open++;
      if (walk[i] === ROAD) for (let s = 0; s < 4; s++) { const o = figures[beside(town, i, s)]; if (o && TYPES[o.type].road) mask[i] |= 1 << s; }
    }
    for (let i = 0; i < tiles; i++) {
      const f = figures[i]; town.door[i] = -1;
      if (walk[i]) for (let s = 3; s >= 0; s--) { const o = figures[beside(town, i, s)]; if (o && hasDoor(o)) town.door[i] = s; }
      if (!f || f.type === 'Road' || i !== tileOfFigure(town, f)) continue;
      const reachable = fronts(town, f).length > 0;
      const cap = roomIn(f); town.population += cap;
      if (!reachable) continue;
      if (cap && !TYPES[f.type].military) town.homes.push(f);
      if (POSTS.has(f.type)) town.posts.push(f);
      if (SIGHTS[f.type]) town.sights.push(f);
      if (VISITS.has(f.type)) town.visits.push(f);
      if (f.type === 'Plaza') town.plaza = f;
    }
    town.doors.length = 0; for (let i = 0; i < tiles; i++) if (town.door[i] >= 0) town.doors.push(i);
    flood(town, town.doors, town.homeward);
    town.lights.clear(); // tile -> { f, s }: the doors that stay open in the evening
    for (const f of town.visits) if (EVENINGS.has(f.type)) for (const { t, s } of fronts(town, f)) if (!town.lights.has(t)) town.lights.set(t, { f, s });
    flood(town, [...town.lights.keys()], town.evening); town.far.set(cost.subarray(0, tiles));
    town.ground = playground(town);
    town.errands = errands;
    castOf(town, residents);
    town.party = Boolean(town.kingdom.festival && town.plaza);
  }
  /**
   * Who can be seen in a town, those first who matter most: one worker for every workplace, then those with a chore, the others at work and who is free, with a child after each of them.
   * Whoever works on another island than the own one is seen there, and goes in and out where they work. Whose own door is walled in takes the closest one.
   */
  function castOf(town, residents) {
    const inTown = f => tileOfFigure(town, f) >= 0 && fronts(town, f).length > 0, seen = new Map(), rows = [[], [], [], [], []];
    for (const r of residents) {
      const goal = r.work ?? r.chore?.figure, there = goal && landAt(goal.x, goal.y);
      if (!town.lands.includes(there || landAt(r.home.x, r.home.y))) continue;
      const works = r.work && inTown(r.work), door = inTown(r.home) ? r.home : works ? r.work : closest(town.homes, r.home);
      if (!door) continue;
      const n = works ? seen.get(r.work) ?? 0 : 0; if (works) seen.set(r.work, n + 1);
      rows[works ? n ? 2 : 0 : r.child ? 4 : r.chore ? 1 : 3].push({ ...r, work: works ? r.work : null, door });
    }
    town.cast = [...rows[0], ...weave([...rows[1], ...rows[2], ...rows[3]], rows[4])]; town.staffed = rows[0].length;
    town.byId = new Map(town.cast.map(r => [r.id, r]));
  }
  const closest = (list, to) => list.reduce((a, b) => a && Math.hypot(a.x - to.x, a.y - to.y) <= Math.hypot(b.x - to.x, b.y - to.y) ? a : b, null);
  /** Two lists as one, by turns. */
  const weave = (a, b) => Array.from({ length: Math.max(a.length, b.length) }, (_, i) => [a[i], b[i]]).flat().filter(Boolean);
  /** The tile at a side of tile i, or -1 (also outside the land: typed arrays answer undefined there). */
  function beside({ size, deep }, i, s) {
    const x = i % size + DX[s], y = Math.floor(i / size) + DY[s];
    return x < 0 || y < 0 || x >= size || y >= deep ? -1 : y * size + x;
  }
  /** Every tile beside a figure where people can stand: { t, s, x, z }, s the side it lies on, front first, x, z the middle of the tile of the figure that it touches. */
  function fronts(town, f) {
    const [w, h] = spanOf(f), out = [];
    for (let s = 0; s < 4; s++) for (let k = 0; k < (DX[s] ? h : w); k++) {
      const x = f.x + (DX[s] ? DX[s] > 0 ? w - 1 : 0 : k), y = f.y + (DY[s] ? DY[s] > 0 ? h - 1 : 0 : k), t = beside(town, (y - town.y) * town.size + x - town.x, s);
      if (t >= 0 && town.walk[t]) out.push({ t, s, x: x - HALF, z: y - HALF });
    }
    return out;
  }
  const tileAt = ({ x: left, y: top, size, deep }, x, z) => { const i = Math.round(x + HALF) - left, j = Math.round(z + HALF) - top; return i < 0 || j < 0 || i >= size || j >= deep ? -1 : j * size + i; };
  const tileOfFigure = (town, f) => { const i = f ? tileAt(town, f.x - HALF, f.y - HALF) : -1; return i >= 0 && town.figures[i] === f ? i : -1; };
  const midX = (town, i) => town.x + i % town.size - HALF, midZ = (town, i) => town.y + Math.floor(i / town.size) - HALF;

  /** The biggest open spot near the middle of the houses, up to 2 by 2 tiles: children play tag there. */
  function playground(town) {
    const { size: n, deep, walk } = town; let best = null, bestScore = -Infinity, cx = 0, cy = 0;
    for (const f of town.homes) { cx += (f.x - town.x) / town.homes.length; cy += (f.y - town.y) / town.homes.length; }
    for (let y = 0; y < deep; y++) for (let x = 0; x < n; x++) for (const [w, h] of [[2, 2], [2, 1], [1, 2], [1, 1]]) {
      if (x + w > n || y + h > deep) continue;
      let ok = true; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = walk[(y + j) * n + x + i]; ok &&= k === OPEN; }
      if (!ok || town.homeward[y * n + x] < 0) continue;
      const score = w * h * 2.2 - Math.hypot(x + (w - 1) / 2 - cx, y + (h - 1) / 2 - cy);
      if (score > bestScore) { bestScore = score; const x0 = midX(town, y * n + x), z0 = midZ(town, y * n + x); best = { x0: x0 - 0.36, x1: x0 + w - 0.64, z0: z0 - 0.36, z1: z0 + h - 0.64, it: null }; }
    }
    return best;
  }

  // ---- finding the way: from the goals outwards, every tile learns which one comes next (itself at a goal, -1 when cut off)
  const queue = new Uint16Array(16384); let cost = new Float32Array(400), next = new Int32Array(400); // as many as the largest town has tiles
  function flood(town, goals, next) {
    const { walk } = town; let head = 0, tail = 0;
    cost.fill(Infinity); next.fill(-1);
    for (const g of goals) { cost[g] = 0; next[g] = g; queue[tail++] = g; }
    while (head !== tail) {
      const a = queue[head]; head = (head + 1) & 16383;
      for (let s = 0; s < 8; s++) {
        const b = beside(town, a, s);
        if (b < 0 || !walk[b]) continue;
        // Corners are cut only across open ground.
        if (s > 3 && (walk[a] !== OPEN || walk[b] !== OPEN || walk[a + DX[s]] !== OPEN || walk[b - DX[s]] !== OPEN)) continue;
        const c = cost[a] + (walk[a] === ROAD ? 0.5 : 1.2) * (s > 3 ? 1.42 : 1) + (walk[b] === ROAD ? 0.5 : 1.2) * (s > 3 ? 1.42 : 1);
        if (c < cost[b] - 1e-4) { cost[b] = c; next[b] = a; queue[tail] = b; tail = (tail + 1) & 16383; }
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
    const { town } = p; let best = Infinity, tile = -1;
    if (tileOfFigure(town, f) < 0) return -1;
    for (const { t, s, x: fx, z: fz } of fronts(town, f)) {
      for (let k = 0; k < 3; k++) {
        const along = [0, -0.27, 0.27][k] + between(-0.03, 0.03), x = fx + DX[s] * 0.61 + (DX[s] ? 0 : along), z = fz + DY[s] * 0.61 + (DY[s] ? 0 : along);
        const score = (near ? 0 : s * 1.5) + k * 0.1 + Math.hypot(x - p.x, z - p.z) * (near ? 1 : 0.1);
        if (score < best && !taken(p, x, z)) { best = score; tile = t; p.gx = x; p.gz = z; p.faceX = fx; p.faceZ = fz; }
      }
    }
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
    p.partner = null; p.sink = null; p.enter = null; p.load = 0; p.hold = 0;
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
        if (kind === 'haul' && !reducedMotion && haul(p, figure) || kind !== 'haul' && go(p, figure, ...(CHORE[kind] ?? CHORE.tend), stay, { near: true })) return;
      }
      if (p.work && random() < 0.85) {
        if (!reducedMotion && random() < 0.4 && haul(p, p.work)) return;
        if (go(p, p.work, ...oneOf(workOf(p.work)), stay)) return;
      }
      if (random() < 0.35 && visit(p)) return;
      if (random() < 0.6 && sightsee(p, stay)) return;
      if (random() < 0.25 && go(p, p.home, 'sweep', 'broom', stay)) return;
      if (wander(p, 'idle', random() < 0.35 ? 'basket' : 'none')) return;
    }
    // Nowhere to go: stay a while.
    Object.assign(p, { state: DO, motion: M.idle, tool: 0, hold: p.soldier ? T.spear : 0, timer: 3, target: null, idleNow: true, gx: p.x, gz: p.z, faceX: p.x + Math.sin(p.yaw), faceZ: p.z + Math.cos(p.yaw) });
  }
  /** Goods go from where they are made to where they are used, see errands.js. */
  function haul(p, from) {
    const list = p.town.errands.get(from)?.filter(e => tileOfFigure(p.town, e.to) >= 0);
    if (!list?.length || !go(p, from, 'bend', 'none', 1.1)) return false;
    const { to, good } = oneOf(list); p.load = LOAD[good] ?? T.sack; p.sink = to;
    return true;
  }
  function sightsee(p, stay) {
    const f = oneOf(p.town.sights);
    return Boolean(f) && go(p, f, ...SIGHTS[f.type], stay, { near: true, casual: true });
  }
  /** To church, to read, for a drink: p goes in and comes out again after a while. */
  function visit(p) {
    const f = oneOf(p.town.visits);
    if (!f || !go(p, f, 'idle', 'none', 0, { casual: true })) return false;
    p.enter = f;
    return true;
  }
  function wander(p, motion, tool) {
    const { town } = p, n = town.size * town.deep;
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
    const r = rngFrom((p.bed.x + 41) * 7919 + (p.bed.y + 41) * 104729 + p.nr * 31 + 1), pick = a => a[Math.floor(r() * a.length)];
    r();
    const coin = r() < 0.5, woman = p.soldier ? coin : p.woman;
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
  /** The season where a town is. */
  const seasonIn = town => town.own ?? season;
  function changeHat(p) {
    if (p.soldier) return;
    const season = seasonIn(p.town);
    p.hat = season === 'winter' ? HATS.wool : p.town.party && p.nr % 2 ? HATS.party : season === 'summer' && p.ownHat === HATS.none && p.nr % 3 ? HATS.straw : p.ownHat;
  }
  /** one: somebody of the town, see castOf(); a soldier has only a post. */
  function settle(p, town, one, atOnce) {
    const soldier = !one.id, home = one.door; let { nr } = one;
    if (soldier) { nr = 0; while (people.some(o => o !== p && o.used && o.home === home && o.nr === nr)) nr++; }
    Object.assign(p, { used: true, town, home, nr, soldier, id: one.id ?? '', name: one.name ?? '', woman: one.woman, bed: one.home ?? home, child: Boolean(one.child), work: one.work ?? null, chore: one.chore ?? null, leaving: false, inside: null, enter: null, vigil: false, state: HIDDEN, scale: 0, timer: dark === 'day' ? between(0.1, 2.5) : 1e9, target: null, partner: null, hold: 0, shy: between(0, 6) });
    dressUp(p);
    if (atOnce && atDoor(p)) {
      // The town is already busy when it comes into view: some are at work, others on their way.
      p.x = p.gx; p.z = p.gz; decide(p); p.scale = 1;
      if (p.state === WALK && p.steps > 1 && random() < 0.5) { p.step = Math.floor(random() * (p.steps - 1)); const i = p.path[p.step]; p.x = midX(town, i); p.z = midZ(town, i); p.step++; aim(p); p.yaw = Math.atan2(p.wx - p.x, p.wz - p.z); }
      else if (p.state === WALK) { p.x = p.gx; p.z = p.gz; p.step = p.steps; aim(p); }
      if (p.state === JUMP) { p.x = p.gx; p.z = p.gz; arrive(p); }
    }
  }
  /** Puts p at the door of the place it went into, or of its home, with the spot in front of it as the goal. */
  function atDoor(p) {
    const { town } = p, home = p.inside && tileOfFigure(town, p.inside) >= 0 ? p.inside : p.home, all = tileOfFigure(town, home) < 0 ? [] : fronts(town, home); p.inside = null;
    if (!all.length) return false;
    const side = all.filter(f => f.s === all[0].s), { s, x: hx, z } = side[side.length >> 1], x = hx + (s === 0 ? -0.13 : 0), d = s === 0 ? 0.38 : 0.47; // a wide one has its door in the middle
    p.x = x + DX[s] * d; p.z = z + DY[s] * d; p.gx = x + DX[s] * 0.6; p.gz = z + DY[s] * 0.6; p.yaw = Math.atan2(DX[s], DY[s]);
    return true;
  }
  /** Brings the number of people in every town in line with its inhabitants, the season and the view. */
  function recruit(atOnce) {
    const list = [...towns.values()].sort((a, b) => a.away - b.away), wants = []; let left = MOST;
    // Who is too many goes everywhere before anybody new comes: the closest town must not wait for people from the farthest.
    for (const town of list) {
      const rival = Boolean(town.kingdom.info), guards = town.posts.length && !town.lands.includes(absent) ? Math.min((town.kingdom.soldiers ?? 0) - (town.kingdom.away ?? 0), town.posts.length * 3, 12) : 0;
      let quota = Math.min(Math.max(Math.ceil(town.population * (OUTSIDE[seasonIn(town)] ?? 0.7)), town.staffed), Math.ceil(town.open * 1.1), left);
      if (rival) quota = Math.min(quota, RIVAL_CROWD);
      if (town.lands.includes(absent)) quota = 0;
      const soldiers = Math.min(guards, left); quota = Math.min(quota, left - soldiers, town.cast.length);
      left -= quota + soldiers;
      const missing = new Map(town.cast.slice(0, quota).map(one => [one.id, one])); let have = 0;
      for (const p of people) if (p.used && p.town === town) {
        const one = !p.soldier && missing.get(p.id);
        p.leaving = p.soldier ? ++have > soldiers : !one;
        if (one) { missing.delete(p.id); follow(p, one); }
        if (p.leaving && (town !== nearest || p.state === HIDDEN)) p.used = false; // nobody is looking
      }
      wants.push({ town, folk: [...missing.values()], soldiers: soldiers - have });
    }
    for (const { town, folk, soldiers } of wants) {
      for (let k = 0; k < soldiers; k++) folk.push({ door: town.posts.reduce((a, b) => crowdAt(b) < crowdAt(a) ? b : a) });
      for (const one of folk) {
        const p = people.find(o => !o.used);
        if (!p) return;
        settle(p, town, one, atOnce || town !== nearest);
      }
      // Guards spread over the posts.
      let k = 0; if (town.posts.length) for (const p of people) if (p.used && p.town === town && p.soldier) p.work = town.posts[k++ % town.posts.length];
    }
  }
  /** While there is a battle on a land nobody else is about there, see fighters.js; null: everybody is back. */
  function clear(land) {
    absent = land;
    for (const p of people) if (p.used && p.town.lands.includes(land)) p.used = false;
    measure(); recruit(!land);
  }
  const crowdAt = home => people.reduce((n, p) => n + (p.used && p.home === home), 0);
  /** After a change somebody may have other work, or none, and lives through another door. */
  function follow(p, one) {
    const same = p.work === one.work && p.chore?.figure === one.chore?.figure && p.chore?.kind === one.chore?.kind, grown = p.child !== one.child;
    Object.assign(p, { home: one.door, bed: one.home, work: one.work, chore: one.chore, child: one.child });
    if (grown) dressUp(p);
    if (!same && (p.state === DO || p.state === WALK && p.idleNow)) { p.state = THINK; p.sink = null; }
  }
  function measure() {
    nearest = null;
    for (const town of towns.values()) {
      const cx = (town.size - 1) / 2, cy = (town.deep - 1) / 2; town.away = Math.hypot(town.x + cx - HALF - view.x, town.y + cy - HALF - view.z) - Math.max(cx, cy);
      if (!nearest || town.away < nearest.away) nearest = town;
    }
  }

  /** After every change of the game. Everybody stays where they are unless something stands there now. */
  function sync(game, kingdoms = [game]) {
    const fresh = game !== current; current = game;
    if (fresh) { towns.clear(); for (const p of people) { p.used = false; p.state = HIDDEN; } }
    const id = game.season?.id; if (id) season = id;
    const folk = new Map(kingdoms.map(k => [k, { residents: residentsOf(k), errands: errandsOf(k) }]));
    for (const land of LANDS) {
      const kingdom = kingdoms.find(k => k.lands.includes(land.name)), any = kingdom?.figures.some(f => landAt(f.x, f.y) === land);
      const lands = any && massOf(land) !== land && kingdom.lands.includes(massOf(land).name) ? [] : LANDS.filter(l => l === land || massOf(l) === land && kingdom?.lands.includes(l.name)); // islands that have grown together are one town
      if (!any || !lands.length) { if (towns.delete(land)) for (const p of people) if (p.town?.land === land) p.used = false; continue; }
      const boxes = lands.map(boxOf), x = Math.min(...boxes.map(b => b.x)), y = Math.min(...boxes.map(b => b.y)), size = Math.max(...boxes.map(b => b.x + b.w)) - x, deep = Math.max(...boxes.map(b => b.y + b.h)) - y, n = size * deep, had = towns.get(land);
      if (had && (had.x !== x || had.y !== y || had.size !== size || had.deep !== deep)) { towns.delete(land); for (const p of people) if (p.town?.land === land) p.used = false; }
      if (n > cost.length) { cost = new Float32Array(n); next = new Int32Array(n); }
      if (!towns.has(land)) towns.set(land, { land, x, y, size, deep, figures: Array(n).fill(null), walk: new Uint8Array(n), near: new Uint8Array(n), mask: new Uint8Array(n), door: new Int8Array(n), homeward: new Int32Array(n), evening: new Int32Array(n), far: new Float32Array(n), lights: new Map(), doors: [], away: 0 });
      const town = towns.get(land); town.lands = lands; const was = town.party + town.own; town.own = kingdom.ownSeason?.(land) ?? null;
      if (town.kingdom && town.kingdom !== kingdom) for (const p of people) if (p.town === town) p.used = false; // new masters
      town.kingdom = kingdom; survey(town, folk.get(kingdom).residents, folk.get(kingdom).errands);
      if (town.party + town.own !== was) for (const p of people) if (p.used && p.town === town) changeHat(p);
    }
    for (const p of people) if (p.used) check(p);
    measure(); recruit(fresh);
    carts.sync(game);
  }
  /** Makes sure p still has a home and a floor under its feet after a change. */
  function check(p) {
    const { town } = p, one = p.soldier ? town.posts.includes(p.home) && p : town.byId.get(p.id), homeless = !one;
    if (one && !p.soldier) p.home = one.door;
    if (homeless) { if (p.state === HIDDEN) { p.used = false; return; } p.leaving = true; }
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
    if (p.enter && !p.leaving) p.inside = p.enter;
    if (p.leaving || p.enter) { p.state = IN; return; }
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
  /** Evening: into the closest door, or to church. The night is short, so they run, and who is too far away slips off. */
  function rush(p, dt, night) {
    const { town } = p, i = tileAt(town, p.x, p.z), to = i < 0 ? -1 : (p.vigil ? town.evening : town.homeward)[i];
    if (to < 0 || night > 0.93) { p.state = IN; return; }
    if (to === i) { const { f, s } = p.vigil ? town.lights.get(i) : { f: null, s: town.door[i] }; p.wx = midX(town, i) + DX[s] * 0.52; p.wz = midZ(town, i) + DY[s] * 0.52; if (step(p, 1.9, dt)) { p.state = IN; p.inside = f; } }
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

  /** What p does with its limbs while it stands. */
  function motionOf(p) {
    if (p.state === TALK) return Math.floor(p.clock * 0.55 + (p.partner?.i > p.i ? 1 : 0)) % 2 ? M.talk : M.listen;
    return p.state === DO ? p.motion : p.state === PLAY ? M.play : -1;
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
        if (p.scale <= 0) { p.scale = 0; if (p.leaving) p.used = false; p.state = HIDDEN; p.timer = dark !== 'day' ? 1e9 : p.inside ? between(8, 20) : between(1, 4); p.hold = 0; return; }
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
    pose(p, dt, motionOf(p), reducedMotion ? 0.35 : 1);
  }

  function clockwork(night) {
    peak = Math.max(night, dark === 'day' ? 0 : peak);
    if (dark === 'day' && night > 0.04) {
      dark = 'evening'; peak = night;
      for (const p of people) if (p.used && !p.soldier) { if (p.state === HIDDEN) p.timer = 1e9; else { p.state = reducedMotion ? IN : RUSH; const i = tileAt(p.town, p.x, p.z); p.vigil = i >= 0 && p.town.far[i] < CLOSE_BY && random() < 0.5; } p.partner = null; p.hold = 0; }
    } else if (dark === 'evening' && night < peak * 0.6) {
      dark = 'day'; peak = 0; dawn = true; low = night; // wait: until it is light, or the evening would start again
      for (const p of people) if (p.used && !p.soldier) { if (p.state !== HIDDEN) { p.state = HIDDEN; p.scale = 0; } p.timer = reducedMotion ? 0.1 : between(0, 2.6); }
    }
  }

  /** night: how dark it is, 0..1. season: its id. x, z: the spot on the ground the player looks at. gone(land): how far the town there has made room for the map, 0..1. */
  function update(t, dt, { night = 0, season: now, x = 0, z = 0, gone = () => 0 } = {}) {
    now = now?.id ?? now; dt = Math.max(0, dt); // the first frame can be stamped before the clock started
    view.x = x; view.z = z; budget = 3;
    if (now && now !== season) { season = now; for (const p of people) if (p.used) changeHat(p); wait = 0; }
    if (dawn) { low = Math.min(low, night); if (night < 0.03 || night > low + 0.04) dawn = false; } // the next evening can come before the morning is over
    if (!dawn) clockwork(night);
    if ((wait -= dt) <= 0 && dark === 'day' && towns.size) { wait = 1.5; measure(); recruit(false); }
    let n = 0;
    for (const p of people) {
      if (!p.used) continue;
      live(p, dt, night);
      if (p.used && p.scale > 0.01 && gone(p.town.land) < 0.5) crowd.draw(n++, p);
    }
    mingle(dt);
    crowd.show(n, t);
    carts.update(dt, dark === 'day' && !absent, view);
  }
  /** Everybody who can be seen now and has a home in this kingdom: Map of id, see residents.js -> { x, y, z } above the head. */
  const outside = kingdom => new Map(people.filter(p => p.used && p.id && p.scale > 0.9 && p.town.kingdom === kingdom).map(p => [p.id, { x: p.x, y: p.y + p.size * 0.24, z: p.z }]));
  /** Call right before world.warmUp(): draws one person, so the shaders are ready before play. The next update() takes it away. */
  function warm() {
    crowd.warm();
    carts.warm();
  }
  return { sync, update, warm, outside, clear };
}
