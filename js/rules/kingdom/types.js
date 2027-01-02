// Every type of building and plant: its size, price and levels, and what it does for its neighbours. RULES.md explains the numbers.
// Which tiles a figure covers stands here too, as only its type tells.
import { tx } from '../../language/lang.js';
import { lendsOf } from '../bank.js';
import { COLD, SOLDIER_UPKEEP, STEP, VARIETY, variety } from './balance.js';
import { percent, short } from './numbers.js';
import { FINDS } from '../land/finds.js';
import { landAt, shoreSides } from '../land/lands.js';
import { megaTypes, noiseLeft } from '../mega.js';

/** The home of the classic map. Tiles and the centre of the world are counted from it on every map; how large a home really is stands in LANDS[0]. */
export const SIZE = 15;
export const SIDES = [[-1, 0], [0, -1], [1, 0], [0, 1]]; // bits 1, 2, 4, 8 of the masks

// Most figures stand on one tile. One whose type has a `size` stands on a whole rectangle: x, y is its corner with the lowest numbers, `turned` that it lies the other way round.
const ONE = [1, 1];
/** How many tiles a figure covers, as [along x, along y]. */
export const spanOf = f => { const s = TYPES[f.type]?.size; return !s ? ONE : f.turned ? [s[1], s[0]] : s; };
/** Whether turning a figure of a type by 90 degrees makes a difference. */
export const canTurn = type => { const s = TYPES[type]?.size; return Boolean(s) && s[0] !== s[1]; };
/** Every tile a figure stands on, as [x, y]. */
export const tilesOf = f => { const [w, h] = spanOf(f); return w * h === 1 ? [[f.x, f.y]] : Array.from({ length: w * h }, (_, i) => [f.x + i % w, f.y + Math.floor(i / w)]); };
/** The land that any of these tiles is on, the first one that is not water. */
export const landUnder = tiles => { const at = tiles.find(([x, y]) => landAt(x, y)); return at && landAt(...at); };
/** The middle of a figure: { x, y }, between two tiles when it covers an even number. */
export const middleOf = f => { const [w, h] = spanOf(f); return { x: f.x + (w - 1) / 2, y: f.y + (h - 1) / 2 }; };
const around = new Map([[1001, SIDES]]);
/** The tiles that touch the sides of a figure, counted from its x, y: [[dx, dy]], north and west first. */
export function edgeOf(f) {
  const [w, h] = spanOf(f), key = w * 1000 + h;
  if (!around.has(key)) around.set(key, [...Array.from({ length: h }, (_, i) => [-1, i]), ...Array.from({ length: w }, (_, i) => [i, -1]), ...Array.from({ length: h }, (_, i) => [w, i]), ...Array.from({ length: w }, (_, i) => [i, h])]);
  return around.get(key);
}
/** Whether two figures are at most r tiles apart, corners too: counted between the tiles that are closest to each other. */
export const within = (a, b, r) => {
  const [aw, ah] = spanOf(a), [bw, bh] = spanOf(b);
  return b.x - a.x < r + aw && a.x - b.x < r + bw && b.y - a.y < r + ah && a.y - b.y < r + bh;
};
export const near = (a, b) => within(a, b, 1);
export const tileKey = (x, y) => (y + 512) * 1024 + x + 512;
export const at = (arr, f) => arr[f.level - 1];
// Every copy makes the next one dearer by this factor; `dearer` in TYPES says otherwise.
export const DEARER = 1.14, PLANT = 1.05;

const houseMoney = [2.5, 4, 6, 8, 8.5, 10, 10.5];
const sawMoney = [3, 3.2, 3.5, 3.7, 4, 4.2, 4.5, 4.8];
const millMoney = [4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5];
const churchLove = [0.6, 0.9, 1.2, 1.5, 1.8, 2.1, 2.5, 3];
const granaryLove = [1, 1.4, 1.8, 2.2, 2.6, 3, 3.5, 4];
const libraryLove = [0.1, 0.13, 0.16, 0.19, 0.22, 0.25, 0.28, 0.32];
export const VIEW = 0.3; // love a day per level of a house, for green or against noise beside it
const roadLove = 0.3; // for every building on a network
const treeLove = [0.1, 0.3, 0.6, 0.9, 1.3, 1.7, 2.1, 2.6];
const coniferLove = [0.2, 0.5, 0.8, 1.2, 1.6, 2, 2.5, 3];
const pondLove = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4];

const fishMoney = [14, 28, 46, 68];
const honeyMoney = [1.5, 2, 2.4, 3];
const farmMoney = [1, 1.5, 2, 2.5];
const marketMoney = [2, 3.5, 5, 7], customerMoney = [0.5, 0.8, 1.2, 1.6], marketSteps = [4, 6, 9, 12];
const innMoney = [0.3, 0.5, 0.75, 1];
const stoneMoney = [50, 100, 165, 240];
const wineMoney = [30, 60, 95, 140];
const pearlMoney = [45, 90, 145, 210];
export const glassMoney = [60, 120, 200, 300], forgeMoney = [50, 100, 165, 240], digLove = [0.5, 1, 1.5, 2], findLove = [0.4, 0.6, 0.8, 1], findChance = [0.06, 0.09, 0.12, 0.16];
const bathLove = [0.6, 1.2, 1.8, 2.5], teaMoney = [40, 80, 130, 190], teaLove = [1, 1.5, 2, 3];
const treetopMoney = 10, treetopLove = [6, 10, 14, 18], tuneMoney = [15, 30, 50, 75], MOST_TUNES = 3; // ancient trees one instrument maker works with
const iceHolds = [40, 90, 180, 350], sledgeLove = [0.5, 1, 1.5, 2];
export const lookAhead = [4, 8, 14, 30], growReach = [2, 2, 3, 3], growDays = [3, 2, 2, 1], beamReach = [4, 5, 6, 7], beamMore = [0.5, 0.5, 0.75, 1];
const wideReach = [1, 1, 1, 1, 2, 2, 2, 2], pondReach = [1, 1, 1, 2, 2, 2, 2, 3];
export const plazaLove = [2, 3, 4, 6], oakLove = [1.5, 1.75, 2, 2.5], guildMoney = [0.1, 0.15, 0.2, 0.3];
const towerDefence = [4, 7, 11, 16];
const cherryLove = [0.1, 0.3, 0.6, 0.9, 1.3, 1.7, 2.1, 2.6], walnutLove = [0.05, 0.15, 0.3, 0.45, 0.65, 0.85, 1.05, 1.3];
const flowerLove = { Clover: 0.1, Wildflowers: 0.2, Heather: 0.15 };
const furnitureMoney = [7, 10, 13.5, 17], clothMoney = [5, 8, 11.5, 15], cheeseMoney = [3.5, 5.5, 8, 10.5], stableLove = [0.5, 1, 1.5, 2];
export const flockSheep = [2, 3, 3, 4], flockPigs = [1, 1, 2, 2], MORE_SHEEP = 4; // what stands around the farm; one sheep more for every pasture, up to MORE_SHEEP
export const MOST_MILLS = 4; // sawmills one carpenter can keep up with
// Goods on wheels. A tile of the way costs 2 on a paved road and 1 on a cart road, and a cart gets as far as HAUL lets it. EACH: deliveries for one building.
export const SPRAY = 2, HOSE = 5; // how far a sprinkler waters, and how far away its water can be
export const HAUL = 8, LONG_HAUL = 12, EACH = 3, stableMore = [2, 3, 4, 5], ROAD_COST = [15, 45, 120];

// What the wood of a tree is worth beside that of a plain one.
export const QUALITY = { Tree: 1, Conifer: 1.25, Cherry: 1.5, Walnut: 2 };
export const woodQuality = type => QUALITY[type] ?? 0;
export const isTree = f => f.type in QUALITY;
export const isPlant = f => Boolean(TYPES[f.type].maxLife);
export const alive = f => f.life > 0;
/** The wood a sawmill finds here, in levels of a tree. A nursery always has young trees to spare, so cutting never wears it down. */
export const woodOf = f => isTree(f) ? (alive(f) ? f.level * QUALITY[f.type] : 0) : f.type === 'Nursery' ? 2 * f.level : 0;
/** When a flower blooms. The rest of the year it rests; it never dies. */
const BLOOMS = { Clover: ['summer'], Wildflowers: ['spring', 'summer', 'autumn'], Heather: ['autumn'], Cherry: ['spring'] };
export const inBloom = (g, f) => Boolean(BLOOMS[f.type]?.includes(g.seasonOf(f).id));
/** How many plants bees take this one for. */
const NECTAR = { Clover: 5, Wildflowers: 2, Heather: 6, Cherry: 2 };
export const nectarOf = (g, p) => !isPlant(p) || !alive(p) ? 0 : inBloom(g, p) ? NECTAR[p.type] : TYPES[p.type].perennial ? 0 : 1;
/** What the animals of a farm find to eat here, in levels of wheat. */
const PASTURE_FOOD = 3;
export const foodOf = (g, p) => p.type === 'Wheat' ? (alive(p) ? p.level : 0) : p.type === 'Pasture' || p.type === 'Clover' && inBloom(g, p) ? PASTURE_FOOD : 0;
/** Whether the sea is near enough for a sprinkler. */
export const bySea = ({ x, y }) => { for (let j = y - HOSE; j <= y + HOSE; j++) for (let i = x - HOSE; i <= x + HOSE; i++) if (!landAt(i, j)) return true; return false; };
const apart = (a, b) => { const p = middleOf(a), q = middleOf(b); return Math.hypot(p.x - q.x, p.y - q.y); };
export const byPlace = (a, b) => tileKey(a.x, a.y) - tileKey(b.x, b.y);
/** Buildings stand on roads; roads themselves do not count. */
export const isBuilding = f => TYPES[f.type].road && f.type !== 'Road';
export const isWorkplace = f => Boolean(TYPES[f.type].jobs || TYPES[f.type].harvests);
const every = f => at(growDays, f) === 1 ? 'Every day it' : tx`Every ${at(growDays, f)} days it`;
/** The island of the open sea a tile belongs to, or null on the land of the map. */
export const seaAt = (x, y) => { const l = landAt(x, y); return l?.shape ? l : null; };
const tiles = n => n === 1 ? 'around it' : tx`up to ${n} tiles away`;
/** Whether a building went this way at level 4. One that never chose goes the first way. */
export const took = (f, id) => f.level > 3 && (f.path ?? TYPES[f.type].paths[0].id) === id;

// Figures of a kind get in each other's way: they share what one alone would earn. pardon: how many neighbours do not count.
const split = (add, f, money, love, others, pardon = 0) => {
  add(f, money, love);
  const lost = 1 - 1 / (1 + Math.max(0, others.length - pardon));
  if (lost) for (const o of others) add(o, -money * lost / others.length, -love * lost / others.length);
};
const sameKind = (g, f, r) => g.around(f, r).filter(o => o.type === f.type);
const sameOnLand = (g, f) => g.onLand(f).filter(o => o !== f && o.type === f.type);
/** An ancient tree, also with a treehouse in it. */
export const isAncient = o => o.type === 'AncientTree' || TYPES[o.type].on === 'AncientTree';
export const isGreen = (o, f) => isTree(o) ? within(o, f, o.level > 7 ? 2 : 1) : isAncient(o) ? within(o, f, 2) : (o.type === 'Pond' || o.type === 'HotSpring' || o.type === 'House' && o.level > 3) && near(o, f);
export const isNoisy = (o, f) => near(o, f) && (o.type === 'Sawmill' && o.level < 8 || o.type === 'Mill' || o.type === 'Quarry' && o.level < 3 || o.type === 'Crater');
// How far a tree can be raised here: anywhere to level 3, then it takes foresters.
const treeGate = (g, f) => g.landmark('GreatOak', f)?.level > 2 ? 8 : Math.max(3, ...g.around(f, 3).map(o => !within(o, f, TYPES[o.type].reach?.(o) ?? 0) ? 0 : o.type === 'Sawmill' ? o.level : o.type === 'Nursery' ? 2 * o.level : 0));
const treeHint = 'Needs a higher level sawmill or nursery around it.';
const sawEarns = f => at(sawMoney, f) * (took(f, 'saws') ? 1.25 : 1), millEarns = f => at(millMoney, f) * (took(f, 'stones') ? 1.25 : 1);
export const farmEarns = f => at(farmMoney, f) * (took(f, 'stall') ? 4 / 3 : 1), honeyEarns = f => at(honeyMoney, f) * (took(f, 'clover') ? 1.5 : 1);
const fishEarns = f => at(fishMoney, f) * (took(f, 'nets') ? 1.4 : 1), wineEarns = f => at(wineMoney, f) * (took(f, 'cellar') ? 1.25 : 1), pearlEarns = f => at(pearlMoney, f) * (took(f, 'deep') ? 1.25 : 1);
const customerPays = f => at(customerMoney, f) * (took(f, 'evening') ? 1.5 : 1);
export const truffleEarns = (f, walnut) => (8 + walnut.level) * (took(f, 'stall') ? 4 / 3 : 1);
const furnitureEarns = f => at(furnitureMoney, f) * (took(f, 'fine') ? 1.25 : 1), clothEarns = f => at(clothMoney, f) * (took(f, 'coats') ? 1.25 : 1), cheeseEarns = f => at(cheeseMoney, f) * (took(f, 'smoked') ? 1.25 : 1);
const towerHolds = f => at(towerDefence, f) + (took(f, 'bastion') ? 8 : 0);
export const granaryGives = f => at(granaryLove, f) * (took(f, 'pantry') ? 1.4 : 1);
const betterRoad = level => tx`Goods travel up to ${HAUL / (4 - level)} tiles along it, so a building need not stand beside what it uses: it is enough that the road touches the edge of a forest or of the fields. Every building gets the ${EACH} best deliveries by itself. In everything else it is a road like any other.`;
const treePerks = { 4: 'Deep roots: it never ages.', 8: 'A giant: it counts as green for houses up to 2 tiles away.' };

// work: what a figure makes a day, as add(figure, money, love) for itself and for every figure that gives or takes something. The only place
//   where that is written down: production() adds it up, coverage() shows it.
// reach: how many tiles around it count. via: how it reaches further ('road', 'land', 'canal'; else by reach). perks: what levels unlock.
// jobs: hands it needs per level; with too few people some jobs stay empty, see crews. cap: inhabitants per level. People live in homes and work everywhere else, so nothing has both. good: what it brings to market.
// sows: grows plants there by itself. shore: only at the edge of the land. land: only on islands of this kind. unique: one per land. love: one-off love on building.
// single: one in the whole kingdom.
// paths: at level 4 a building becomes one of two things, for good; see took().
// size: [w, h], the tiles of a building that needs more than one, up to 5 by 5. The player can turn it, but never move it. It needs free ground, without a sprinkler, and all of it on one land;
//   what is `shore` needs one tile there. stages: in how many it is built, see mega.js. Until then the figure carries `stage`, from 0, `days`, spent on that stage, and `paused` when goods were short last night.
// on: it stands on a figure of this type and nowhere else; that one is there again when it is taken away.
// season: what the money is multiplied by in a season. cost: the first one, then every upgrade.
export const TYPES = {
  House: {
    category: 'Structure', love: 5, road: true, cost: [35, 70, 110, 165, 220, 275, 325], cap: [2, 3, 4, 5, 7, 8, 10], reach: () => 1,
    perks: { 4: 'Its garden counts as green for the houses beside it.', 7: 'Thick walls: noise no longer bothers it.' },
    work: (g, f, add) => {
      add(f, at(houseMoney, f) * g.capacity(f), 0);
      const { green, noise } = g.beside(f);
      if (!green.length && g.landmark('GreatOak', f)?.level > 3) add(f, 0, f.level * VIEW);
      if (g.isCosy(f)) add(f, 0, f.level * VIEW);
      for (const o of green) add(o, 0, f.level * VIEW / green.length);
      for (const o of noise) add(o, 0, -f.level * VIEW / noise.length * noiseLeft(g));
    },
    describe: f => tx`Earns $${short(at(houseMoney, f))} a day for every inhabitant. A tree or pond beside it adds ${short(f.level * VIEW)}% love a day, a sawmill, mill or quarry takes as much away.`,
  },
  Sawmill: {
    category: 'Structure', love: -10, road: true, cost: [75, 45, 85, 200, 250, 200, 280, 350], jobs: [1, 1, 2, 2, 3, 3, 4, 4],
    harvests: isTree, good: 'Timber', reach: f => at(wideReach, f),
    perks: { 8: 'Quiet saws: houses no longer mind it.' },
    paths: [{ id: 'care', name: 'Careful foresters', text: 'It replants what it cuts and no longer wears trees down.' }, { id: 'saws', name: 'Big saws', text: 'It earns a quarter more, but goes on cutting into the weakest tree.' }],
    work: (g, f, add) => { for (const p of g.uses(f)) if (woodOf(p)) add(p, sawEarns(f) * woodOf(p) / g.sharers(f.type, p), 0); },
    describe: f => tx`Earns $${short(sawEarns(f))} a day per level of every tree ${tiles(at(wideReach, f))}.${took(f, 'care') ? '' : ' Cuts into the weakest one.'} A nursery counts as a tree of twice its level and never wears down. Better wood pays more. Sawmills share the wood between them. Timber keeps homes warm in winter.` +
      (f.level > 3 ? tx` Trees there can grow to level ${f.level}.` : ''),
  },
  Tree: {
    category: 'Plant', love: 2, dearer: PLANT, cost: [10, 45, 65, 65, 85, 90, 95, 110], reach: f => f.level > 7 ? 2 : 1, maxLife: f => 4 + f.level,
    gate: treeGate, gateHint: treeHint, perks: treePerks,
    work: (g, f, add) => add(f, 0, at(treeLove, f) * g.oakBonus(f)),
    describe: f => tx`Raises love by ${at(treeLove, f)}% a day.${f.level < 4 ? ' Loses one life every 5 days unless watered.' : ''}`,
  },
  Well: {
    category: 'Structure', love: 3, road: true, cost: [50, 115, 205, 255], cap: [0, 0, 0, 0], reach: f => f.level > 2 ? 2 : 1,
    perks: { 3: 'Its water reaches 2 tiles.', 4: 'Plants it reaches win back one life a day.' },
    describe: f => tx`Keeps plants ${tiles(f.level > 2 ? 2 : 1)} from ageing. A mill it reaches earns ${percent((3 + f.level) / 4)}.`,
  },
  Mill: {
    category: 'Structure', love: -7, road: true, cost: [150, 190, 260, 280, 360, 360, 410, 660], jobs: [1, 1, 1, 2, 2, 2, 3, 3], season: { autumn: 1.5 },
    harvests: f => f.type === 'Wheat', good: 'Flour', reach: f => at(wideReach, f),
    paths: [{ id: 'sow', name: 'Sowers', text: 'It sows again what it reaps and no longer wears wheat down.' }, { id: 'stones', name: 'Heavy millstones', text: 'It earns a quarter more, but goes on wearing down the weakest wheat.' }],
    perks: { 8: 'Its bakery adds 5% love a day.' },
    work: (g, f, add) => {
      const water = g.waterAt(f);
      if (water) for (const p of g.uses(f)) if (p.type === 'Wheat' && alive(p)) add(p, millEarns(f) * p.level * (3 + water) / 4 / g.sharers(f.type, p), 0);
      if (f.level > 7) add(f, 0, 5);
    },
    describe: f => tx`Earns $${short(millEarns(f))} a day per level of wheat ${tiles(at(wideReach, f))}. Needs water from a well, pond, canal or sprinkler; every level of it above the first adds a quarter.` +
      tx`${took(f, 'sow') ? '' : ' Wears down the weakest wheat.'} Mills share wheat between them. Half more in autumn. Wheat can grow to level ${f.level}.`,
  },
  Wheat: {
    category: 'Plant', love: 1, dearer: PLANT, cost: [25, 40, 50, 65, 75, 85, 100, 110], reach: () => 1, maxLife: f => 4 + f.level, selfGrows: true,
    describe: () => 'Feeds mills and the animals of farms. Grows by itself where water from a pond, canal or sprinkler reaches it. Loses one life every 5 days unless watered.',
  },
  Pond: {
    category: 'Structure', love: 8, road: false, via: 'canal', cost: [225, 150, 160, 260, 180, 190, 200, 350], cap: Array(8).fill(0), reach: f => at(pondReach, f),
    perks: { 4: 'Swans: roads beside it no longer cost love.', 8: 'Plants its water reaches win back one life a day.' },
    work: (g, f, add) => { add(f, 0, at(pondLove, f)); if (f.level < 4) for (const o of g.around(f, 1)) if (o.type === 'Road') add(o, 0, -0.5); },
    describe: f => tx`Raises love by ${at(pondLove, f)}% a day.${f.level < 4 ? ' Every road beside it costs 0.5%.' : ''} Its water keeps plants ${tiles(at(pondReach, f))} from ageing, lets wheat grow to level ${f.level + 1} and drives mills. Canals carry it ${3 * f.level} tiles far.`,
  },
  Canal: {
    category: 'Structure', love: 0, dearer: 1, via: 'canal', cost: [20], cap: [0], noLevels: true, reach: () => 1,
    describe: () => 'Carries water to everything beside it: from the sea when it starts at the shore, as far as you like, or from a pond, 3 tiles far for every level of the pond. Sea water is as good as that of a level 1 pond.',
  },
  // onTop: it needs no tile of its own, but stands on whatever is there, see sprinklerAt().
  Sprinkler: {
    category: 'Structure', love: 0, dearer: 1.07, onTop: true, cost: [120], cap: [0], noLevels: true, reach: () => SPRAY,
    describe: () => tx`Stands on top of anything: a tree, a field, a road or a building. Waters everything up to ${SPRAY} tiles away, as well as a level 1 pond. It draws its water from the sea, a well, a pond, a canal or another sprinkler, up to ${HOSE} tiles away.`,
  },
  Road: {
    category: 'Structure', love: 1, dearer: 1, road: true, via: 'road', cost: [15], cap: [0], noLevels: true,
    work: (g, f, add) => { const on = g.connected(f).filter(isBuilding); if (on.length > 1) for (const o of on) add(o, 0, roadLove); },
    describe: f => f.level > 1 ? betterRoad(f.level) : 'Raises love by 0.3% a day for every building its network connects, once there are two. Brings customers to markets.',
  },
  Granary: {
    category: 'Structure', love: 7, road: true, via: 'road', cost: [350, 360, 380, 450, 410, 450, 460, 500], jobs: [1, 1, 1, 1, 2, 2, 2, 2],
    paths: [{ id: 'cellars', name: 'Wide cellars', text: 'Fisheries and apiaries on its roads count too.' }, { id: 'pantry', name: 'Rich pantry', text: 'Mills, farms and wheat bring two fifths more love.' }],
    perks: { 8: 'Full stores: homes on its road stay warm in winter.' },
    work: (g, f, add) => {
      for (const o of g.connected(f)) if (o.type === 'Mill' || o.type === 'Farm' || took(f, 'cellars') && (o.type === 'Fishery' || o.type === 'Apiary')) add(o, 0, granaryGives(f));
      for (const o of g.around(f, 2)) if (o.type === 'Wheat' && alive(o)) add(o, 0, granaryGives(f) / 4);
    },
    describe: f => tx`Stores grain. Raises love by ${short(granaryGives(f))}% a day for every mill${took(f, 'cellars') ? ', farm, fishery or apiary' : ' or farm'} connected by road, and by a quarter of that for every wheat field up to 2 tiles away.`,
  },
  Conifer: {
    category: 'Plant', love: 3, dearer: PLANT, cost: [30, 65, 65, 85, 90, 95, 110, 120], reach: f => f.level > 7 ? 2 : 1, maxLife: () => 10,
    gate: treeGate, gateHint: treeHint, perks: { ...treePerks, 5: 'Evergreen: it gives a fifth more love in winter.' },
    work: (g, f, add) => add(f, 0, at(coniferLove, f) * g.oakBonus(f) * (f.level > 4 && g.seasonOf(f).id === 'winter' ? COLD : 1)),
    describe: f => tx`Raises love by ${at(coniferLove, f)}% a day. Lives longer than a tree.${f.level < 4 ? ' Loses one life every 5 days unless watered.' : ''}`,
  },
  Library: {
    category: 'Structure', love: 25, road: true, via: 'land', cost: [1200, 650, 650, 650, 650, 650, 650, 850], jobs: [1, 1, 1, 1, 2, 2, 2, 2],
    paths: [{ id: 'boats', name: 'Books by boat', text: 'People on your other lands read too.' }, { id: 'press', name: 'Printing press', text: 'It sells newspapers: $1 a day for everyone on its island.' }],
    perks: { 8: 'Good plans: every upgrade costs 5% less.' },
    work: (g, f, add) => {
      const rate = at(libraryLove, f), all = [];
      for (const o of took(f, 'boats') ? g.figures : g.onLand(f)) if (g.capacity(o)) all.push(o);
      const others = sameOnLand(g, f), love = all.reduce((n, o) => n + rate * g.capacity(o), 0), home = landAt(f.x, f.y);
      for (const o of all) add(landAt(o.x, o.y) === home ? o : f, 0, rate * g.capacity(o));
      split((o, m, l) => add(o, 0, o === f ? 0 : l), f, 0, love, others);
      if (took(f, 'press')) add(f, all.reduce((n, o) => n + g.capacity(o), 0) / (1 + others.length), 0);
    },
    describe: f => tx`Raises love by ${at(libraryLove, f)}% a day for every inhabitant of ${took(f, 'boats') ? 'the kingdom' : 'its island'}.${took(f, 'press') ? ' Sells them newspapers for $1 a day.' : ''} Libraries on one island share the readers.`,
  },
  Church: {
    category: 'Structure', love: 10, road: true, via: 'land', cost: [800, 600, 600, 800, 600, 600, 800, 1700], jobs: [1, 1, 1, 1, 2, 2, 2, 2],
    paths: [{ id: 'bells', name: 'Great bells', text: 'They drown the noise: houses up to 3 tiles away no longer mind it.' }, { id: 'pilgrims', name: 'Pilgrims', text: 'They come for the love: $0.50 a day for every 1% of it.' }],
    perks: { 8: 'Buildings far away count as if they were 4 tiles away.' },
    work: (g, f, add) => { for (const o of g.onLand(f)) if (o !== f && isBuilding(o)) add(o, 0, at(churchLove, f) / Math.min(f.level > 7 ? 4 : 99, apart(o, f))); if (took(f, 'pilgrims')) add(f, g.love / 2, 0); },
    describe: f => tx`Raises love by up to ${at(churchLove, f)}% a day for every building on its island. Closer buildings count for more.${took(f, 'pilgrims') ? ' Pilgrims pay $0.50 a day for every 1% of love.' : ''}`,
  },
  // ---- plants spread by themselves around these
  Nursery: {
    category: 'Structure', love: 4, road: true, cost: [120, 175, 345, 460], jobs: [1, 1, 2, 2], reach: f => at(growReach, f),
    perks: { 3: 'Plants conifers, and reaches 3 tiles.' },
    paths: [{ id: 'glass', name: 'Glasshouse', text: 'It works in winter too.' }, { id: 'orchard', name: 'Orchard', text: 'It sells fruit: $0.50 a day per level of every tree it reaches.' }],
    work: (g, f, add) => { if (took(f, 'orchard')) for (const p of g.around(f, at(growReach, f))) if (isTree(p) && alive(p)) add(p, p.level / 2 / g.sharers(f.type, p), 0); },
    sows: { every: f => at(growDays, f), type: f => f.level > 2 ? 'Conifer' : 'Tree', tends: isTree, tend: (g, f, p) => { if (p.level > f.level) return false; p.level++; p.life = g.maxLife(p); return true; } },
    describe: f => tx`${every(f)} plants a ${f.level > 2 ? 'conifer' : 'tree'} on a free tile up to ${at(growReach, f)} tiles away. With no room left, it raises a tree there by one level, up to level ${f.level + 1}. Trees around it do not age, and you can raise them to level ${2 * f.level > 3 ? 2 * f.level : 3}. You can build over what it planted. Sawmills use it as wood, and it never wears down.${took(f, 'orchard') ? ' Its fruit earns $0.50 a day per level of these trees; nurseries share them.' : ''}`,
  },
  Farm: {
    category: 'Structure', love: 3, road: true, cost: [150, 160, 350, 450], jobs: [1, 2, 2, 3], reach: f => at(growReach, f), season: { autumn: 1.5 },
    perks: { 3: 'Good manure: its wheat grows one level higher.' },
    paths: [{ id: 'glass', name: 'Warm barn', text: 'It works in winter too.' }, { id: 'stall', name: 'Wool and ham', text: 'Its animals earn a third more.' }], // the ids are older than the animals
    good: 'Truffles', // only while its pigs dig, see makes()
    work: (g, f, add) => {
      for (const p of g.uses(f)) if (foodOf(g, p)) add(p, farmEarns(f) * foodOf(g, p), 0);
      for (const p of g.digs(f)) add(p, truffleEarns(f, p), 0);
    },
    sows: { every: f => at(growDays, f), type: () => 'Wheat', tends: p => p.type === 'Wheat', tend: (g, f, p) => { if (p.life >= g.maxLife(p)) return false; p.life = g.maxLife(p); return true; } },
    describe: f => tx`Its sheep and pigs eat wheat: they earn $${short(farmEarns(f))} a day per level of all wheat up to ${at(growReach, f)} tiles away, half more in autumn. ${every(f)} sows wheat on a free tile there, or makes the weakest fresh again. Wheat around it does not age. You can build over what it sowed.`,
  },
  Apiary: {
    category: 'Structure', love: 5, road: true, cost: [160, 130, 250, 350], jobs: [1, 1, 2, 2], good: 'Honey', reach: f => at(growReach, f),
    perks: { 3: 'Shares its flowers with one apiary less.' },
    paths: [{ id: 'candles', name: 'Candle makers', text: 'Candles for every home: 2% love a day.' }, { id: 'clover', name: 'Clover honey', text: 'Every plant earns half as much again.' }],
    work: (g, f, add) => {
      const rate = honeyEarns(f); let sum = 0;
      for (const p of g.around(f, at(growReach, f))) { const n = nectarOf(g, p); if (n) { add(p, rate * n, 0); sum += n; } }
      split((o, m) => add(o, o === f ? 0 : m, 0), f, rate * sum, 0, sameKind(g, f, at(growReach, f)), f.level > 2);
      if (took(f, 'candles')) add(f, 0, 2);
    },
    describe: f => tx`Bees earn $${short(honeyEarns(f))} a day for every plant up to ${at(growReach, f)} tiles away. Flowers in bloom count for several plants. Apiaries that close to each other share the flowers.`,
  },
  // ---- goods on wheels: laid as a Road of a higher level, see laid()
  PavedRoad: { label: 'Paved road', category: 'Structure', love: 1, dearer: 1, road: true, via: 'road', cost: [ROAD_COST[1]], cap: [0], noLevels: true, lays: 2, describe: () => betterRoad(2) },
  CartRoad: { label: 'Cart road', category: 'Structure', love: 1, dearer: 1, road: true, via: 'road', cost: [ROAD_COST[2]], cap: [0], noLevels: true, lays: 3, describe: () => betterRoad(3) },
  Stable: {
    category: 'Structure', love: 4, road: true, via: 'road', cost: [300, 220, 260, 500], jobs: [1, 1, 2, 2],
    paths: [{ id: 'school', name: 'Riding school', text: 'Every child learns to ride: 3% more love a day.' }, { id: 'reins', name: 'Long reins', text: 'Goods travel half as far again on its roads.' }],
    work: (g, f, add) => add(f, 0, at(stableLove, f) + (took(f, 'school') ? 3 : 0)),
    describe: f => tx`Horses for the carts: every building on its paved and cart roads can get ${EACH + at(stableMore, f)} deliveries instead of ${EACH}. The best stable on the roads counts. Raises love by ${at(stableLove, f) + (took(f, 'school') ? 3 : 0)}% a day.${took(f, 'reins') ? ' Goods travel half as far again.' : ''}`,
  },
  // ---- better wood, and flowers that never wither
  Cherry: {
    category: 'Plant', love: 3, dearer: PLANT, cost: [40, 65, 90, 90, 110, 120, 130, 150], reach: f => f.level > 7 ? 2 : 1, maxLife: f => 4 + f.level,
    gate: treeGate, gateHint: treeHint, perks: treePerks,
    work: (g, f, add) => add(f, 0, at(cherryLove, f) * g.oakBonus(f)),
    describe: f => tx`Raises love by ${at(cherryLove, f)}% a day. Its wood is worth half as much again as that of a plain tree, and in spring bees count it twice.${f.level < 4 ? ' Loses one life every 5 days unless watered.' : ''}`,
  },
  Walnut: {
    category: 'Plant', love: 2, dearer: PLANT, cost: [80, 85, 110, 115, 140, 150, 165, 185], reach: f => f.level > 7 ? 2 : 1, maxLife: () => 14,
    gate: treeGate, gateHint: treeHint, perks: treePerks,
    work: (g, f, add) => add(f, 0, at(walnutLove, f) * g.oakBonus(f)),
    describe: f => tx`Pigs of a farm nearby dig for truffles under it. Its wood is worth twice that of a plain tree. Raises love by ${at(walnutLove, f)}% a day and lives long.${f.level < 4 ? ' Loses one life every 5 days unless watered.' : ''}`,
  },
  Clover: {
    category: 'Plant', love: 1, dearer: PLANT, cost: [20], noLevels: true, perennial: true, reach: () => 1, maxLife: () => 10,
    work: (g, f, add) => add(f, 0, flowerLove.Clover),
    describe: () => tx`Blooms in summer: bees count it as ${NECTAR.Clover} plants, and it feeds the animals of farms like wheat of level ${PASTURE_FOOD}. Then it rests and comes back by itself. It never withers, and wheat beside it does not age. Raises love by ${flowerLove.Clover}% a day.`,
  },
  Wildflowers: {
    category: 'Plant', love: 2, dearer: PLANT, cost: [25], noLevels: true, perennial: true, reach: () => 1, maxLife: () => 10,
    work: (g, f, add) => add(f, 0, flowerLove.Wildflowers),
    describe: () => tx`Bloom from spring to autumn: bees count them as ${NECTAR.Wildflowers} plants. In winter they rest and come back by themselves. They never wither. Raise love by ${flowerLove.Wildflowers}% a day.`,
  },
  Heather: {
    category: 'Plant', love: 1, dearer: PLANT, cost: [30], noLevels: true, perennial: true, reach: () => 1, maxLife: () => 10,
    work: (g, f, add) => add(f, 0, flowerLove.Heather),
    describe: () => tx`Blooms in autumn: bees count it as ${NECTAR.Heather} plants. Then it rests and comes back by itself. It never withers. Raises love by ${flowerLove.Heather}% a day.`,
  },
  // ---- around the farm, and around the sawmill
  Pasture: {
    category: 'Structure', love: 2, dearer: 1.07, road: false, cost: [45], noLevels: true, reach: () => 1,
    describe: () => tx`Feeds the animals of farms like wheat of level ${PASTURE_FOOD} and never wears down. A farm keeps one more sheep for every pasture it uses, up to ${MORE_SHEEP}.`,
  },
  Carpenter: {
    category: 'Structure', love: 2, road: true, cost: [400, 200, 280, 650], jobs: [1, 2, 3, 4], good: 'Furniture', reach: () => 2,
    paths: [{ id: 'cradles', name: 'Cradles', text: 'A cradle for every home: 3% love a day.' }, { id: 'fine', name: 'Fine furniture', text: 'It earns a quarter more.' }],
    work: (g, f, add) => {
      const { mills, kinds } = g.workshop(f), rate = furnitureEarns(f) * kinds * (g.nearMarket(f) ? 1 : 0.5);
      for (const m of mills) add(m, rate / g.sharers(f.type, m), 0);
      if (took(f, 'cradles')) add(f, 0, 3);
    },
    describe: f => tx`Makes furniture: earns $${short(furnitureEarns(f))} a day for every working sawmill up to 2 tiles away, ${MOST_MILLS} at most, times the kinds of wood they cut. A market connected by road sells it. Without one it goes for half the price. Carpenters share the sawmills.`,
  },
  Weaver: {
    category: 'Structure', love: 4, road: true, cost: [300, 170, 210, 600], jobs: [1, 2, 3, 4], good: 'Cloth', reach: () => 2, season: { winter: 1.5 },
    paths: [{ id: 'dresses', name: 'Wedding dresses', text: 'White cloth for every bride: 3% love a day.' }, { id: 'coats', name: 'Winter coats', text: 'It earns a quarter more.' }],
    work: (g, f, add) => { for (const o of g.uses(f)) if (o.type === 'Farm' && !g.deserted(o)) add(o, clothEarns(f) * g.sheepOf(o) / g.sharers(f.type, o), 0); if (took(f, 'dresses')) add(f, 0, 3); },
    describe: f => tx`Makes cloth: earns $${short(clothEarns(f))} a day for every sheep of the farms up to 2 tiles away, half more in winter. Pastures bring more sheep. Weavers share the sheep of a farm.`,
  },
  ShepherdHut: {
    label: 'Shepherd hut', category: 'Structure', love: 5, road: true, cost: [220, 120, 170, 480], jobs: [1, 1, 2, 2], good: 'Cheese', reach: () => 2,
    paths: [{ id: 'songs', name: 'Highland songs', text: 'They sing in the evening: 2% love a day.' }, { id: 'smoked', name: 'Smoked cheese', text: 'It earns a quarter more.' }],
    work: (g, f, add) => {
      const clover = 1 + Math.min(5, g.around(f, 2).filter(o => o.type === 'Clover').length) / 10;
      for (const o of g.uses(f)) if (o.type === 'Farm' && !g.deserted(o)) add(o, cheeseEarns(f) * clover * g.sheepOf(o) / g.sharers(f.type, o), 0);
      if (took(f, 'songs')) add(f, 0, 2);
    },
    describe: f => tx`Makes cheese: earns $${short(cheeseEarns(f))} a day for every sheep of the farms up to 2 tiles away, and a tenth more for every clover there, up to half more. Shepherd huts share the sheep of a farm.`,
  },
  // ---- the shore and the sea
  Fishery: {
    category: 'Shore', love: 2, road: true, shore: true, cost: [90, 150, 210, 270], jobs: [1, 2, 3, 5], good: 'Fish', reach: () => 2,
    perks: { 3: 'Sails further out: one fishery nearby no longer takes its fish.' },
    paths: [{ id: 'feasts', name: 'Friday feasts', text: 'Fish for everyone: 2% love a day.' }, { id: 'nets', name: 'Wide nets', text: 'It earns two fifths more.' }],
    work: (g, f, add) => { split(add, f, fishEarns(f) * g.lightBonus(f), 0, sameKind(g, f, 2), f.level > 2); if (took(f, 'feasts')) add(f, 0, 2); },
    describe: f => tx`Earns $${short(fishEarns(f))} a day. Fisheries within 2 tiles of each other share the fish. A lighthouse nearby adds half or more.`,
  },
  Harbour: {
    category: 'Shore', love: 8, road: true, shore: true, cost: [400, 805, 920, 1035], jobs: [1, 2, 3, 4], ships: [1, 2, 3, 4],
    perks: { 3: 'Fast ships: trading voyages take a day less.' },
    paths: [{ id: 'trade', name: 'Trading house', text: 'Every cargo of your ships sells for a quarter more.' }, { id: 'cruise', name: 'Love boats', text: 'Honeymoon cruises cost a third less and bring 15% love instead of 10%.' }],
    describe: f => tx`Home of ${f.level === 1 ? 'one ship' : f.level + ' ships'}. Ships settle islands, trade and take couples on cruises. It has to stay while its ships are needed.`,
  },
  Lighthouse: {
    category: 'Shore', love: 15, road: true, shore: true, cost: [600, 175, 400, 460], jobs: [1, 1, 1, 1], reach: f => at(beamReach, f),
    perks: { 3: 'Brighter: boats in its light earn 75% more instead of half.', 4: 'A beacon: boats in its light earn twice as much.' },
    describe: f => tx`Fisheries and pearl divers up to ${at(beamReach, f)} tiles away earn ${percent(at(beamMore, f))} more. Storms hit far voyages three times less often.`,
  },
  Station: {
    label: 'Weather station', weather: true, category: 'Structure', love: 10, road: true, via: 'land', cost: [400, 300, 450, 800], jobs: [1, 1, 2, 2],
    perks: { 2: 'Barometer: it sees eight days ahead.', 3: 'Early warnings: people save what they can, so the harm of weather is halved. It sees as far as the next season.' },
    paths: [{ id: 'almanac', name: 'Almanac', text: 'It sees the whole year ahead and what weather each of your islands will have.' }, { id: 'drill', name: 'Storm drill', text: 'Only a fifth of the harm of weather is left, and ships ride out usual storms.' }],
    describe: f => tx`Sees the weather ${at(lookAhead, f)} days ahead and how bad it is.${f.level > 2 ? ' The harm of weather is smaller.' : ''}`,
  },
  Landing: {
    category: 'Shore', love: 10, road: true, shore: true, cost: [0, 175, 290, 1035], cap: [3, 5, 8, 12], fixed: true,
    perks: { 4: 'The island feeds itself: it no longer keeps a ship busy.' },
    describe: f => tx`Where settlers came ashore.${f.level < 4 ? ' One of your ships keeps the island supplied.' : ''}`,
  },
  // ---- trade
  Bank: {
    category: 'Structure', love: 4, road: true, single: true, cost: [900, 700, 1000, 1800], jobs: [1, 2, 3, 4],
    paths: [{ id: 'fair', name: 'Fair lender', text: 'Loans cost only half the interest.' }, { id: 'vault', name: 'Big vault', text: 'It lends 16 days of income, over 50 nights.' }],
    describe: f => { const { days, nights, rate } = lendsOf(f); return tx`Lends you up to ${days} days of income at once. You pay it back over ${nights} nights, with ${percent(rate)} interest. Your kingdom can have one bank and one loan at a time.`; },
  },
  Market: {
    category: 'Structure', love: 6, road: true, via: 'road', cost: [500, 500, 700, 1200], jobs: [2, 4, 6, 8],
    perks: { 3: 'Something for everyone: every home it reaches adds 0.3% love a day.' },
    paths: [{ id: 'stalls', name: 'Own stalls', text: 'They count as one more kind of goods.' }, { id: 'evening', name: 'Evening market', text: 'Homes it reaches pay half as much again and add 0.5% love a day instead of 0.3%.' }],
    steps: f => at(marketSteps, f),
    work: (g, f, add) => {
      for (const o of g.customers(f)) add(o, customerPays(f) * o.level / g.sharers(f.type, o), took(f, 'evening') ? 0.5 : f.level > 2 ? 0.3 : 0);
      split(add, f, at(marketMoney, f) * variety(g.goods.length, took(f, 'stalls')), 0, sameOnLand(g, f));
    },
    describe: f => tx`Earns $${at(marketMoney, f)} a day times the kinds of goods you have, squared: 2 kinds count 4 times, 5 kinds 25 times. After ${VARIETY} kinds every further one adds ${STEP}. Markets on one island share that. Also earns $${short(customerPays(f))} for everyone in a house up to ${at(marketSteps, f)} steps away by road.`,
  },
  Inn: {
    category: 'Structure', love: 8, road: true, via: 'land', cost: [600, 400, 850, 650], jobs: [2, 4, 6, 8], season: { summer: 1.5 },
    perks: { 3: 'Wedding parties: 3% love a day.' },
    paths: [{ id: 'kitchen', name: 'Famous kitchen', text: 'One other inn on its island no longer takes its guests.' }, { id: 'suites', name: 'Honeymoon suites', text: '3% more love a day.' }],
    work: (g, f, add) => { split(add, f, at(innMoney, f) * g.love * (1 + Math.min(g.settled.length, 3) / 2), 0, sameOnLand(g, f), took(f, 'kitchen')); if (f.level > 2) add(f, 0, took(f, 'suites') ? 6 : 3); },
    describe: f => tx`Guests come for the love: earns $${at(innMoney, f)} a day for every 1% of it, and half as much again for every island you settled, up to three. Half more in summer. Inns on one island share the guests.`,
  },
  // ---- only on one of the islands
  Vineyard: {
    category: 'Island', love: 6, road: true, land: 'rich', cost: [350, 345, 400, 520], jobs: [2, 3, 5, 7], good: 'Wine', reach: () => 1, season: { autumn: 1.5 },
    perks: { 3: 'Shares the sun with one vineyard less.' },
    paths: [{ id: 'weddings', name: 'Wedding wine', text: 'Twice the love.' }, { id: 'cellar', name: 'Old cellar', text: 'Its wine sells for a quarter more.' }],
    work: (g, f, add) => { split(add, f, wineEarns(f), 0, sameKind(g, f, 1), f.level > 2); add(f, 0, f.level / 2 * (took(f, 'weddings') ? 2 : 1)); },
    describe: f => tx`Earns $${short(wineEarns(f))} and raises love by ${f.level / 2 * (took(f, 'weddings') ? 2 : 1)}% a day. Half more money in autumn. Vineyards beside each other share the sun, and the money.`,
  },
  Quarry: {
    category: 'Island', love: -8, road: true, land: 'rock', cost: [500, 550, 700, 850], jobs: [3, 5, 7, 9], good: 'Stone', reach: () => 1,
    perks: { 3: 'Careful blasting: houses no longer mind it.' },
    paths: [{ id: 'pit', name: 'Deeper pit', text: 'One quarry beside it no longer takes its rock.' }, { id: 'sculptors', name: 'Sculptors', text: 'Statues for every square: 3% love a day.' }],
    work: (g, f, add) => { split(add, f, at(stoneMoney, f), 0, sameKind(g, f, 1), took(f, 'pit')); if (took(f, 'sculptors')) add(f, 0, 3); },
    describe: f => tx`Earns $${at(stoneMoney, f)} a day. Quarries beside each other share the rock${f.level < 3 ? ', and houses beside one suffer from the noise' : ''}.`,
  },
  Pearlery: {
    category: 'Island', love: 6, road: true, land: 'coral', shore: true, cost: [450, 520, 635, 745], jobs: [2, 4, 6, 8], good: 'Pearls', reach: () => 2,
    perks: { 3: 'Deeper dives: one pearlery nearby no longer takes its pearls.' },
    paths: [{ id: 'rings', name: 'Wedding rings', text: 'Pearls for every couple: 3% love a day.' }, { id: 'deep', name: 'Big pearls', text: 'It earns a quarter more.' }],
    work: (g, f, add) => { split(add, f, pearlEarns(f) * g.lightBonus(f), 0, sameKind(g, f, 2), f.level > 2); if (took(f, 'rings')) add(f, 0, 3); },
    describe: f => tx`Divers earn $${short(pearlEarns(f))} a day. Pearleries within 2 tiles of each other share the pearls. A lighthouse nearby adds half or more.`,
  },
  // ---- only on islands of the open sea, see offers.js
  Glassworks: {
    category: 'Island', love: -4, road: true, land: 'volcano', cost: [5000, 10000, 20000, 40000], jobs: [3, 5, 7, 9], good: 'Glass', reach: () => 2,
    work: (g, f, add) => { const mill = g.kilnWood(f); if (mill) add(mill, at(glassMoney, f) / g.sharers(f.type, mill), 0); },
    describe: f => tx`Melts sand into glass: earns $${at(glassMoney, f)} a day. Needs timber: a working sawmill up to 2 tiles away. Glassworks at one sawmill share its timber.`,
  },
  Forge: {
    category: 'Island', love: -4, road: true, land: 'volcano', cost: [5000, 10000, 20000, 40000], jobs: [3, 5, 7, 9], good: 'Iron', reach: () => 2,
    work: (g, f, add) => split(add, f, at(forgeMoney, f), 0, sameKind(g, f, 2)),
    describe: f => tx`Makes iron at home, ${f.level} a day: every one of them makes all upgrades 2% cheaper, 5 of them at most, together with iron from abroad. Earns $${at(forgeMoney, f)} a day. Forges within 2 tiles of each other share the money.`,
  },
  DigSite: {
    label: 'Dig site', category: 'Island', love: 3, road: true, land: 'ruins', cost: [5000, 10000, 20000, 40000], jobs: [2, 3, 4, 5], reach: () => 1,
    work: (g, f, add) => add(f, 0, at(digLove, f)),
    describe: f => tx`Looks for old things: every night it finds one with a chance of ${percent(at(findChance, f))}, and a quarter more for every old wall beside it, up to four. There are ${FINDS.length} different finds. A museum shows them. Raises love by ${at(digLove, f)}% a day.`,
  },
  Museum: {
    category: 'Island', love: 20, road: true, land: 'ruins', cost: [5000, 10000, 20000, 40000], jobs: [1, 2, 3, 4],
    work: (g, f, add) => add(f, 0, at(findLove, f) * g.finds.length / g.once('Museum', () => g.figures.filter(o => o.type === 'Museum')).length),
    describe: f => tx`Shows what was found: raises love by ${at(findLove, f)}% a day for every different find. Museums share the finds.`,
  },
  IceCellar: {
    label: 'Ice cellar', category: 'Island', love: 3, road: true, land: 'snowy', cost: [5000, 10000, 20000, 40000], jobs: [1, 1, 2, 2], holds: iceHolds,
    describe: f => tx`Keeps up to ${at(iceHolds, f)} units of food in the ice: whatever homes and deals leave. On days when homes are short of food, it gives them what they miss. Several cellars keep more.`,
  },
  SledgeRun: {
    label: 'Sledge run', category: 'Island', love: 10, road: true, land: 'snowy', via: 'land', cost: [5000, 10000, 20000, 40000], jobs: [1, 1, 2, 2],
    work: (g, f, add) => split(add, f, 0, at(sledgeLove, f) * g.onLand(f).filter(o => g.capacity(o)).length, sameOnLand(g, f)),
    describe: f => tx`Children and grown-ups race down the hill: raises love by ${at(sledgeLove, f)}% a day for every home on its island. Sledge runs on one island share the homes.`,
  },
  Crater: {
    category: 'Island', love: 0, road: false, land: 'volcano', size: [2, 2], fixed: true, noLevels: true, cost: [0], reach: () => 1,
    describe: () => 'The volcano sleeps, but it snores. Nothing can be built on it. Houses beside it lose love, as they do beside a quarry.',
  },
  // digs: it can be taken away like a building, though nobody can build one.
  OldWall: {
    label: 'Old wall', category: 'Island', love: 0, road: false, land: 'ruins', fixed: true, digs: true, noLevels: true, cost: [0],
    work: (g, f, add) => add(f, 0, 0.3),
    describe: () => 'Nobody knows who built it. It raises love by 0.3% a day, and a dig site beside it finds more. You can dig it out to make room; nobody can build another one.',
  },
  // ---- hot springs
  Bathhouse: {
    category: 'Island', love: 15, road: true, land: 'springs', cost: [5000, 10000, 20000, 40000], jobs: [2, 3, 4, 5], reach: () => 2,
    work: (g, f, add) => { const near = g.around(f, 2), warm = at(bathLove, f) * (near.some(o => o.type === 'HotSpring') ? 1.5 : 1); for (const o of near) if (g.capacity(o)) add(o, 0, warm / g.sharers(f.type, o)); },
    describe: f => tx`Raises love by ${at(bathLove, f)}% a day for every home up to 2 tiles away, and half more with the hot spring that close. Bathhouses share the homes.`,
  },
  TeaGarden: {
    label: 'Tea garden', category: 'Island', love: 6, road: true, land: 'springs', cost: [5000, 10000, 20000, 40000], jobs: [2, 3, 4, 5], good: 'Tea', reach: () => 1,
    work: (g, f, add) => { split(add, f, at(teaMoney, f), 0, sameKind(g, f, 1)); add(f, 0, at(teaLove, f)); },
    describe: f => tx`Grows tea in the warm mist: earns $${at(teaMoney, f)} and raises love by ${at(teaLove, f)}% a day. Tea gardens beside each other share the money.`,
  },
  HotSpring: {
    label: 'Hot spring', category: 'Island', love: 0, road: false, land: 'springs', fixed: true, noLevels: true, cost: [0], reach: () => 1,
    work: (g, f, add) => add(f, 0, 1),
    describe: () => 'Warm water from deep below. Because of it winter never comes to this island. It raises love by 1% a day and counts as green for the houses beside it. Nothing can be built on it.',
  },
  // ---- old forest
  Treehouse: {
    category: 'Island', love: 10, road: true, land: 'forest', on: 'AncientTree', cost: [5000, 10000, 20000, 40000], cap: [3, 5, 7, 9],
    work: (g, f, add) => add(f, treetopMoney * g.capacity(f), at(treetopLove, f)),
    describe: f => tx`A home in the branches of an ancient tree, which it does not harm. Earns $${treetopMoney} a day for every inhabitant and raises love by ${at(treetopLove, f)}% a day. No noise gets up there.`,
  },
  InstrumentMaker: {
    label: 'Instrument maker', category: 'Island', love: 8, road: true, land: 'forest', cost: [5000, 10000, 20000, 40000], jobs: [2, 3, 4, 5], good: 'Instruments', reach: () => 2,
    work: (g, f, add) => { for (const o of g.around(f, 2).filter(isAncient).sort((a, b) => g.sharers(f.type, a) - g.sharers(f.type, b)).slice(0, MOST_TUNES)) add(o, at(tuneMoney, f) / g.sharers(f.type, o), 0); },
    describe: f => tx`Makes instruments from fallen branches: earns $${at(tuneMoney, f)} a day for every ancient tree up to 2 tiles away, ${MOST_TUNES} at most. Makes ${f.level} a day: every one of them makes festivals 5% stronger, 5 of them at most. Instrument makers share the trees.`,
  },
  AncientTree: {
    label: 'Ancient tree', category: 'Island', love: 0, road: false, land: 'forest', fixed: true, noLevels: true, cost: [0], reach: () => 2,
    work: (g, f, add) => add(f, 0, 1),
    describe: () => 'It was here before anybody. Nobody may fell it. It raises love by 1% a day and counts as green for houses up to 2 tiles away. A treehouse can stand on it.',
  },
  // ---- landmarks: one per land, for all of it
  Plaza: {
    category: 'Landmark', love: 15, road: true, via: 'land', unique: 'land', dearer: 1.5, cost: [2000, 300, 350, 700],
    perks: { 3: 'Fireworks: festivals last 2 days longer.', 4: 'Everyone helps: festivals cost a third less.' },
    work: (g, f, add) => add(f, 0, at(plazaLove, f)),
    describe: f => tx`The place to meet: raises love by ${at(plazaLove, f)}% a day. Hold festivals here: love and income rise for some days, more with every level.`,
  },
  GreatOak: {
    label: 'Great oak', category: 'Landmark', love: 20, road: false, via: 'land', unique: 'land', dearer: 1.5, cost: [2500, 1380, 1380, 2530],
    perks: { 3: 'Acorns: trees on its island can grow to level 8 without foresters.', 4: 'Blossom on every sill: all houses on its island count as beside green.' },
    describe: f => tx`Plants on its island never age, and trees there give ${percent(at(oakLove, f) - 1)} more love.`,
  },
  Guildhall: {
    category: 'Landmark', love: 10, road: true, via: 'land', unique: 'land', dearer: 1.5, cost: [2000, 920, 1035, 1725],
    perks: { 3: 'Apprentices: workplaces on its island need one hand less.', 4: 'Masters: upgrades on its island cost 10% less.' },
    describe: f => tx`Sawmills, mills and all workplaces on its island earn ${percent(at(guildMoney, f))} more.`,
  },
  // ---- defence
  Barracks: {
    category: 'Defence', military: true, love: -3, road: true, cost: [400, 345, 520, 690], room: f => [5, 10, 18, 30][f.level - 1] + (took(f, 'bunks') ? 12 : 0),
    perks: { 3: 'Drill: soldiers at home defend for one and a half.' },
    paths: [{ id: 'kitchen', name: 'Field kitchen', text: 'All your soldiers cost half the upkeep.' }, { id: 'bunks', name: 'More bunks', text: 'Room for 12 more soldiers.' }],
    describe: f => tx`Room for ${TYPES.Barracks.room(f)} soldiers. Soldiers do not work and cost $${SOLDIER_UPKEEP} a day each. They defend every land you own.`,
  },
  Watchtower: {
    category: 'Defence', military: true, love: 0, road: true, cost: [250, 230, 345, 520], reach: f => 1 + f.level,
    perks: { 3: 'Signal fires: every building it guards counts double.' },
    paths: [{ id: 'lullaby', name: 'Night watch', text: 'Everyone sleeps soundly: 2% love a day.' }, { id: 'bastion', name: 'Bastion', text: 'Thick walls: 8 more defence.' }],
    work: (g, f, add) => { if (took(f, 'lullaby')) add(f, 0, 2); },
    defence: (g, f, add) => { add(f, towerHolds(f)); for (const o of g.around(f, 1 + f.level)) if (isBuilding(o)) add(o, f.level > 2 ? 1 : 0.5); },
    describe: f => tx`Adds ${towerHolds(f)} to the defence of its island, and ${f.level > 2 ? 1 : 0.5} for every building up to ${1 + f.level} tiles away.`,
  },
  Wall: {
    category: 'Defence', military: true, love: 0, dearer: 1, road: false, cost: [25], noLevels: true,
    defence: (g, f, add) => add(f, shoreSides(f.x, f.y).length ? 2 : 1),
    describe: () => 'Adds 1 to the defence of its island, 2 at the edge of the land where attackers come ashore.',
  },
  ...megaTypes,
  // ---- keepsakes: for royal wishes and from long journeys, see reign.js. They cost nothing, and there are only as many as the player was given.
  ...Object.fromEntries([
    ['Statue', 'Statue', 1, 'Two lovers of white stone, dancing.'], ['Maypole', 'Maypole', 1, 'Long ribbons turn in the wind around a wreath of flowers.'], ['Fountain', 'Fountain', 1, 'Water falls from bowl to bowl. People toss in a coin and make a wish.'],
    ['RoseBed', 'Rose bed', 1, 'Rare blue roses that bloom all year, in the shape of a heart.'], ['Sundial', 'Sundial', 1, 'It only counts the sunny hours.'], ['LoveArch', 'Love arch', 1, 'Whoever kisses under these roses stays together, they say.'],
    ['Bandstand', 'Bandstand', 1, 'On warm evenings somebody always plays here.'], ['Dovecote', 'Dovecote', 1, 'White doves carry the love letters of the town.'], ['StarGlobe', 'Star globe', 2, 'Golden rings from the far side of the sea. They show where every star stands.'],
    // for royal projects only, see tax.js, in the order in which they come
    ['Carousel', 'Carousel', 2, 'Painted horses go round and round to a little tune.', true], ['Balloon', 'Hot-air balloon', 2, 'From up there the whole kingdom looks like a heart.', true], ['SwanPool', 'Swan pool', 2, 'Two swans who never leave each other.', true],
    ['MusicBox', 'Music box', 2, 'It plays the waltz of the Great Wedding, over and over.', true], ['LanternTree', 'Lantern tree', 2, 'Every lantern holds the wish of somebody who loves.', true], ['Peacock', 'Peacock', 2, 'It shows off its tail to everyone who walks by.', true],
    ['Telescope', 'Telescope', 2, 'Couples pick a star here and give it a name.', true], ['CrystalHeart', 'Crystal heart', 2, 'It was found deep under the hills, already in this shape.', true], ['WindHarp', 'Wind harp', 2, 'The wind plays it, and no two songs are the same.', true],
    ['FerrisWheel', 'Ferris wheel', 2, 'It always stops at the top for a while, just long enough for a kiss.', true],
  ].map(([type, label, love, text, project = false]) => [type, {
    label, category: 'Keepsake', keepsake: true, project, love: 0, road: false, cost: [0], noLevels: true, work: (g, f, add) => add(f, 0, love), describe: () => tx`${text} Raises love by ${love}% a day.`,
  }])),
  Monument: {
    category: 'Structure', love: 25, road: false, cost: [500], cap: [1], noLevels: true, fixed: true,
    work: (g, f, add) => add(f, 24, 0), // carries the first days, when there is little else to earn from
    describe: () => 'The heart of the kingdom. Earns $24 a day.',
  },
};
