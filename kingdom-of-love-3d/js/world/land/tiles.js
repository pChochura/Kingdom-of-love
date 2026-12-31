// The ground tile by tile: where it is trodden, lit by windows or wild, and the lines between the tiles while the player builds.
import { spanOf } from '../../rules/kingdom.js';
import { dress, wildOn } from '../figures.js';
import { matte } from '../kit.js';
import { flatten, homestead, homesteadModel, plant, scatter } from './plants.js';
import { GEO, MADE, isMade, landAt } from './shape.js';
import { groundOf, standsOn, tileMap } from './surface.js';
import { smooth } from '../measures.js';

/** Figures without windows or lanterns: they light no ground at night. */
const UNLIT = new Set(['HotSpring', 'AncientTree',
  'Tree', 'Conifer', 'Wheat', 'Road', 'Pond', 'Apiary', 'Vineyard', 'Canal', 'Sprinkler', 'Wall', 'GreatOak', 'Statue', 'Maypole', 'Fountain', 'RoseBed', 'Sundial', 'Dovecote', 'OldWall']);
/** Figures in front of which nobody wears down the ground. */
const GREEN = new Set(['HotSpring', 'AncientTree', 'Tree', 'Conifer', 'Cherry', 'Walnut', 'Wheat', 'Road', 'Pond', 'Canal', 'Sprinkler', 'Wall', 'OldWall', 'Vineyard', 'Pasture', 'Clover', 'Wildflowers', 'Heather', 'RoseBed', 'GreatOak']);

/** The ground of every land with its tiles, and what grows on it. */
export function addTiles(world) {
  const { scene, reducedMotion, time, nightAmount } = world;
  function layBoard(l, into = scene, geometry) {
    const grid = { value: 0 }, town = { value: 1 }, n = l.w * l.h, { data, tiles } = tileMap(l), ground = groundOf(l, GEO.length > 6, tiles, { uTime: time, uNight: nightAmount, uGrid: grid, uTown: town }, geometry);
    into.add(ground);
    return { l, ground, data, tiles, grid, town, used: new Uint8Array(n), stands: standsOn(l), shown: new Float32Array(n), wanted: new Float32Array(n), wait: new Float32Array(n), lined: 0 };
  }
  const boards = GEO.map(l => layBoard(l));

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

  let changing = false, first = true;
  function showTile(b, i) {
    const x = b.l.x + i % b.l.w, y = b.l.y + Math.floor(i / b.l.w), gone = world.wild && world.goneAt(b.l, x, y), back = gone && wildOn(gone, x, y), trodden = b.shown[i] * (1 - back);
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
    world.today = game.day; const under = new Set(sights.flatMap(o => o.tiles.map(String)));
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
    world.setShore(game, kingdoms, !first);
    first = false;
  }
  /** The ground wears down or grows over where the land in use has changed, and the lines between the tiles come and go. */
  function moveTiles(dt) {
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
  }
  Object.assign(world, { layBoard, boards, leafy, flora, coast, houses, marks, showTile, cleared, showLand, setTiles, moveTiles });
}
