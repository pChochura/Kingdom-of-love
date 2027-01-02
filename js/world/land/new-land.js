// Land that comes and goes during play: islands of the open sea, and ground that rises after a night. The long sums for it are done bit by bit during that night.
import * as THREE from 'three';
import { LANDS } from '../../rules/kingdom.js';
import { farIslands, tooClose } from './hills.js';
import { createRise, createSunken } from './land-works.js';
import { plant } from './plants.js';
import { GEO, MADE, atOnce, besideMade, geoOf, heightAt, isMade, landAt, madeGeo, madeNames, numberOf, setAhead, setMade } from './shape.js';
import { groundGeometry, shapeSteps } from './surface.js';
import { HOME } from '../measures.js';
import { chartOf, chartSteps } from '../sea/chart.js';

/** Islands and ground that come and go during play. */
export function addNewLand(world) {
  const { renderer, scene, reducedMotion, layBoard, boards, leafy, flora, coast, cleared, charted, hills, exits, piers, jetties, guests, lanes, lane, growCoast } = world;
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
    if (world.ready) { if (same && animate && world.ready.key === key) { workAhead(Infinity); work = world.ready.work; } world.ready = null; } // else the night brought something else than was ordered
    if (grown) rise.finish();
    const gone = boards.filter(b => !b.l.made && !LANDS.includes(b.l.land));
    if (!work) {
      const kept = new Map(GEO.map(g => [g.land, g])), geo = LANDS.map(l => kept.get(l) ?? geoOf([l])[0]), added = geo.filter(g => !GEO.includes(g)), old = new Map(boards.map(b => [b.l.land, b])), before = MADE;
      takeAway(gone); GEO.splice(0, GEO.length, ...geo); if (grown) setMade(madeGeo());
      boards.splice(0, boards.length, ...GEO.map(l => { if (old.has(l.land)) return old.get(l.land); const b = lay(l); coast.push(...b.coast); return b; }), ...boards.filter(b => b.l.made));
      work = atOnce(workOut({ before, added, grown, animate, afresh: gone.length > 0 }));
    }
    const { board, into, shores, changed, added, rises, calm } = work;
    if (grown) {
      takeAway(boards.filter(b => b.l.made)); madeKey = key; setMade(work.made); madeBefore = new Set(MADE?.tiles.map(String));
      if (board) { scene.add(...into.children.slice()); boards.push(board); coast.push(...board.coast); }
      for (const [b, geometry] of shores) { b.ground.geometry.dispose(); b.ground.geometry = geometry; } // their wild shores make way, or come back
      for (const [l, { model }] of jetties) if (touched(l, changed)) { piers.remove(model); model.traverse(o => o.geometry?.dispose()); jetties.delete(l); }
    }
    const madeCoast = new Set(boards.find(b => b.l.made)?.coast);
    for (const p of coast) { const built = Boolean(MADE) && (madeCoast.has(p) ? besideMade(p.pos.x, p.pos.z) < 0 : besideMade(p.pos.x, p.pos.z) < 0.6 || heightAt(p.land, p.pos.x, p.pos.z) < p.pos.y - 0.08); if (built !== Boolean(p.built)) { p.built = built; growCoast(p); } }
    const lost = new Set(gone.flatMap(b => b.coast)); if (lost.size) coast.splice(0, coast.length, ...coast.filter(p => !lost.has(p)));
    world.chart = work.chart;
    const showShore = c => { const old = charted.uShore.value; Object.entries(chartOf(c)).forEach(([k, { value }]) => { charted[k].value = value; }); if (old !== c.texture) old.dispose(); };
    if (gone.length || added.some(l => world.haze.userData.places.some(p => tooClose(l, p)))) { hills.remove(world.haze); world.haze.geometry.dispose(); world.haze.material.dispose(); hills.add(world.haze = farIslands()); }
    // Ships keep their way unless it leads over new land.
    world.EXITS = exits(); lanes.clear();
    for (const s of [...world.fleet, ...guests.values()]) if (s.lane?.curve.points.some((p, i) => i > 3 && i < s.lane.curve.points.length - 4 && world.chart.inland(p.x, p.z) > -0.9)) s.lane = lane(...s.lane.ends);
    if (rises) rise.hold(rises, () => showShore(world.chart));
    showShore(calm ?? world.chart);
    world.jettyKey = ''; renderer.shadowMap.needsUpdate = true;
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
    const into = new THREE.Group(), shores = [], known = afresh || changed.length > fromSea.length ? null : world.chart; let board = null, rises = null, calm = null;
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
  world.ready = null; // { tiles, key, steps, made, work }
  /** Works out the land of tomorrow for so many milliseconds. To the rest of the world nothing has changed meanwhile. */
  function workAhead(ms) {
    const until = performance.now() + ms, today = MADE; setAhead(world.ready.tiles);
    try {
      if (!world.ready.steps) { world.ready.key = madeNames(); setMade(world.ready.made = madeGeo()); world.ready.steps = workOut({ before: today, added: [], grown: true, animate: true }); }
      setMade(world.ready.made);
      while (!world.ready.work && performance.now() < until) { const { done, value } = world.ready.steps.next(); if (done) world.ready.work = value; }
    } finally { setMade(today); setAhead(null); }
  }
  /** The night begins, and these tiles will be land: what takes long about it is done bit by bit before every picture, so that syncLands() need not stop the game. */
  function readyLand(works) { world.ready = works.length && !reducedMotion ? { tiles: new Map(works.map(({ x, y, land }) => [numberOf(x, y), [x, y, land]])), work: null } : null; }
  /** Lets the ground that syncLands() left under water climb out. Tells for how many seconds; 0: there is none. */
  function raiseLand() { if (rise.waiting) sunken.release(); return rise.start(); }
  /** Where land comes tomorrow: it lies just under water. */
  function setWorks(works, animate) {
    if (!works.length && rise.waiting) return;
    sunken.show(works, animate);
    const under = p => works.some(w => Math.hypot(Math.max(Math.abs(p.pos.x + HOME - w.x) - 0.5, 0), Math.max(Math.abs(p.pos.z + HOME - w.y) - 0.5, 0)) < 0.5);
    for (const p of coast) { const wet = works.length > 0 && under(p); if (wet !== Boolean(p.wet)) { p.wet = wet; growCoast(p); } }
  }
  /** One picture further. */
  function moveLand(dt) {
    if (world.ready && !world.ready.work) workAhead(8);
    sunken.update(dt); if (rise.update(dt)) renderer.shadowMap.needsUpdate = true;
  }
  Object.assign(world, { rise, sunken, syncLands, readyLand, raiseLand, setWorks, moveLand });
}
