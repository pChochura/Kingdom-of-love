// Checks the land that players create, see js/rules/land/filling.js: what may be made, what it is like, what stays when islands grow together, and that a save tells the truth.
// node --no-warnings sim/ground.mjs
import { Game, LANDS, RANKS, landAt } from '../js/rules/game.js';
import { BORDER, TILES, borderOf, inBorder, isMade, massOf, startNow } from '../js/rules/land/lands.js';
import { WEDDING, shoreSides, soilAt } from '../js/rules/kingdom.js';
import { tilePrice } from '../js/rules/land/filling.js';

let checks = 0, faults = 0;
const ok = (test, what) => { checks++; if (!test) { faults++; console.log('✗ ' + what); } };
const fresh = (seed = 5, id = 'classic') => {
  const g = new Game(null, seed, 'normal', { ...startNow(), id, old: undefined }); g.guide = null;
  Object.assign(g, { rank: RANKS.length - 1, weddingDays: WEDDING.goal, money: 1e9, love: 90 });
  for (const l of LANDS.filter(l => l.kind)) g.figures.push({ type: 'Landing', x: l.landing.x, y: l.landing.y, level: 1 });
  const h = new Game(JSON.parse(JSON.stringify(g))); h.settle(); return h;
};
const again = g => new Game(JSON.parse(JSON.stringify(g)));
const same = (a, b) => JSON.stringify(again(a)) === JSON.stringify(again(b)); // a load puts some of the towns of rivals in another order
const bad = (g, change, what) => { const s = JSON.parse(JSON.stringify(g)); change(s); let read = true; try { Game.check(s); } catch { read = false; } ok(!read, `a save with ${what} is read`); };
const land = name => LANDS.find(l => l.name === name);
const make = (g, tiles) => { const p = g.makeGround(tiles.map(([x, y]) => ({ x, y }))); g.nextDay(); return p; };
/** All water between two columns, in rows y0 to y1, from the west. */
const strip = (x0, x1, y0, y1 = y0) => Array.from({ length: x1 - x0 + 1 }, (_, i) => Array.from({ length: y1 - y0 + 1 }, (_, j) => [x0 + i, y0 + j])).flat();

// ---- one tile, and what it costs
let g = fresh();
ok(g.canMakeGround, 'the open sea has begun');
ok(g.whyNoGround(15, 7) === '', 'beside home'); ok(g.whyNoGround(16, 7) !== '', 'not without a neighbour'); ok(g.whyNoGround(16, 7, [{ x: 15, y: 7 }]) === '', 'but beside the plan'); ok(g.whyNoGround(3, 3) !== '', 'not on land');
const had = g.money, p = g.makeGround([{ x: 15, y: 7 }, { x: 16, y: 7 }, { x: 40, y: 7 }]);
ok(p.count === 2 && p.cost === tilePrice(0) + tilePrice(1) && g.money === had - p.cost, 'two tiles at 5000 and 6000');
ok(!landAt(15, 7) && g.works.length === 2 && g.tilePrice === tilePrice(2), 'they come in the morning');
g.undo(); ok(g.money === had && !g.works.length, 'undo takes the order back');
g.makeGround([{ x: 15, y: 7 }, { x: 16, y: 7 }]); ok(again(g).works.length === 2, 'an order stands in a save'); g.nextDay();
ok(landAt(15, 7) === LANDS[0] && isMade(16, 7) && !isMade(14, 7), 'there in the morning'); ok(!g.obstacle('House', 16, 7), 'one can build there');
ok(shoreSides(16, 7).length === 3 && !shoreSides(14, 7).length, 'the shore moved out');
const poor = fresh(); poor.money = 11500; const few = poor.planGround(strip(15, 20, 7).map(([x, y]) => ({ x, y }))); ok(few.count === 2 && few.reason, 'only what the money reaches');

// ---- the sea stays open where it is needed
g = fresh(); g.place('Harbour', 14, 7);
let cut = g.planGround(strip(15, 17, 5, 9).map(([x, y]) => ({ x, y }))); ok(!cut.count && /sea/.test(cut.reason), 'a harbour keeps the sea');
const coral = land('Coral Cay'), at = coral.landing; cut = g.planGround([[at.x, at.y + 1], [at.x - 1, at.y + 1], [at.x + 1, at.y + 1]].map(([x, y]) => ({ x, y }))); ok(!cut.count, 'a landing keeps the sea');
ok(/not yours/.test(g.whyNoGround(...(l => [l.x - 1, l.y + 4])(land('Rosmere')))), 'nothing beside a rival');

// ---- a coast like a stair
g = fresh(); const steps = [0, 1, 2, 3]; make(g, steps.flatMap(i => strip(15, 18 - i, 8 + i)));
ok(steps.every(i => !g.obstacle('Harbour', 18 - i, 8 + i)), 'a harbour on every step'); ok(steps.every(i => shoreSides(18 - i, 8 + i).some(([dx]) => dx === 1)), 'every step faces the sea');
ok(!shoreSides(16, 9).length && g.obstacle('Harbour', 16, 9), 'not behind the steps');
g.place('Harbour', 17, 9); ok(again(g).figures.some(f => f.type === 'Harbour' && f.x === 17 && f.y === 9), 'a harbour on a step stands in a save');
g = fresh(); make(g, [...strip(15, 17, 4), ...strip(15, 17, 7)]); ok(!shoreSides(14, 5).length && !shoreSides(16, 4).some(([, dy]) => dy === 1), 'a gap of two tiles is no sea');

// ---- islands grow together
g = fresh(8); const rich = land('Greenholm');
const gap = strip(LANDS[0].x + LANDS[0].w, rich.x - 1, 1, 2); make(g, gap);
ok(massOf(rich) === LANDS[0], 'one piece of land'); ok(massOf(land('Stonehook')) === land('Stonehook'), 'the others are islands');
ok(TILES.get(LANDS[0]).length + TILES.get(rich).length === 225 + 49 + gap.length, 'every tile has a land'); ok(landAt(rich.x, rich.y) === rich, 'and keeps it');
ok(g.joinedTo('Home').includes(rich) && !g.joinedTo('Home').includes(land('Stonehook')), 'joined'); ok(g.ferries === g.settled.length - 1, 'one ship is free');
g.placeMany('Road', strip(14, rich.x, 1).map(([x, y]) => ({ x, y }))); ok(g.connected(g.figureAt(14, 1)).includes(g.figureAt(rich.x, 1)), 'a road leads across');
make(g, strip(LANDS[0].x + LANDS[0].w, rich.x - 1, 3, 6)); ok(!shoreSides(rich.landing.x, rich.landing.y).length, 'its landing can be built in then'); ok(same(g, again(g)), 'also in a save');
const alone = g.wallsOf('Home'); ok(g.rules.raids ? g.place('Watchtower', rich.x + 3, rich.y + 5) || true : true); ok(g.defenceOf('Home') >= alone, 'they defend each other');

// ---- up to the border ground is like its island, beyond it like home
g = fresh(11); const edge = [rich.x + rich.w, rich.y + 3]; make(g, strip(edge[0], edge[0] + BORDER, edge[1]));
const out = [edge[0] + BORDER, edge[1]]; ok(landAt(...out) === rich && soilAt(...edge) === rich && soilAt(out[0] - 1, out[1]) === rich && soilAt(...out).home, 'the soil of the island up to the border');
g.clock = { year: g.year, land: rich.name, season: 'winter' }; ok([0, 1, 2, 3].map(i => g.seasonOf({ x: edge[0] + i, y: edge[1] }).id).join() === 'winter,winter,winter,' + g.season.id && g.season.id !== 'winter', 'and the season that the clock holds'); g.clock = null;
ok(!g.obstacle('Vineyard', rich.x + 5, rich.y + 3), 'grapes on the old ground'); ok(!g.obstacle('Vineyard', ...edge) && !g.obstacle('Vineyard', edge[0] + BORDER - 1, edge[1]), 'and on the new up to the border'); ok(/border/.test(g.obstacle('Vineyard', edge[0] + BORDER, edge[1])), 'none beyond it');
ok(g.obstacle('Quarry', ...edge) !== '', 'nothing that needs another island'); ok(borderOf(coral).length === (coral.size + 2 * BORDER) ** 2 && !inBorder(LANDS[0], 7, 7), 'a border around special islands only');
g.place('Vineyard', ...edge); ok(again(g).figures.some(f => f.type === 'Vineyard' && f.x === edge[0]), 'a vineyard on new ground stands in a save');
const reef = [coral.x + coral.w, coral.y + 1], reefPlan = g.planGround([{ x: reef[0], y: reef[1] }, { x: 15, y: 7 }]); ok(reefPlan.tiles.map(t => t.special).join() === 'true,false', 'a plan tells what is inside');
make(g, [reef]); ok(!g.obstacle('Pearlery', ...reef), 'a pearlery on the reef'); ok(g.bordered.includes(coral) && !g.bordered.includes(LANDS[0]), 'its border is shown');
const snow = g.addIsland({ kind: 'snowy', name: 'Frostholm', shape: 'v.v.v.v.v' });
let beside = null; for (const [x, y] of TILES.get(snow)) for (const [dx, dy] of shoreSides(x, y)) if (!beside && !(x === snow.landing.x && y === snow.landing.y) && !g.planGround([{ x: x + dx, y: y + dy }]).reason) beside = [x + dx, y + dy];
make(g, [beside]); ok(isMade(...beside), 'ground beside the snow');
ok(g.obstacle('Tree', ...beside) !== '' && g.obstacle('Tree', snow.x + 2, snow.y + 2) !== '', 'no trees on it, nor in the snow'); ok(!g.obstacle('SledgeRun', ...beside), 'but a sledge run');
ok(g.season.id !== 'winter' && g.seasonOf({ x: beside[0], y: beside[1] }).id === 'winter', 'it is winter there too');

// ---- saves
g.figures.push({ type: 'Tree', x: beside[0], y: beside[1], level: 1, life: 5 }); // from when it was ordinary ground there
bad(g, s => { s.figures.push({ type: 'Tree', x: snow.x + 2, y: snow.y + 2, level: 1, life: 5 }); }, 'a tree in the snow');
const copy = again(g); ok(same(copy, g), 'a save comes back the same'); copy.nextDay(); g.nextDay(); ok(same(copy, g), 'and goes on the same');
bad(g, s => { s.ground.Home = [3, 3]; }, 'ground on land'); bad(g, s => { s.ground.Home = [60, 60]; }, 'ground of its own'); bad(g, s => { s.ground.Home = [15]; }, 'half a tile'); bad(g, s => { s.ground.Atlantis = [15, 3]; }, 'an unknown land');
bad(g, s => { s.rank = 1; s.weddingDays = 0; }, 'ground before the open sea'); bad(g, s => { s.works = [{ x: 1, y: 2 }]; }, 'a broken order');
ok(!JSON.stringify(fresh()).includes('"ground"'), 'a save without created ground is as it was');

// ---- a whole sea of it, and islands that are bought later keep away
g = fresh(3); const t0 = performance.now(); let all = [];
for (let r = 1; r < 8; r++) all.push(...strip(-r, 14 + r, -r), ...strip(-r, 14 + r, 14 + r), ...strip(-r, -r, 1 - r, 13 + r), ...strip(14 + r, 14 + r, 1 - r, 13 + r));
const big = make(g, all); ok(big.count > 400, `a large plan (${big.count}: ${big.reason})`); const took = performance.now() - t0;
const t1 = performance.now(), more = g.addIsland({ kind: 'plain', name: 'Late Isle', shape: 'v.v.v.v.v' }); ok(more && TILES.get(more).every(([x, y]) => !isMade(x, y)), 'a new island beside it');
ok(same(g, again(g)), 'and a save of all of it');
console.log(`${checks} checks, ${faults ? faults + ' wrong' : 'all fine'}. ${big.count} tiles planned and made in ${Math.round(took)} ms, a place for an island in ${Math.round(performance.now() - t1)} ms`);
process.exit(faults ? 1 : 0);
