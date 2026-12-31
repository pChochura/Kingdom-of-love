// Ships on their ways: ferries, voyages, traders, visitors and armies, where they lie, and the jetties they start from.
import * as THREE from 'three';
import { LANDS, shoreSides } from '../../rules/kingdom.js';
import { TILES } from '../../rules/land/lands.js';
import { dress, misty } from '../figures.js';
import { bake, glow, group, matte } from '../kit.js';
import { flatten } from '../land/plants.js';
import { MADE, groundHeight, inlandAt, landAt } from '../land/shape.js';
import { HOME, SEA, TAU, clamp, smooth } from '../measures.js';
import { ship } from '../models/isles.js';
import { openSea, seaWay } from './chart.js';
import { JETTY, jettyModel, jettyOf, offJetty, planJetties, planksAt } from './jetties.js';
import { createSeaLife } from './sea-life.js';
import { armed, sailboat } from './ships.js';

const at = new THREE.Vector3(), one = new THREE.Vector3(), turn = new THREE.Euler(), quat = new THREE.Quaternion(), m4 = new THREE.Matrix4(), m5 = new THREE.Matrix4(); // for sums, so that no frame makes new ones

/** Jetties, ships and boats. */
export function addFleet(world) {
  const { scene, camera, reducedMotion, time, look, coast, goneAt } = world;
  const boat = sailboat(); boat.scale.setScalar(1.35); scene.add(boat);
  const life = createSeaLife({ scene, camera, level: SEA, time, reducedMotion });

  // ---------- jetties and ships ----------
  const KNOTS = 1.1, exits = () => [[23, -30], [-22, -30], [24, 20], [-24, 20]].map(e => openSea(world.chart, e)), CREAM = new THREE.Color('#fbf0da'), MOST = 48;
  world.EXITS = exits();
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
  let plan = new Map(); // where the jetties run that stand, see planJetties()
  const jettyAt = (x, y) => plan.get(x + ',' + y) ?? jettyOf(x, y);
  world.jettyKey = ''; world.fleet = []; world.today = 1; let guests = new Map(), quays = new Map();
  const lanes = new Map();
  /** A sea lane from one quay to another or out to the horizon: the shortest way that stays well clear of every shore, pulled smooth. */
  function lane(from, to) {
    const key = [from.x, from.z, to?.x, to?.z].map(v => v?.toFixed(1)).join();
    if (lanes.has(key)) return lanes.get(key);
    const wrap = a => Math.abs(a - TAU * Math.round(a / TAU)), bearing = Math.atan2(from.x, from.z);
    const [ex, ez] = to ? [to.x, to.z] : world.EXITS.reduce((m, e) => wrap(Math.atan2(...e) - bearing) < wrap(Math.atan2(...m) - bearing) ? e : m);
    const pts = seaWay(world.chart, from.x, from.z, ex, ez).map(([x, z]) => new THREE.Vector3(x, 0, z));
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal'); curve.arcLengthDivisions = 300;
    const found = { curve, length: curve.getLength(), ends: [from, to] };
    if (lanes.size > 60) lanes.delete(lanes.keys().next().value);
    lanes.set(key, found);
    return found;
  }
  const homeOf = ({ j, side, out }) => [j.x, j.z, j.dx, j.dz, side, out].join();
  /** Jetties for everything on the shore, and one ship for each the kingdom owns: ferries, voyages, and the rest at rest. */
  function setShore(game, kingdoms, animate) {
    const all = kingdoms.flatMap(k => k.figures.filter(f => JETTY.has(f.type))), built = game.figures.filter(f => JETTY.has(f.type)), key = all.map(f => f.type + f.x + ',' + f.y + (f.type === 'Harbour' ? '/' + f.level : '')).sort().join();
    if (key !== world.jettyKey) {
      world.jettyKey = key;
      const ashore = all.filter(f => shoreSides(f.x, f.y).length); plan = planJetties(ashore);
      const runs = ashore.map(f => ({ f, j: jettyAt(f.x, f.y) })), byLand = new Map(), keyOf = own => own?.map(({ f, j }) => [f.type, f.x, f.y, j.dx, j.dz, j.length, j.side].join()).sort().join(' ');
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
    const docks = [], berths = built.filter(f => f.type === 'Harbour').flatMap(f => { const j = jettyAt(f.x, f.y); let n = 0; return Array.from({ length: game.ships ? f.level : 0 }, (_, i) => {
      const spot = k => ({ side: k % 2 ? -1 : 1, out: Math.floor(k / 2) * 2 }), afloat = k => { const { x, z } = dockAt(j, spot(k)); return world.chart.inland(x, z) < -0.25; };
      // Neither where ground was made, nor where a ship of another harbour lies or a jetty runs.
      const free = k => { const { x, z } = dockAt(j, spot(k)); return docks.every(o => Math.abs((x - o.x) * j.dz - (z - o.z) * j.dx) > 0.6 || Math.abs((x - o.x) * j.dx + (z - o.z) * j.dz) > 1.7) && [...plan.values()].every(o => o.x === j.x && o.z === j.z || offJetty(o, x, z) > 0.5); };
      const able = Array.from({ length: 12 }, (_, k) => n + k).filter(k => !MADE || afloat(k)); n = able.find(free) ?? able[0] ?? n;
      docks.push(dockAt(j, spot(n))); return { j, id: f.x + ',' + f.y + '/' + i, ...spot(n++) };
    }); });
    const old = new Map(world.fleet.map(s => [s.id, s])), next = [];
    const jobs = [...game.settled.filter(l => shoreSides(l.landing.x, l.landing.y).length && !game.joinedTo('Home').includes(l)).map(l => ({ id: 'ferry ' + l.name, land: l })), ...game.voyages.map(v => ({ id: v, voyage: v }))];
    for (const [i, berth] of berths.slice(0, MOST).entries()) {
      const job = jobs[i], id = job?.id ?? 'rest ' + berth.id, kept = old.get(id);
      if (kept && kept.home === homeOf(berth) && (!MADE || world.chart.inland(kept.dock.x, kept.dock.z) < -0.2)) { next.push(kept); continue; }
      const out = new THREE.Vector3(berth.j.dx, 0, berth.j.dz), dock = dockAt(berth.j, berth);
      while ((berth.j.l.shape || MADE) && world.chart.inland(dock.x, dock.z) > -0.6 && dock.distanceTo(berth.j.end) > 1) dock.addScaledVector(out, -0.1); // a narrow bay has no room further out
      const s = { id, home: homeOf(berth), dock, yaw: Math.atan2(out.x, out.z), age: animate ? 0 : 1e6 + i * 17, bob: i * 1.7 };
      if (job?.land) { const { x, y } = job.land.landing, j = jettyAt(x, y); s.lane = lane(dock, j.end.clone().add(new THREE.Vector3(j.dx * 0.5 + j.dz * 0.4, 0, j.dz * 0.5 - j.dx * 0.4))); s.back = true; }
      else if (job?.voyage.kind === 'friends') { s.lane = lane(dock, mooring('Old Kingdom', 0, false)); s.back = true; }
      else if (job) s.lane = lane(dock);
      next.push(s);
    }
    world.fleet = next;
  }
  /** The jetties of a town go down with it. */
  function sinkPiers() { for (const [l, { model }] of jetties) { const k = world.goneOf(l.land); model.position.y = -1.6 * smooth(0, 0.6, k); model.visible = k < 0.6; } }
  /** Where a ship lies at a jetty: on which side, and how far out from its end. */
  const dockAt = (j, { side, out }) => new THREE.Vector3(j.end.x + j.dx * (out - 0.1) + j.dz * 0.8 * side, j.end.y, j.end.z + j.dz * (out - 0.1) - j.dx * 0.8 * side);
  const quayOf = name => { const l = LANDS.find(l => l.name === name); const f = quays.get(name) ?? l.landing ?? { x: l.x + l.size - 1, y: l.y + l.size - 4 }; if (shoreSides(f.x, f.y).length) return f;
    let best = f, least = Infinity; for (const o of LANDS) for (const [x, y] of TILES.get(o)) { const far = Math.hypot(x - f.x, y - f.y); if (far < least && shoreSides(x, y).length) { least = far; best = { x, y }; } } return best; }; // no sea there any more: the closest shore
  /** Where the nth foreign ship lies off a land. An army stays further out. */
  function mooring(name, n, army) {
    const f = quayOf(name); return offshore(jettyAt(f.x, f.y), n, army);
  }
  function offshore(j, n, army) {
    const out = army ? 2.6 : 0.9, along = (n % 2 ? -1 : 1) * (1.9 + 1.1 * Math.floor(n / 2));
    const p = j.end.clone(); p.x += j.dx * out + j.dz * along; p.z += j.dz * out - j.dx * along;
    for (let i = 0; i < 200 && world.chart.inland(p.x, p.z) > -1.1; i++) { p.x += j.dx * 0.25; p.z += j.dz * 0.25; }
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
    if (!j) { const f = quayOf(name); j = jettyAt(f.x, f.y); }
    const decks = figures.filter(f => JETTY.has(f.type) && shoreSides(f.x, f.y).length).map(f => jettyAt(f.x, f.y));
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
    for (const s of world.fleet) {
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
        const goal = g.gone ? (g.army ? g.at : 0) : g.army ? clamp((world.today - g.leave + 0.4) / Math.max(g.until - g.leave, 1), 0.08, 0.94) : 1;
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
  function moveBoat(t) {
    const s = 0.7 - t * 0.03; boat.position.set(4 + Math.sin(s) * 9, SEA - 0.1 + Math.sin(t * 1.1) * 0.03, 17.5 + Math.cos(s) * 3); boat.visible = !MADE || world.chart.inland(boat.position.x, boat.position.z) < -0.4;
    boat.rotation.set(Math.sin(t * 0.8) * 0.06, Math.atan2(-Math.cos(s) * 9, Math.sin(s) * 3) - Math.PI / 2, Math.sin(t * 1.1 + 1) * 0.05);
  }
  Object.assign(world, { life, exits, piers, jetties, guests, lanes, lane, setShore, sinkPiers, shoreOf, growCoast, setLanding, setTraffic, moveFleet, moveBoat });
}
