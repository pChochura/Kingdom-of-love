// Checks where a large building goes when the player taps a tile, see placeNear() in js/rules/kingdom.js: wherever an island has room, every tile of it gives a place that can be built on.
// node --no-warnings sim/places.mjs
import { Game, LANDS, RANKS, landAt } from '../js/rules/game.js';
import { TILES, startNow } from '../js/rules/land/lands.js';
import { fillOffers } from '../js/rules/land/offers.js';
import { readShape } from '../js/rules/land/shapes.js';
import { WEDDING, middleOf, tilesOf } from '../js/rules/kingdom.js';
import { MEGA } from '../js/rules/mega.js';

let checks = 0, faults = 0;
const ok = (test, what) => { checks++; if (!test) { faults++; console.log('✗ ' + what); } };
const g = new Game(null, 5, 'normal', { ...startNow(), id: 'classic', old: undefined }); g.guide = null;
Object.assign(g, { rank: RANKS.length - 1, weddingDays: WEDDING.goal, money: 1e9, love: 90 });
for (const l of LANDS.filter(l => l.kind)) g.figures.push({ type: 'Landing', x: l.landing.x, y: l.landing.y, level: 1 });
g.settle();
const covers = (f, x, y) => tilesOf(f).some(([i, j]) => i === x && j === y), off = (f, x, y) => { const m = middleOf(f); return Math.hypot(m.x - x, m.y - y); };
const gap = (f, x, y) => Math.min(...tilesOf(f).map(([i, j]) => Math.hypot(i - x, j - y)));
let seen = 0;

/** An island as the sea offers it, an ordinary one only with many tiles: those need not have room for a cathedral. */
function offered(kind) { for (let seed = 1; seed < 500; seed++) { const o = fillOffers([], g.islands, seed).find(o => o.kind === kind && (kind !== 'plain' || readShape(o.shape).tiles.length > 60)); if (o) return o; } }

for (const type of Object.keys(MEGA).filter(type => MEGA[type].land !== 'storm')) {
  const kind = MEGA[type].land ?? 'plain', land = g.addIsland(offered(kind));
  if (!land) { ok(false, `no room at sea for ${kind}`); continue; }
  for (const crowded of [false, true]) {
    if (crowded) TILES.get(land).forEach(([x, y], n) => { if (n % 9 === 0 && !g.figureAt(x, y)) g.figures.push({ type: 'House', x, y, level: 1 }); });
    g.recount?.();
    const here = g.places(type).filter(([x, y]) => landAt(x, y) === land).map(([x, y, turned]) => ({ type, x, y, turned })), any = here.length > 0;
    console.log(`${type} on ${kind}${crowded ? ', crowded' : ''}: ${here.length} places`);
    for (const [x, y] of TILES.get(land)) for (const turned of [false, true]) {
      const t = g.placeNear(type, { x, y }, turned), f = t && { type, ...t }, at = `${type} at ${x},${y}${turned ? ' turned' : ''}`;
      seen++;
      ok(Boolean(t) === any, `${at}: a place exactly when there is one`);
      if (!t) continue;
      ok(g.canPlace(t.x, t.y, type, t.turned), `${at}: it can stand there`);
      ok(gap(f, x, y) <= Math.min(...here.map(o => gap(o, x, y))) + 1e-9, `${at}: nothing is nearer`);
      const same = here.filter(o => covers(o, x, y) && Boolean(o.turned) === turned);
      if (same.length) ok(Boolean(t.turned) === turned && off(f, x, y) <= Math.min(...same.map(o => off(o, x, y))) + 1e-9, `${at}: its middle is as close as can be, and it is not turned without need`);
      const strict = g.placeNear(type, { x, y }, turned, true); ok(!strict || Boolean(strict.turned) === turned, `${at}: strict keeps it as it lies`);
    }
  }
}
ok(g.placeNear('Cathedral', { x: 119, y: -119 }) === null, 'nothing far out at sea');
ok(Object.keys(MEGA).every(type => g.placeNear(type, { x: 7, y: 7 }) === null), 'nothing on the home island');
console.log(`${checks} checks on ${seen} taps, ${faults} faults`);
process.exit(faults ? 1 : 0);
