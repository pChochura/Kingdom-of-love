// The world and what every kingdom in it can do, the player's and the rivals': pure state, no rendering. Ported from the libGDX original, then extended
import { tx, tr } from './lang.js';
import { Climate, EFFECTS, FAIR, WEATHER, earnsWith } from './weather.js';
// with ranks, moods, neighbourhoods and wishes. RULES.md explains the differences.
import { LANDS, ISLANDS, SEA_KINDS, ALWAYS, TILES, landAt, isMade, shoreSides, onStart } from './lands.js';
import { FINDS } from './finds.js';
import { lendsOf } from './bank.js';
export { LANDS, ISLANDS, landAt, shoreSides } from './lands.js';
import { megaTypes, noiseLeft, calmOf, GREENERY, strengthOf, goodSite, STAGE_DAYS } from './mega.js';
/** The home of the classic map. Tiles and the centre of the world are counted from it on every map; how large a home really is stands in LANDS[0]. */
export const SIZE = 15;
const SIDES = [[-1, 0], [0, -1], [1, 0], [0, 1]]; // bits 1, 2, 4, 8 of the masks

/** Love every inhabitant costs per day: DRAIN, and CROWD more for every person above ROOMY, as a big town is harder to please, up to MOST_EACH (at 158 people): beyond that no town could keep up. In winter COLD times that without timber to burn. LASTING: how much of what a season adds to money is left where it never ends. */
export const DRAIN = 0.43, CROWD = 0.0155, ROOMY = 50, MOST_EACH = 2.1, COLD = 1.2, LASTING = 0.4;
/**
 * Love never fades by more than FADE in one night, and FADES more when all the love people need is missing: the more is missing, the faster it goes, in a hamlet as in a
 * great kingdom. Full love lasts two seasons when hardly anything is missing, and about a week when nobody cares at all: there is always time to put things right.
 */
export const FADE = 5, FADES = 10;
/** What becomes of a change of love in one night, when people need so much of it a day. */
export const fading = (change, need) => change < 0 ? Math.max(-FADE - FADES * missingOf(change, need), change) : change;
/** The share of the love people need that is missing, 0 to 1. */
export const missingOf = (change, need) => change < 0 ? Math.min(1, -change / need) : 0;
/** People who fix up homes give back at most this much in one night, or enough of them would make up for any shortage of love. */
export const MOST_CHEER = 3;

export const SEASON_DAYS = 10;
/** days: how long each lasts on this map, see lands.js. A year is all of them. */
export const SEASONS = [
  { id: 'spring', name: 'Spring', days: SEASON_DAYS, text: 'Nurseries and farms grow two plants at a time.' },
  { id: 'summer', name: 'Summer', days: SEASON_DAYS, text: 'Inns earn half more. Clover blooms.' },
  { id: 'autumn', name: 'Autumn', days: SEASON_DAYS, text: 'Harvest: mills, farms and vineyards earn half more. Heather blooms.' },
  { id: 'winter', name: 'Winter', days: SEASON_DAYS, text: 'Nothing grows by itself. Without timber to burn, people cost a fifth more love. Heated homes have bright windows and smoke.' },
];
// income and drain multiply what the kingdom earns and what its people cost in love. choices: whether the player decides what a building becomes at level 4.
export const DIFFICULTIES = {
  peaceful: { name: 'Peaceful', text: 'No fighting at all. Rivals only trade and visit.', income: 1.1, drain: 0.85, raids: false, invasions: false, homeAtRisk: false, choices: false, weather: 0 },
  easy: { name: 'Easy', text: 'Raiders may take money. Nobody loses land.', income: 1.1, drain: 0.9, raids: true, invasions: false, homeAtRisk: false, choices: false, weather: 0.7 },
  normal: { name: 'Normal', text: 'Raids and invasions. Your islands can be taken, your home cannot.', income: 1, drain: 1, raids: true, invasions: true, homeAtRisk: false, choices: true, weather: 1 },
  hard: { name: 'Hard', text: 'Less money, more worries. Lose your home and the game is over.', income: 0.9, drain: 1.1, raids: true, invasions: true, homeAtRisk: true, choices: true, weather: 1.25 },
};

// Most figures stand on one tile. One whose type has a `size` stands on a whole rectangle: x, y is its corner with the lowest numbers, `turned` that it lies the other way round.
const ONE = [1, 1];
/** How many tiles a figure covers, as [along x, along y]. */
export const spanOf = f => { const s = TYPES[f.type]?.size; return !s ? ONE : f.turned ? [s[1], s[0]] : s; };
/** Whether turning a figure of a type by 90 degrees makes a difference. */
export const canTurn = type => { const s = TYPES[type]?.size; return Boolean(s) && s[0] !== s[1]; };
/** Every tile a figure stands on, as [x, y]. */
export const tilesOf = f => { const [w, h] = spanOf(f); return w * h === 1 ? [[f.x, f.y]] : Array.from({ length: w * h }, (_, i) => [f.x + i % w, f.y + Math.floor(i / w)]); };
/** The land that any of these tiles is on, the first one that is not water. */
const landUnder = tiles => { const at = tiles.find(([x, y]) => landAt(x, y)); return at && landAt(...at); };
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
const within = (a, b, r) => {
  const [aw, ah] = spanOf(a), [bw, bh] = spanOf(b);
  return b.x - a.x < r + aw && a.x - b.x < r + bw && b.y - a.y < r + ah && a.y - b.y < r + bh;
};
export const near = (a, b) => within(a, b, 1);
const tileKey = (x, y) => (y + 512) * 1024 + x + 512;
export const signed = (n, d = 0) => (n < 0 ? '−' : '+') + Math.abs(n).toFixed(d);
// Money and love a day look the same wherever they are shown: +$15, −$1,200, +0.5%.
const WHOLE = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }); // made once: that is the slow part
export const num = n => WHOLE.format(Math.abs(n));
export const dec = n => { const a = Math.abs(n); return String(+a.toFixed(a < 0.1 ? 2 : 1)); };
export const signedCash = n => (n < 0 ? '−' : '+') + '$' + num(n);
export const signedLove = n => (n < 0 ? '−' : '+') + dec(n) + '%';
const at = (arr, f) => arr[f.level - 1];

// Population earns ranks, ranks unlock figures. The last three are the goals: they also need love, and love that is not falling.
// How many people and islands they ask for goes by the land, see lands.js; here stand the numbers of the classic map.
export const RANKS = [
  { name: 'Hamlet', population: 0, reward: 0, unlocks: ['House', 'Tree', 'Road', 'Well', 'Sawmill'] },
  { name: 'Village', population: 8, reward: 60, unlocks: ['Wheat', 'Mill', 'Conifer', 'Fishery', 'Nursery'] },
  { name: 'Town', population: 20, reward: 200, unlocks: ['Station', 'Pond', 'Canal', 'Sprinkler', 'PavedRoad', 'Granary', 'Farm', 'Pasture', 'Apiary', 'Clover', 'Wildflowers', 'Cherry', 'Harbour'] },
  { name: 'City', population: 40, reward: 600, unlocks: ['Church', 'Library', 'Market', 'Bank', 'Inn', 'CartRoad', 'Stable', 'Walnut', 'Heather', 'Carpenter', 'Weaver', 'ShepherdHut', 'Lighthouse', 'Plaza', 'Barracks', 'Watchtower', 'Wall'] },
  { name: 'Kingdom of Love', population: 80, love: 80, steady: true, win: true, reward: 1000, unlocks: ['GreatOak', 'Guildhall'] },
  { name: 'Isles of Love', population: 140, love: 85, steady: true, islands: 3, win: true, reward: 3000, unlocks: [] },
  { name: 'Crown of Hearts', population: 280, love: 85, steady: true, islands: 3, rivals: 2, wedding: true, win: true, reward: 0, unlocks: [] },
];
// How the people feel decides how well they work.
export const MOODS = [
  { name: 'Adoring', love: 75, income: 1.25 },
  { name: 'Content', love: 40, income: 1 },
  { name: 'Restless', love: 20, income: 0.75 },
  { name: 'Heartbroken', love: 0, income: 0.5 },
];

// PRICES. Every upgrade step costs eight to twelve days of what it adds in a normal place for its level: a sawmill with a few trees of about
// its own level, a market with five kinds of goods, a church among 35 buildings. What is not money is counted with these rates.
export const WORTH = { love: 20, person: 4 }; // $ a day for 1% love a day, and for one more person
// Every copy makes the next one dearer by this factor; `dearer` in TYPES says otherwise.
const DEARER = 1.14, PLANT = 1.05;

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
const glassMoney = [60, 120, 200, 300], forgeMoney = [50, 100, 165, 240], digLove = [0.5, 1, 1.5, 2], findLove = [0.4, 0.6, 0.8, 1], findChance = [0.06, 0.09, 0.12, 0.16];
const bathLove = [0.6, 1.2, 1.8, 2.5], teaMoney = [40, 80, 130, 190], teaLove = [1, 1.5, 2, 3];
const treetopMoney = 10, treetopLove = [6, 10, 14, 18], tuneMoney = [15, 30, 50, 75], MOST_TUNES = 3; // ancient trees one instrument maker works with
const iceHolds = [40, 90, 180, 350], sledgeLove = [0.5, 1, 1.5, 2];
const lookAhead = [4, 8, 14, 30], growReach = [2, 2, 3, 3], growDays = [3, 2, 2, 1], beamReach = [4, 5, 6, 7], beamMore = [0.5, 0.5, 0.75, 1];
const wideReach = [1, 1, 1, 1, 2, 2, 2, 2], pondReach = [1, 1, 1, 2, 2, 2, 2, 3];
const plazaLove = [2, 3, 4, 6], oakLove = [1.5, 1.75, 2, 2.5], guildMoney = [0.1, 0.15, 0.2, 0.3];
const towerDefence = [4, 7, 11, 16];
const cherryLove = [0.1, 0.3, 0.6, 0.9, 1.3, 1.7, 2.1, 2.6], walnutLove = [0.05, 0.15, 0.3, 0.45, 0.65, 0.85, 1.05, 1.3];
const flowerLove = { Clover: 0.1, Wildflowers: 0.2, Heather: 0.15 };
const furnitureMoney = [7, 10, 13.5, 17], clothMoney = [5, 8, 11.5, 15], cheeseMoney = [3.5, 5.5, 8, 10.5], stableLove = [0.5, 1, 1.5, 2];
const flockSheep = [2, 3, 3, 4], flockPigs = [1, 1, 2, 2], MORE_SHEEP = 4; // what stands around the farm; one sheep more for every pasture, up to MORE_SHEEP
const MOST_MILLS = 4; // sawmills one carpenter can keep up with
// Goods on wheels. A tile of the way costs 2 on a paved road and 1 on a cart road, and a cart gets as far as HAUL lets it. EACH: deliveries for one building.
const SPRAY = 2, HOSE = 5; // how far a sprinkler waters, and how far away its water can be
const HAUL = 8, LONG_HAUL = 12, EACH = 3, stableMore = [2, 3, 4, 5], ROAD_COST = [15, 45, 120];
export const SOLDIER_COST = 40, SOLDIER_UPKEEP = 2;

// What the wood of a tree is worth beside that of a plain one.
const QUALITY = { Tree: 1, Conifer: 1.25, Cherry: 1.5, Walnut: 2 };
export const woodQuality = type => QUALITY[type] ?? 0;
export const isTree = f => f.type in QUALITY;
export const isPlant = f => Boolean(TYPES[f.type].maxLife);
const alive = f => f.life > 0;
/** The wood a sawmill finds here, in levels of a tree. A nursery always has young trees to spare, so cutting never wears it down. */
const woodOf = f => isTree(f) ? (alive(f) ? f.level * QUALITY[f.type] : 0) : f.type === 'Nursery' ? 2 * f.level : 0;
/** When a flower blooms. The rest of the year it rests; it never dies. */
const BLOOMS = { Clover: ['summer'], Wildflowers: ['spring', 'summer', 'autumn'], Heather: ['autumn'], Cherry: ['spring'] };
const inBloom = (g, f) => Boolean(BLOOMS[f.type]?.includes(g.seasonOf(f).id));
/** How many plants bees take this one for. */
const NECTAR = { Clover: 5, Wildflowers: 2, Heather: 6, Cherry: 2 };
const nectarOf = (g, p) => !isPlant(p) || !alive(p) ? 0 : inBloom(g, p) ? NECTAR[p.type] : TYPES[p.type].perennial ? 0 : 1;
/** What the animals of a farm find to eat here, in levels of wheat. */
const PASTURE_FOOD = 3;
const foodOf = (g, p) => p.type === 'Wheat' ? (alive(p) ? p.level : 0) : p.type === 'Pasture' || p.type === 'Clover' && inBloom(g, p) ? PASTURE_FOOD : 0;
/** Whether the sea is near enough for a sprinkler. */
const bySea = ({ x, y }) => { for (let j = y - HOSE; j <= y + HOSE; j++) for (let i = x - HOSE; i <= x + HOSE; i++) if (!landAt(i, j)) return true; return false; };
const apart = (a, b) => { const p = middleOf(a), q = middleOf(b); return Math.hypot(p.x - q.x, p.y - q.y); };
const byPlace = (a, b) => tileKey(a.x, a.y) - tileKey(b.x, b.y);
/** Buildings stand on roads; roads themselves do not count. */
const isBuilding = f => TYPES[f.type].road && f.type !== 'Road';
const isWorkplace = f => Boolean(TYPES[f.type].jobs || TYPES[f.type].harvests);
const every = f => at(growDays, f) === 1 ? 'Every day it' : tx`Every ${at(growDays, f)} days it`;
/** The island of the open sea a tile belongs to, or null on the land of the map. */
const seaAt = (x, y) => { const l = landAt(x, y); return l?.shape ? l : null; };
const tiles = n => n === 1 ? 'around it' : tx`up to ${n} tiles away`;
/** Whether a building went this way at level 4. One that never chose goes the first way. */
const took = (f, id) => f.level > 3 && (f.path ?? TYPES[f.type].paths[0].id) === id;
const percent = n => `${Math.round(n * 100)}%`;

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
const isNoisy = (o, f) => near(o, f) && (o.type === 'Sawmill' && o.level < 8 || o.type === 'Mill' || o.type === 'Quarry' && o.level < 3 || o.type === 'Crater');
// How far a tree can be raised here: anywhere to level 3, then it takes foresters.
const treeGate = (g, f) => g.landmark('GreatOak', f)?.level > 2 ? 8 : Math.max(3, ...g.around(f, 3).map(o => !within(o, f, TYPES[o.type].reach?.(o) ?? 0) ? 0 : o.type === 'Sawmill' ? o.level : o.type === 'Nursery' ? 2 * o.level : 0));
const treeHint = 'Needs a higher level sawmill or nursery around it.';
const sawEarns = f => at(sawMoney, f) * (took(f, 'saws') ? 1.25 : 1), millEarns = f => at(millMoney, f) * (took(f, 'stones') ? 1.25 : 1);
const farmEarns = f => at(farmMoney, f) * (took(f, 'stall') ? 4 / 3 : 1), honeyEarns = f => at(honeyMoney, f) * (took(f, 'clover') ? 1.5 : 1);
const fishEarns = f => at(fishMoney, f) * (took(f, 'nets') ? 1.4 : 1), wineEarns = f => at(wineMoney, f) * (took(f, 'cellar') ? 1.25 : 1), pearlEarns = f => at(pearlMoney, f) * (took(f, 'deep') ? 1.25 : 1);
const customerPays = f => at(customerMoney, f) * (took(f, 'evening') ? 1.5 : 1);
const truffleEarns = (f, walnut) => (8 + walnut.level) * (took(f, 'stall') ? 4 / 3 : 1);
const furnitureEarns = f => at(furnitureMoney, f) * (took(f, 'fine') ? 1.25 : 1), clothEarns = f => at(clothMoney, f) * (took(f, 'coats') ? 1.25 : 1), cheeseEarns = f => at(cheeseMoney, f) * (took(f, 'smoked') ? 1.25 : 1);
/** The kinds of goods a market counts: up to VARIETY of them squared, and STEP for every one above that, so that a long list does not make a market a gold mine. */
export const VARIETY = 7, STEP = 8;
export const variety = (kinds, stalls = false) => (Math.min(kinds, VARIETY) + stalls) ** 2 + STEP * Math.max(0, kinds - VARIETY);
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
/** The people these had room for by their level before edition 3; in edition 3 as many as at level 1, unless `room` said otherwise. Now nobody lives there: only for reading old saves. */
export const OLD_ROOM = { Church: [5, 8, 11, 14, 17, 20, 23, 26], Granary: [2, 3, 4, 4, 5, 5, 6, 6], Sawmill: [2, 4, 5, 6, 7, 8, 9, 10], Mill: [2, 3, 4, 5, 6, 7, 8, 9] };
/** The old room of such a figure, else undefined. */
export const oldRoom = f => OLD_ROOM[f.type]?.[f.level - 1];
/** Whether a figure of an old save may have this `room`. */
export const goodRoom = ({ type, room }) => room === undefined || Object.hasOwn(OLD_ROOM, type) && Number.isInteger(room) && room > OLD_ROOM[type][0] && room <= OLD_ROOM[type].at(-1);
export const BUILDABLE = Object.keys(TYPES).filter(t => !TYPES[t].fixed && !TYPES[t].keepsake).sort((a, b) => TYPES[a].cost[0] - TYPES[b].cost[0]);
/** How many people live there. lodgers: those who moved in when homes and workplaces were told apart, on top of what its level has room for. */
export const roomIn = f => (TYPES[f.type].cap?.[f.level - 1] ?? 0) + (f.lodgers ?? 0);
/** Whether people go in and out of a figure. */
export const hasDoor = f => Boolean(roomIn(f) || TYPES[f.type].jobs && f.type !== 'Market' || f.type === 'Barracks');
/** The islands where a type can stand that needs a special one. */
export const placesFor = type => ISLANDS.filter(l => l.kind === TYPES[type].land).map(l => l.name);
/** Whether a type only stands on a kind of island that the open sea has and no map. */
export const isSea = type => SEA_KINDS.has(TYPES[type].land);
/** Whether nothing of this type can live on a land because winter never ends there: plants, what sows them, and what is only good for them. */
export const freezes = (type, land) => ALWAYS[land.kind] === 'winter' && Boolean(TYPES[type].maxLife || TYPES[type].sows || type === 'Pasture' || type === 'GreatOak');
/** Whether something can change its place at all. What takes several tiles, or stands on something, stays where it is. */
export const canMove = type => !TYPES[type].fixed && !TYPES[type].size && !TYPES[type].on;
/** Whether a figure stands at the sea with one of its tiles. */
export const atShore = f => tilesOf(f).some(([x, y]) => shoreSides(x, y).length > 0);
/**
 * Whether what a save says about the tiles and the building of a figure can be true: all of it on the land where it begins, `turned` only where that matters, and how far it is and what was paid for it, see goodSite().
 * Whether something else stands there too is up to whoever knows the other figures.
 */
export const goodBuild = f => {
  const t = TYPES[f.type], land = landAt(f.x, f.y);
  return (f.turned === undefined || f.turned === true && canTurn(f.type)) && (!t.size || tilesOf(f).every(([x, y]) => landAt(x, y) === land)) && goodSite(f, t);
};
/** Whether this kind of land is right for a type: some need a special island, mega structures one of the open sea. */
export const suits = (type, land) => { const t = TYPES[type]; return (!t.land || t.land === land.kind) && (!t.mega || Boolean(land.shape)) && !freezes(type, land); };
/** What ground is like that was created: ordinary, with the seasons and the weather of home. Whichever land it counts to, nothing of what is special there is in it. */
const COMMON = { home: true };
/** What decides season, weather and soil of a tile: the land it is on, or COMMON. */
export const soilAt = (x, y) => isMade(x, y) ? COMMON : landAt(x, y);
/** Whether the ground under a figure is right for it; the land it counts to has to be, too. */
export const soilSuits = f => { const t = TYPES[f.type], tiles = tilesOf(f); return !tiles.some(([x, y]) => freezes(f.type, soilAt(x, y))) && !(t.land && tiles.some(([x, y]) => isMade(x, y))); };
/** For a figure that stands already: whether its land and the ground under it are right. */
export const goodGround = (f, land) => { const t = TYPES[f.type]; return (!t.land || t.land === land.kind) && (!t.mega || Boolean(land.shape)) && soilSuits(f); };
const FROZEN = land => tx`It is always winter on ${land.name}. Nothing grows here.`;
const hasMade = land => TILES.get(land).length > land.tiles.length;
export const labelOf = type => TYPES[type].label ?? type;
/** What really stands on the tile once this is built: a better road is laid as a Road of a higher level, over the old one too. */
export const laid = (type, level = 1) => TYPES[type].lays ? { type: 'Road', level: TYPES[type].lays } : { type, level };
/** What a figure is built as: a road of level 2 is a paved road. */
export const kindOf = f => f.type !== 'Road' || f.level < 2 ? f.type : f.level > 2 ? 'CartRoad' : 'PavedRoad';

// Who uses what: a building with a reach, and what everything it can use is worth to it now (0: nothing). The same for what stands near and for what comes by road.
// shared: users of a kind share a source. The order matters: a sawmill needs to know its wood before a carpenter can tell what it is worth.
const USES = {
  Sawmill: { shared: true, worth: (g, f, o) => woodOf(o) },
  Mill: { shared: true, worth: (g, f, o) => o.type === 'Wheat' && alive(o) ? o.level : 0 },
  Farm: { worth: (g, f, o) => o.type === 'Walnut' ? (alive(o) ? truffleEarns(f, o) / farmEarns(f) : 0) : foodOf(g, o) },
  Carpenter: { shared: true, worth: (g, f, o) => o.type === 'Sawmill' ? g.woodsOf(o).size : 0 },
  Weaver: { shared: true, worth: (g, f, o) => o.type === 'Farm' ? g.sheepOf(o) : 0 },
  ShepherdHut: { shared: true, worth: (g, f, o) => o.type === 'Farm' ? g.sheepOf(o) : 0 },
  Glassworks: { shared: true, worth: (g, f, o) => o.type === 'Sawmill' && g.woodsOf(o).size ? 1 : 0 },
};
const USERS = Object.keys(USES);
// Everything that takes part in it.
const TRADED = new Set([...USERS, ...Object.keys(QUALITY), 'Nursery', 'Wheat', 'Pasture', 'Clover']);
/** What a level unlocks beyond better numbers, or ''. path: the way that was chosen at level 4. choosing: whether there is a choice at all; without one the first way is what comes. */
export const perkOf = (type, level, path, choosing = true) => {
  const { paths, perks } = TYPES[type], way = level === 4 && (paths?.find(p => p.id === path) ?? (choosing ? null : paths?.[0]));
  return way ? `${tr(way.name)}. ${tr(way.text)}` : level === 4 && paths ? tx`You choose: ${paths[0].name.toLowerCase()} or ${paths[1].name.toLowerCase()}.` : perks?.[level] ?? '';
};

export const GOODS = Object.keys(TYPES).filter(t => !isSea(t)).map(t => TYPES[t].good).filter(Boolean);
/** What only one of the rivals has. Markets, ships and goals do not count it as a kind of goods. */
export const FOREIGN = { Spices: 'rosmere', Iron: 'ironholt' };
export const ALL_GOODS = [...GOODS, ...Object.keys(FOREIGN)];
/** What is only made in the open sea. It counts as a kind of goods where it is made; nobody else knows it, so merchants and rivals do not trade in it. */
export const SEA_GOODS = [...new Set(Object.keys(TYPES).filter(isSea).map(t => TYPES[t].good))].filter(g => g && !FOREIGN[g]);
/** What homes like to have, from a rank on. each: how many people one unit a day is enough for. saves: the share of what people cost in love that goes away when everyone has some. */
export const COMFORTS = [
  { id: 'food', name: 'Food', rank: 3, goods: ['Flour', 'Fish', 'Cheese'], each: 5, saves: 0.03 },
  { id: 'comfort', name: 'Comfort', rank: 4, goods: ['Timber', 'Cloth', 'Furniture'], each: 9, saves: 0.03 },
  { id: 'luxury', name: 'Luxury', rank: 5, goods: ['Honey', 'Wine', 'Pearls', 'Truffles'], each: 5, saves: 0.03 },
];

/**
 * The Great Wedding: so many nights with everybody supplied and this much from abroad a day. They need not follow each other.
 * guests: how many come for each of the kingdom's people, feast: what it costs for each of them, income: the most it costs, in days of income;
 * all three times the number of the night.
 */
export const WEDDING = { goal: 10, Spices: 3, Iron: 3, guests: 0.05, feast: 20, income: 0.25 };

// What a ship can do. goods: kinds of goods it needs aboard. repeats: sails again until told to stop.
export const VOYAGES = {
  settle: { name: 'Settle', days: 2 },
  trade: { name: 'Trade along the coast', days: 3, goods: 1, repeats: true, text: 'Short and safe.' },
  far: { name: 'Trade across the ocean', days: 8, goods: 3, repeats: true, text: 'Pays better, but a storm may hit.' },
  cruise: { name: 'Honeymoon cruise', days: 4, text: 'Couples come home happier.' },
  // Only for those who retired from another kingdom, see old.js.
  friends: { name: 'Visit old friends', days: 3, goods: 1, repeats: true, text: 'Old friends pay a little more.' },
  // Its ship is also home after some hours of real time, see Game.passTime.
  journey: { name: 'Long journey', days: 10, text: 'Also back after 8 real hours. It may bring a keepsake.' },
};
export const SETTLE_COST = [400, 2000, 6000]; // on the classic map, see lands.js

// What people without a job do: every five of them do one chore a day.
export const CHORES = {
  water: { name: 'Water plants', text: 'A dry plant does not age tonight and wins back one life.' },
  tend: { name: 'Tend weak plants', text: 'A plant with 3 lives or less wins back 2.' },
  harvest: { name: 'Bring in the harvest', text: 'A mill, farm, apiary or vineyard earns a quarter more today.' },
  haul: { name: 'Carry goods', text: 'A sawmill, fishery, quarry, pearlery or workshop earns a quarter more today.' },
  repair: { name: 'Fix up homes', text: 'A house adds 0.2% love per level today, all of them at most 3%.' },
};

// Goals to reach in any order. have: how far the kingdom is.
export const DEEDS = [
  { id: 'harbour', name: 'Set sail', text: 'Build a harbour', goal: 1, money: 100, love: 5, have: g => g.count('Harbour') },
  { id: 'grown', name: 'Green fingers', text: 'Have 8 plants grown by nurseries and farms', goal: 8, money: 150, love: 5, have: g => g.figures.filter(f => f.grown).length },
  { id: 'fish', name: 'Gone fishing', text: 'Run 3 fisheries', goal: 3, money: 150, love: 3, have: g => g.count('Fishery') },
  { id: 'master', name: 'Masterpiece', text: 'Raise a building to its highest level', goal: 1, money: 200, love: 5, have: g => g.figures.filter(f => f.type !== 'Landing' && TYPES[f.type].road && !TYPES[f.type].noLevels && f.level === TYPES[f.type].cost.length).length },
  { id: 'island', name: 'New shores', text: 'Settle an island', goal: 1, money: 300, love: 8, have: g => g.settled.length },
  { id: 'goods', name: 'Well stocked', text: 'Have 4 kinds of goods', goal: 4, money: 400, love: 5, have: g => g.goods.length },
  { id: 'jobs', name: 'Busy hands', text: 'Give 20 people a job', goal: 20, money: 500, love: 5, have: g => Math.min(g.jobs, g.population) },
  { id: 'voyages', name: 'Old salts', text: 'Bring 8 voyages home', goal: 8, money: 700, love: 5, have: g => g.voyagesDone },
  { id: 'isle-life', name: 'Island life', text: 'Have 12 people live on one island', goal: 12, money: 900, love: 8, have: g => Math.max(...ISLANDS.map(l => g.peopleOn(l))) },
  // Given only in the night: the first morning with truffles has something to tell.
  { id: 'truffles', name: 'Truffle hunters', text: 'Let the pigs of a farm find truffles under a walnut tree', goal: 1, money: 300, love: 5, have: g => g.dawning && g.figures.some(f => f.type === 'Farm' && g.digs(f).length) ? 1 : 0 },
  { id: 'income', name: 'Full coffers', text: 'Earn $2,000 a day', goal: 2000, money: 0, love: 10, have: g => g.moneyProduction },
  { id: 'landmark', name: 'Talk of the town', text: 'Build a landmark', goal: 1, money: 500, love: 5, have: g => g.figures.filter(f => TYPES[f.type].unique).length },
  { id: 'islands', name: 'Island hopper', text: 'Settle every island', goal: 3, money: 1500, love: 10, have: g => g.settled.filter(l => !l.shape).length },
  { id: 'all-goods', name: 'A bit of everything', text: tx`Have ${VARIETY} kinds of goods`, goal: VARIETY, money: 3000, love: 10, have: g => g.goods.length },
  { id: 'adored', name: 'Truly adored', text: 'Reach 100% love', goal: 100, money: 1000, love: 0, have: g => Math.floor(g.love) },
];

let baseDays = SEASONS.map(s => s.days); // what the map says; see Kingdom.climate
// What another map changes: goals, seasons and prices. The arrays and what is in them stay the same objects.
const PLAIN = RANKS.map(r => ({ ...r }));
onStart(({ lands, ranks, seasons, settle }) => {
  const early = ranks.flatMap(r => r.early ?? []); // comes with this rank instead of a later one
  RANKS.forEach((r, i) => { const { early: more = [], ...goals } = ranks[i], { unlocks } = PLAIN[i]; Object.assign(r, PLAIN[i], goals, { unlocks: early.length ? [...unlocks.filter(t => !early.includes(t)), ...more] : unlocks }); });
  for (const s of SEASONS) s.days = seasons[s.id];
  baseDays = SEASONS.map(s => s.days);
  SETTLE_COST.splice(0, SETTLE_COST.length, ...settle);
  DEEDS.find(d => d.id === 'islands').goal = lands.filter(l => l.kind).length; // those of the map; what comes later in the open sea is no part of it
});

// Whose work changes, wherever they stand, when one of these is built or raised. What is up to NEAR tiles away is always looked at.
const NEAR = 3;
export const WATER = ['Well', 'Pond', 'Canal', 'Sprinkler'];
const STIRS = {
  Sawmill: ['Sawmill'], Nursery: ['Nursery', 'Sawmill'], Mill: ['Mill'], Market: ['Market'], Library: ['Library'], Inn: ['Inn'], Well: ['Mill'], Pond: ['Mill'], Canal: ['Mill'], Sprinkler: ['Mill'],
  Lighthouse: ['Fishery', 'Pearlery'], GreatOak: [...Object.keys(QUALITY), 'House'], Carpenter: ['Carpenter'], Weaver: ['Weaver'], ShepherdHut: ['ShepherdHut'], Museum: ['Museum'], SledgeRun: ['SledgeRun'], Bathhouse: ['Bathhouse'], InstrumentMaker: ['InstrumentMaker'], Guildhall: Object.keys(TYPES).filter(t => TYPES[t].jobs || TYPES[t].harvests),
};
const ALONG_ROADS = ['Granary', 'Market', 'Church', 'Library', 'Carpenter', 'SledgeRun'], FOR_PEOPLE = ['Market', 'Library', 'Cathedral', 'SledgeRun'];

const lack = (have, cost) => cost > 0 && have < cost ? tx`You need $${Math.ceil(cost - have)} more.` : '';
const LACK = lack(0, 7).split('7')[0]; // how that begins in the language of the player
/** Whether money is all that is missing. */
export const noMoney = reason => Boolean(reason) && reason.startsWith(LACK);
/** What one kingdom in a save can hold at most: more than there are tiles on all land. */
export const MOST_FIGURES = 5000;
const NAMES = { Wheat: 'wheat field', Cherry: 'cherry tree', Walnut: 'walnut tree', Clover: 'patch of clover', Wildflowers: 'patch of wildflowers', Heather: 'patch of heather' };
const PLURALS = { Glassworks: 'glassworks', Church: 'churches', LoveArch: 'love arches', Barracks: 'barracks', Clover: 'patches of clover', Wildflowers: 'patches of wildflowers', Heather: 'patches of heather' };
/** 'a house', '3 houses', '4 buildings' for a mix, '4 trees' for a mix of trees. */
export const countOf = figures => {
  const n = figures.length, type = kindOf(figures[0]), one = NAMES[type] ?? labelOf(type).toLowerCase();
  if (n === 1) return `${/^[aeiou]/.test(one) ? 'an' : 'a'} ${one}`;
  return `${n} ${figures.every(f => kindOf(f) === type) ? PLURALS[type] ?? (one + 's').replace(/ys$/, 'ies') : figures.every(isTree) ? 'trees' : 'buildings'}`;
};

/** Days until money is back that brings this much a day, or null. */
const paidBack = (cost, money) => { const days = cost / money; return days > 0 && days < 100 ? Math.max(1, Math.round(days)) : null; };
const nice = n => n < 100 ? Math.round(n) : Math.round(n / 5) * 5;
const short = n => String(n < 0.1 ? Math.round(n * 100) / 100 : Math.round(n * 10) / 10);
const amounts = (money, love) => [Math.round(money) && signedCash(money), Math.abs(love) >= 0.005 && tx`${signedLove(love)} love`].filter(Boolean).join(', ');

/** At most GLANCE of many places, evenly spread over the lands; few places stay as they are. Trying one takes about a millisecond, and a dozen islands have hundreds. */
const GLANCE = 40;
export const glance = places => places.length <= 2 * GLANCE ? places : Array.from({ length: GLANCE }, (_, i) => places[Math.floor((i + 0.5) * places.length / GLANCE)]);

/** A town and everything in it. The player's Game and every rival are kingdoms. */
export class Kingdom {
  #index = null; // figures by tile, see figureAt
  #memo = null; // answers that hold while nothing changes, see once
  #climate = null; #seasons = new Map(); // see climate, seasonsOf
  passing = null; // the weather of the day that ends tonight, while the night goes by

  /** lands: names of the lands it may build on. */
  constructor(lands, seed) {
    this.lands = lands; this.seed = seed; this.day = 1; this.money = 0; this.love = 50; this.figures = [];
    this.soldiers = 0; this.away = 0; // away: soldiers in an army on its way
    this.moneyProduction = 0; this.loveProduction = 0;
    this.finds = []; // ids of what was dug out, see finds.js
  }
  // What the player's game changes: which figures are open, difficulty, and things that last some days.
  unlocked() { return true; }
  get rates() { return { income: 1, drain: 1 }; }
  /** Whether buildings can become one of two things at level 4. Otherwise they go the first way. */
  get choosing() { return true; }
  /** Festivals and the like: { income: factor, love: per day, upgrades: share of the price taken off }. */
  get extras() { return { income: 1, love: 0, upgrades: 0 }; }
  /** Kinds of goods that come from elsewhere. */
  get bought() { return []; }
  /** The rank that decides which comforts homes want. The town of a rival is a City at least. */
  get tier() { return Math.max(3, RANKS.findLastIndex(r => this.population >= r.population)); }
  /** Units a day that deals bring and take: { in: { good: n }, out: { good: n } }. */
  get flows() { return { in: {}, out: {} }; }
  /** Share of what people cost in love that comforts take away. Only the player's people give thanks for them. */
  get relief() { return 0; }
  /** What is being built in stages, and what it takes tonight, see sitesOf() in mega.js. Only the player builds that way. */
  get sites() { return []; }
  /** Units of food that lie in the ice cellars. Only the player has some. */
  get larder() { return 0; }
  /** Whether every workplace has people of its own, see crews. Rivals share the hands they have evenly over all of them. */
  get hasCrews() { return false; }
  /** Which goods of a group count for its bar now, or null when there is no bar and any of them will do. Only the player has bars, see needs.js. */
  counted() { return null; }
  /** How well people work, 0 to 1: the player's are slower when they went to bed hungry. Whoever makes food is not. */
  get pace() { return 1; }
  /** What besides money stands in the way of the next level of a figure. */
  heldBack() { return ''; }
  /** People whose homes want comforts. */
  get mouths() { return this.population; }
  /** Called after every change. The player's game also checks ranks, goals and wishes here. */
  settle() { this.recount(); }

  /** Seed of the years and the weather in them, or null: then every year is the one of the map and there is no weather. Kept in the save. */
  climateSeed = null;
  /** The years of this kingdom. */
  get climate() {
    const c = this.#climate;
    if (c && c.seed === this.climateSeed && c.base === baseDays) return c;
    const next = new Climate(this.climateSeed, baseDays);
    return this.#climate = next;
  }
  /** Every year is as long as the map says; seasons within it may be longer or shorter, see Climate. */
  get yearDays() { return this.climate.total; }
  /** The first year is 1, and so is the first day of each. */
  get year() { return Math.floor((this.day - 1) / this.yearDays) + 1; }
  get yearDay() { return (this.day - 1) % this.yearDays + 1; }
  /** The seasons of a year, as SEASONS but with the days they have then. */
  seasonsOf(year = this.year) {
    const lens = this.climate.lengths(year);
    let list = this.#seasons.get(year);
    if (!list || list.base !== lens) { list = SEASONS.map((s, i) => ({ ...s, days: lens[i] })); list.base = lens; this.#seasons.set(year, list); }
    return list;
  }
  /** The season of the calendar, as it is at home. What stands somewhere asks seasonOf(), a place seasonAt(). */
  get season() { const { year, index } = this.climate.at(this.day); return this.seasonsOf(year)[index]; }
  get seasonDay() { return this.climate.at(this.day).day; }

  // ---- weather. Only the player's kingdom has any, see Game.
  /** Whether weather happens here. */
  get hasWeather() { return false; }
  /** How hard the weather is on the player: 0 for the gentle ones only, 1 usual. */
  get weatherFeel() { return 1; }
  /** The best weather station: its level, 0 without one. */
  get station() { return this.once('station', () => this.figures.reduce((best, f) => f.type === 'Station' && f.level > best.level ? f : best, { level: 0 })); }
  /** What the weather does to this kingdom is kept down by this: 1 usual, less with a station that warns, and still less with its drill. */
  get shield() { const s = this.station; return !s.level ? 1 : took(s, 'drill') ? 0.2 : s.level > 2 ? 0.5 : 0.85; }
  /** Whether the station has the drill, see the paths of Station. */
  get drilled() { const s = this.station; return s.level > 0 && took(s, 'drill'); }
  /** How many days ahead the weather is known: two, and more with a station. */
  get lookahead() { const s = this.station; return s.level ? took(s, 'almanac') ? this.yearDays : at(lookAhead, s) : 2; }
  /** The weather of a day, today when none is given. */
  weatherOn(day = this.day) {
    if (!this.hasWeather) return FAIR;
    return this.climate.on(day, { rank: this.tier, gentle: this.weatherFeel === 0, feel: this.weatherFeel });
  }
  /** The weather that counts now. During the night that ends a day it is the weather of the day that is over. */
  get weather() { return this.passing ?? this.weatherOn(); }
  /** Whether plants count as watered by the rain. */
  get rains() { return Boolean(EFFECTS[this.weather.id]?.waters); }
  /** The earnings of this kind of building are multiplied by this. */
  weatherFactor(type, f) {
    const w = this.weather;
    if (!w.k) return 1;
    const own = f ? this.weatherHere(f) : w;
    return own.k ? earnsWith(own, type, this.shield) : 1;
  }
  /** The weather as it is where a figure stands: the same as at home, or stronger or milder on an island with a climate of its own. */
  weatherHere(f) {
    const w = this.weather, land = w.k && soilAt(f.x, f.y), k = land && !land.home && land !== LANDS[0] ? this.climate.landFactor(land.name, land.kind, w.id) : 1;
    return k === 1 ? w : { ...w, k: w.k * k };
  }
  /** The islands with a climate of their own: [{ land, worse: [weather ids], better: [weather ids] }]. */
  get climates() { return this.hasWeather ? ISLANDS.filter(l => this.isSettled(l)).map(land => ({ land, ...this.climate.climateOf(land.name, land.kind) })).filter(c => c.worse.length || c.better.length) : []; }
  /** The weather in the days to come, from today on. */
  outlook(days) { return this.hasWeather ? this.climate.forecast(this.day, days, { rank: this.tier, gentle: this.weatherFeel === 0, feel: this.weatherFeel }) : []; }

  /** The id of the season an island has whatever the calendar says, or null. The only place that decides it: rules and picture both ask here. Around hot springs it is spring while it is winter everywhere else. */
  ownSeason(land) { return this.heldSeason(land) ?? ALWAYS[land?.kind] ?? (land?.kind === 'springs' && this.season.id === 'winter' ? 'spring' : null); }
  /** The id of the season that the Season Clock holds there, or null. */
  heldSeason() { return null; }
  /** The season of a land, one of SEASONS. */
  seasonAt(land) { const own = this.ownSeason(land); return own ? this.seasonsOf().find(s => s.id === own) : this.season; }
  /** The season where a figure stands, or anything with x and y. */
  seasonOf(f) { return this.seasonAt(soilAt(f.x, f.y)); }
  /** What a season does for the money of a figure. One that the Season Clock holds brings little more than a year with all four: there is no hurry to buy what is always there. */
  #inSeason(f) {
    const land = soilAt(f.x, f.y), more = (TYPES[f.type].season?.[this.seasonAt(land).id] ?? 1) - 1;
    return 1 + (more && this.heldSeason(land) ? more * LASTING : more);
  }

  // ---- looking things up. Others may change `figures` too, so the index checks that it still fits.
  #tiles() {
    const list = this.figures, i = this.#index;
    if (i && i.list === list && i.length === list.length && i.last === list[list.length - 1]) return i.map;
    const map = new Map();
    for (const f of list) { const t = TYPES[f.type]; if (t.size) for (const [x, y] of tilesOf(f)) map.set(tileKey(x, y), f); else if (!t.onTop) map.set(tileKey(f.x, f.y), f); }
    this.#index = { list, length: list.length, last: list[list.length - 1], map };
    return map;
  }
  /** Within batch() the answer to a question is worked out once. Nothing may change meanwhile. Asked outside of one, a question is a batch of its own: what it asks in turn can be dear, such as the way of all goods. */
  once(key, work) {
    if (!this.#memo) return this.#fresh(work);
    if (!this.#memo.has(key)) this.#memo.set(key, work());
    return this.#memo.get(key);
  }
  batch(work) { return this.#memo ? work() : this.#fresh(work); }
  /** A long search in steps, each of which knows what the earlier ones found out, so that the picture can move in between. Start it again when anything changes. */
  *inSteps(search) {
    for (const known = new Map(); ;) {
      const before = this.#memo; let step;
      this.#memo = known;
      try { step = search.next(); } finally { this.#memo = before; }
      if (step.done) return step.value;
      yield;
    }
  }
  #fresh(work, known = []) {
    const before = this.#memo;
    this.#memo = new Map(known);
    try { return work(); } finally { this.#memo = before; }
  }
  /** What stands on a tile: a large building on each of its tiles. */
  figureAt(x, y) { return this.#tiles().get(tileKey(x, y)); }
  /** The sprinkler on a tile, on top of whatever figureAt() finds there. */
  sprinklerAt(x, y) { return this.figures.find(f => f.type === 'Sprinkler' && f.x === x && f.y === y); }
  /** What a new figure of a type would meet on a tile. */
  #under(type, x, y) { return TYPES[type]?.onTop ? this.sprinklerAt(x, y) : this.figureAt(x, y); }
  /** Everything it would meet there, on all of its tiles. */
  #allUnder(f) {
    if (!TYPES[f.type]?.size) { const there = this.#under(f.type, f.x, f.y); return there ? [there] : []; }
    return [...new Set(tilesOf(f).map(([x, y]) => this.figureAt(x, y)).filter(Boolean))];
  }
  /** Every other figure up to r tiles away. */
  around(f, r) {
    const map = this.#tiles(), out = [], [w, h] = spanOf(f);
    for (let y = f.y - r; y < f.y + h + r; y++) for (let x = f.x - r; x < f.x + w + r; x++) { const o = map.get(tileKey(x, y)); if (o && o !== f && !(TYPES[o.type].size && out.includes(o))) out.push(o); }
    return out;
  }
  /** Every figure on the same land as f, f too. */
  onLand(f) {
    const land = landAt(f.x, f.y);
    return this.once(land, () => this.figures.filter(o => landAt(o.x, o.y) === land));
  }
  /** Trodden ground: a tile with something on it or beside it. The player can build anywhere; rivals only build here, and plants only spread here. */
  isAvailable(x, y) { return Boolean(landAt(x, y)) && (Boolean(this.figureAt(x, y)) || this.around({ x, y }, 1).length > 0); }
  /** Why nobody can use a tile of a land that is theirs; '' for nearly all, see storm.js. */
  shut() { return ''; }
  /** Why nothing of this type can be built on a land, whichever tile it is; '' when some tile may do. */
  unfit(type, land) {
    const t = TYPES[type];
    if (freezes(type, land) && !hasMade(land)) return FROZEN(land);
    if (!freezes(type, land) && !suits(type, land)) return t.land ? tx`This only works on ${placesFor(type).join(', ')}.` : 'This only stands on an island of the open sea.';
    if (t.mega && land.kind === 'storm' && t.land !== 'storm') return tx`Only one wonder belongs on ${land.name}, and it is not this one.`; // there is no second island for the one that does
    if (t.mega && this.figures.some(f => TYPES[f.type].mega && landAt(f.x, f.y) === land)) return tx`${land.name} already has a mega structure.`;
    if (t.unique && this.figures.some(f => f.type === type && landAt(f.x, f.y) === land)) return tx`${land.name} already has one.`;
    if (t.single && this.figures.some(f => f.type === type)) return 'Your kingdom already has one.';
    return '';
  }
  /** Why a figure cannot go here; '' when it can. What a nursery or farm grew makes way. turned: a large building the other way round; x, y is its first tile either way. */
  obstacle(type, x, y, turned) {
    const t = TYPES[type], tiles = tilesOf({ type, x, y, turned }), l = landUnder(tiles), there = this.#under(type, x, y);
    if (!l) return 'There is only water here.';
    if (this.#closed(l)) return this.#closed(l);
    if (this.shut(x, y)) return this.shut(x, y);
    const unfit = t ? this.unfit(type, l) : '';
    if (unfit) return unfit; // first of all: no other tile of this land would do
    if (t?.size) for (const at of tiles) { const taken = this.#taken(at, l); if (taken) return taken; } // before the soil: water has none
    if (t && !soilSuits({ type, x, y, turned })) return t.land ? 'This only works on the ground the island always had.' : FROZEN(l);
    if (t?.lays && there?.type === 'Road') { if (there.level >= t.lays) return 'This road is as good already.'; } // a better road goes over a worse one
    else if (there && !there.grown && there.type !== t?.on) return 'Something already stands here.';
    if (t?.onTop && TYPES[this.figureAt(x, y)?.type]?.size) return 'Something already stands here.';
    if (t?.onTop && !this.#nearWater(x, y)) return tx`No water within ${HOSE} tiles. Start nearer to the sea, a well, a pond or another sprinkler.`;
    if (t?.on && there?.type !== t.on) return 'This only stands on an ancient tree.';
    if (t?.shore && !atShore({ type, x, y, turned })) return 'This needs a tile at the edge of the land.';
    return '';
  }
  /** Why nobody can build anywhere on a land; '' when they can. */
  #closed(l) {
    if (l.old) return 'This is the old kingdom. Nobody builds here.';
    if (!this.lands.includes(l.name)) return tx`${l.name} belongs to someone else.`;
    return l.landing && !this.isSettled(l) ? tx`Nobody lives on ${l.name} yet.` : '';
  }
  /** Why a large building on land l cannot have this tile; '' when it can. */
  #taken([x, y], l) {
    const o = this.figureAt(x, y);
    if (landAt(x, y) !== l) return 'Part of it would stand in the water.';
    return this.shut(x, y) || (o && !o.grown || this.sprinklerAt(x, y) ? 'Something stands on one of its tiles.' : '');
  }
  /** The tiles that keep a large building from standing here, [[x, y]]: none when it can, all of them when it cannot stand on this land at all. */
  inTheWay({ type, x, y, turned }) {
    if (this.canPlace(x, y, type, turned)) return [];
    const tiles = tilesOf({ type, x, y, turned }), l = landUnder(tiles);
    return !l || this.#closed(l) || this.unfit(type, l) ? tiles : tiles.filter(at => this.#taken(at, l));
  }
  canPlace(x, y, type, turned) { return !this.obstacle(type, x, y, turned); }
  get population() { return this.once('population', () => this.figures.reduce((s, f) => s + this.capacity(f), 0)); }
  get mood() { return MOODS.find(m => this.love >= m.love) ?? MOODS[MOODS.length - 1]; }
  /** How many there are. A better road counts as every road it is better than. */
  count(type) { const { lays } = TYPES[type]; return this.figures.reduce((n, f) => n + (lays ? f.type === 'Road' && f.level >= lays : f.type === type), 0); }
  /** Every figure of a type. */
  allOf(type) { return this.once(type, () => this.figures.filter(o => o.type === type)); }
  landOf(f) { return landAt(f.x, f.y); }
  /** The landmark of this type on the same land as f. */
  landmark(type, f) {
    const all = this.allOf(type);
    return all.length ? all.find(o => landAt(o.x, o.y) === landAt(f.x, f.y)) : undefined;
  }

  // ---- islands, work and goods
  isSettled(land) { return Boolean(land.landing) && this.figureAt(land.landing.x, land.landing.y)?.type === 'Landing'; }
  get settled() { return ISLANDS.filter(l => this.isSettled(l)); }
  peopleOn(land) { return this.figures.reduce((n, f) => landAt(f.x, f.y) === land ? n + this.capacity(f) : n, 0); }
  jobsOf(f) {
    const n = TYPES[f.type].jobs?.[f.level - 1] ?? 0;
    return n && this.landmark('Guildhall', f)?.level > 2 ? n - 1 : n;
  }
  get jobs() { return this.once('jobs', () => this.figures.reduce((n, f) => n + this.jobsOf(f), 0)); }
  /** Share of the jobs that have someone to do them, 0..1. Soldiers do not work. */
  get staffing() { return this.once('staffing', () => Math.max(0, Math.min(1, (this.population - this.soldiers) / Math.max(this.jobs, 1)))); }
  /** Who works where while there are too few people: Map of workplace -> how many come. null when every job is filled, or when hands are shared evenly. */
  get crews() { return this.once('crews', () => this.#shortOfHands ? this.#shareOut() : null); }
  get #shortOfHands() { return this.hasCrews && this.population - this.soldiers < this.jobs; }
  /**
   * First what the player marked, then what earns nothing itself: it keeps a town going with few hands. Then food for the homes and timber for their stoves, then the best paid work.
   * What a place would bring is asked as if everybody were at work, so that no crew depends on another one.
   */
  #shareOut() {
    const offers = this.#fresh(() => this.figures.filter(f => this.jobsOf(f) > 0).map(f => {
      const jobs = this.jobsOf(f), { money } = this.#work(f), { good } = TYPES[f.type];
      return { f, jobs, good, units: good ? this.unitsOf(f, money) : 0, pay: money * this.#busy(f, 1) / jobs, turn: f.first ? 0 : money > 0 ? 3 : 1 };
    }), [['crews', null]]);
    offers.sort((a, b) => b.pay - a.pay || byPlace(a.f, b.f));
    const { need, promised } = this.#fresh(() => ({ need: this.comforts.find(c => c.id === 'food')?.need ?? 0, promised: this.flows.out }), [['crews', null]]), food = COMFORTS[0].goods, kinds = this.counted(food);
    // Where every kind counts for itself, each is made until there is enough of it; otherwise any will do.
    const parts = kinds?.length ? kinds.map(g => ({ goods: [g], n: Math.ceil(need / kinds.length) + (promised[g] ?? 0) })) : [{ goods: food, n: need + food.reduce((n, g) => n + (promised[g] ?? 0), 0) }];
    let cold = this.winterHomes.length > 0;
    for (const o of [...offers.filter(o => o.turn === 0), ...offers.filter(o => o.turn === 3)]) {
      const hungry = parts.find(p => p.n > 0 && p.goods.includes(o.good)), feeds = Boolean(hungry), heats = o.good === 'Timber' && cold;
      if (o.turn && (feeds || heats)) o.turn = 2;
      if (feeds) hungry.n -= o.units;
      if (heats) cold = false;
    }
    const crews = new Map(); let hands = Math.max(0, this.population - this.soldiers);
    for (const { f, jobs } of offers.sort((a, b) => a.turn - b.turn)) { const n = Math.min(jobs, hands); crews.set(f, n); hands -= n; }
    return crews;
  }
  /** Asks something as if every job had somebody to do it. */
  asIfStaffed(ask) { return this.#fresh(ask, [['crews', null]]); }
  /** How many people work in a figure today. */
  crewOf(f) { const jobs = this.jobsOf(f); return this.hasCrews ? this.crews?.get(f) ?? jobs : Math.round(jobs * this.staffing); }
  /** Share of the jobs in a figure that somebody does, 0..1. */
  filled(f) { const jobs = this.jobsOf(f); return !jobs ? 1 : this.hasCrews ? this.crewOf(f) / jobs : this.staffing; }
  /** Whether nobody works there: it stands still, makes no goods and is of no use to others. */
  deserted(f) { return this.crews?.get(f) === 0; }
  /** People with neither a job nor a uniform. */
  get idle() { return Math.max(0, this.population - this.jobs - this.soldiers); }
  /** Kinds of goods the kingdom makes or buys at the moment. */
  get goods() {
    return this.once('goods', () => {
      const have = new Set(this.bought);
      for (const f of this.figures) { const { good } = TYPES[f.type]; if (good && !have.has(good) && this.makes(f)) have.add(good); }
      return [...GOODS, ...SEA_GOODS].filter(g => have.has(g));
    });
  }

  /** Whether a figure makes its goods now. A farm has truffles only while a pig digs. */
  makes(f) { return this.deserted(f) ? false : f.type === 'Farm' ? this.digs(f).length > 0 : Boolean(TYPES[f.type].good) && this.#work(f).money > 0; }
  /** Units of its goods a figure makes a day: one for every level while it works, and one truffle for every pig that digs. money: what it earns, when that is known. */
  unitsOf(f, money) {
    if (this.deserted(f)) return 0;
    const all = f.type === 'Farm' ? this.digs(f).length : TYPES[f.type].good && (money === undefined ? this.makes(f) : money > 0) ? f.level : 0;
    const pace = this.paceOf(f), n = all && (this.crews || pace < 1) ? Math.max(1, Math.round(all * (this.crews ? this.filled(f) : 1) * pace)) : all; // as many as hands can make
    // Bad weather makes less of it, but never the last unit of a small building: the early game is spared.
    const less = n > 1 && !this.sheltered ? this.weatherFactor(f.type, f) : 1;
    return less < 1 ? Math.max(1, Math.round(n * less)) : n;
  }
  /** How well people work in this figure. Those who make food never slow down, or a hungry town could not help itself. */
  paceOf(f) { const t = TYPES[f.type]; return t.jobs && !COMFORTS[0].goods.includes(t.good) ? this.pace : 1; }
  /** Whether goods are kept from the weather, such as during the Great Wedding. */
  get sheltered() { return false; }
  /** What the kingdom makes itself a day: { good: units }. */
  get made() {
    return this.once('made', () => {
      const made = {};
      for (const f of this.figures) { const { good } = TYPES[f.type], n = good ? this.unitsOf(f) : 0; if (n) made[good] = (made[good] ?? 0) + n; }
      return made;
    });
  }
  /**
   * What homes want and have, for each group they know: [{ id, name, need, have, supplied, share, goods: { good: units }, stored?, counts }]. supplied: 0 to 1, of the people who get some, whatever it is.
   * share: how full the bar is, where every good that counts has a part of its own; without bars the same as supplied. counts: how many goods have one. stored: how many units come out of the ice cellar.
   * Deals come first. Then homes take their part of every good that counts, and what is still missing from what there is most of, unit by unit.
   */
  get comforts() { return this.once('comforts', () => this.comfortsFor(this.mouths)); }
  /** The same if this many people wanted them. */
  comfortsFor(mouths) {
    return this.batch(() => {
      const { made, flows, tier } = this;
      return COMFORTS.filter(c => tier >= c.rank).map(({ id, name, goods, each }) => {
        const left = goods.map(g => Math.max(0, (made[g] ?? 0) + (flows.in[g] ?? 0) - (flows.out[g] ?? 0))), need = Math.ceil(mouths / each), used = {}, kinds = this.counted(goods), part = kinds?.length ? Math.ceil(need / kinds.length) : 0;
        let have = 0, fair = 0;
        for (const good of kinds ?? []) {
          const i = goods.indexOf(good), n = Math.min(part, Math.floor(left[i]), need - have);
          fair = Math.min(need, fair + Math.min(part, Math.floor(left[i])));
          if (n > 0) { left[i] -= n; used[good] = n; have += n; }
        }
        for (; have < need; have++) {
          const i = left.indexOf(Math.max(...left));
          if (left[i] < 1) break;
          left[i]--; used[goods[i]] = (used[goods[i]] ?? 0) + 1;
        }
        const stored = id === 'food' ? Math.min(need - have, this.larder) : 0; have += stored;
        const shareOf = n => need ? Math.min(1, n * each / mouths) : 1, supplied = shareOf(have);
        return { id, name, need, have, supplied, share: !kinds ? supplied : kinds.length ? shareOf(fair + stored) : 1, counts: kinds?.length ?? 0, goods: used, ...(stored && { stored }) };
      });
    });
  }
  /** Units a day of everything: [{ good, made, got, promised, used, building, spare }]. building: what sites take, of what homes leave. Only what a kingdom makes itself can be spare: nothing is sold on. */
  get stock() {
    return this.once('stock', () => this.batch(() => {
      const { made: own, flows, comforts, sites } = this;
      return [...ALL_GOODS, ...SEA_GOODS.filter(good => own[good])].map(good => {
        const made = own[good] ?? 0, got = flows.in[good] ?? 0, promised = flows.out[good] ?? 0, used = comforts.reduce((n, c) => n + (c.goods[good] ?? 0), 0), building = sites.reduce((n, s) => s.works ? n + (s.goods[good] ?? 0) : n, 0);
        return { good, made, got, promised, used, building, spare: Math.max(0, Math.min(made - promised, made + got - promised - used - building)) };
      });
    }));
  }

  capacity(f) { return roomIn(f); }
  maxLife(f) { return TYPES[f.type].maxLife?.(f) ?? 0; }

  // ---- who reaches whom
  /** Road network of a figure: neighbours link when at least one of the two is a road. Includes f. At most `steps` tiles along it. */
  connected(f, steps = Infinity) {
    if (!TYPES[f.type].road) return [f];
    const known = steps === Infinity && this.once('networks', () => new Map());
    if (known?.net?.has(f)) return known.list; // see #shift
    if (known) { const all = (known.rest ?? known).get(f); if (all) return all; }
    const map = this.#tiles(), far = new Map([[f, 0]]);
    for (const [a, n] of far) if (n < steps) for (const [dx, dy] of edgeOf(a)) {
      const b = map.get(tileKey(a.x + dx, a.y + dy));
      if (b && !far.has(b) && TYPES[b.type].road && (a.type === 'Road' || b.type === 'Road')) far.set(b, n + 1);
    }
    const all = [...far.keys()];
    if (known && !known.rest) for (const o of all) known.set(o, all);
    return all;
  }
  /** Houses a market serves. */
  customers(f) { return this.connected(f, TYPES.Market.steps(f)).filter(o => o.type === 'House'); }
  /** How many markets serve a house, or how many mills of a kind reach a plant: they share it. */
  sharers(type, o) {
    return this.once(type + ' shares', () => {
      const n = new Map();
      for (const m of this.figures) if (m.type === type) for (const h of type === 'Market' ? this.customers(m) : this.uses(m)) n.set(h, (n.get(h) ?? 0) + 1);
      return n;
    }).get(o) ?? 1;
  }
  // ---- goods on wheels: over paved and cart roads a building gets what stands too far away
  /** Everything a building uses: what is in its reach, and what comes by road. */
  uses(f) {
    const near = this.around(f, TYPES[f.type].reach(f)), more = USES[f.type] && this.#hauls().get(f);
    return more?.length ? near.concat(more.map(d => d.figure)) : near;
  }
  /** The better roads: tile -> { level, net }, net: { more, haul } for all that hang together: what the best stable there adds, and how far carts get. */
  #goodRoads() {
    return this.once('good roads', () => {
      const all = new Map();
      for (const f of this.figures) if (f.type === 'Road' && f.level > 1) all.set(tileKey(f.x, f.y), { x: f.x, y: f.y, level: f.level, net: null });
      if (!all.size) return all;
      for (const start of all.values()) if (!start.net) {
        const net = start.net = { more: 0, haul: HAUL }, list = [start];
        for (const a of list) for (const [dx, dy] of SIDES) { const b = all.get(tileKey(a.x + dx, a.y + dy)); if (b && !b.net) { b.net = net; list.push(b); } }
      }
      for (const f of this.figures) if (f.type === 'Stable') for (const [dx, dy] of edgeOf(f)) {
        const net = all.get(tileKey(f.x + dx, f.y + dy))?.net;
        if (net) { net.more = Math.max(net.more, at(stableMore, f)); if (took(f, 'reins')) net.haul = LONG_HAUL; }
      }
      return all;
    });
  }
  /** Where carts to a building can come from: { most, reached: [{ x, y, from, cost }] }, the nearest tiles first. from: the next tile on the way to it. */
  #ways(f) {
    const known = this.once('ways', () => new Map()), home = tileKey(f.x, f.y);
    if (known.has(home)) return known.get(home);
    const roads = this.#goodRoads(), rings = [], seen = new Set(), reached = []; let more = -1;
    const step = (x, y, from, cost) => {
      const key = tileKey(x, y), road = roads.get(key);
      if (!road || seen.has(key)) return;
      if (!from) more = Math.max(more, road.net.more);
      cost += 4 - road.level;
      if (cost <= road.net.haul) (rings[cost] ??= []).push({ x, y, key, from, cost });
    };
    if (roads.size) for (const [dx, dy] of edgeOf(f)) step(f.x + dx, f.y + dy, null, 0);
    for (let cost = 1; cost < rings.length; cost++) for (const a of rings[cost]?.sort((a, b) => a.key - b.key || (a.from?.key ?? 0) - (b.from?.key ?? 0)) ?? []) if (!seen.has(a.key)) {
      seen.add(a.key); reached.push(a);
      for (const [dx, dy] of SIDES) step(a.x + dx, a.y + dy, a, cost);
    }
    const ways = { most: more < 0 ? 0 : EACH + more, reached };
    known.set(home, ways);
    return ways;
  }
  /** How many buildings of a type have this in their own reach. */
  #nearUsers(type, o) {
    return this.once(type + ' near', () => {
      const n = new Map();
      for (const m of this.figures) if (m.type === type) for (const h of this.around(m, TYPES[type].reach(m))) n.set(h, (n.get(h) ?? 0) + 1);
      return n;
    }).get(o) ?? 0;
  }
  /** All that the roads lead to and a building can use: [{ o, from, worth }], from: the road tile where carts load. It is enough to touch the edge of a forest: whatever hangs together with it, corners too, comes along. */
  #sources(f) {
    const known = this.once('sources', () => new Map());
    if (known.has(f)) return known.get(f);
    const { worth } = USES[f.type], map = this.#tiles(), found = new Set([f]), out = [];
    const look = (x, y, from) => {
      const o = map.get(tileKey(x, y));
      if (!o || !TRADED.has(o.type) || found.has(o)) return;
      found.add(o);
      const value = worth(this, f, o);
      if (value > 0) out.push({ o, from, worth: value });
    };
    for (const from of this.#ways(f).reached) for (const [dx, dy] of SIDES) look(from.x + dx, from.y + dy, from);
    for (const { o, from } of out) { const [w, h] = spanOf(o); for (let y = o.y - 1; y <= o.y + h; y++) for (let x = o.x - 1; x <= o.x + w; x++) look(x, y, from); } // out grows meanwhile
    known.set(f, out);
    return out;
  }
  /** The best deliveries for a building: what is worth most to it, shared with those who have it near, then the nearest. */
  #fetch(f) {
    const { most } = this.#ways(f), out = [];
    if (!most) return out;
    const { worth, shared } = USES[f.type], r = TYPES[f.type].reach(f), offers = [];
    for (const { o, from, worth: value } of this.#sources(f)) if (!within(o, f, r)) offers.push({ o, from, value: shared ? value / (1 + this.#nearUsers(f.type, o)) : value });
    if (!offers.length) return out;
    offers.sort((a, b) => b.value - a.value || a.from.cost - b.from.cost || byPlace(a.o, b.o));
    // A pig digs under one walnut, and a carpenter keeps up with a few sawmills: more of them would only take the place of something else.
    const some = f.type === 'Farm' ? 'Walnut' : f.type === 'Carpenter' || f.type === 'Glassworks' ? 'Sawmill' : '';
    let room = !some ? 0 : (f.type === 'Farm' ? at(flockPigs, f) : f.type === 'Glassworks' ? 1 : MOST_MILLS) - this.around(f, r).filter(o => o.type === some && worth(this, f, o) > 0).length;
    for (const { o, from } of offers) {
      if (out.length === most) break;
      if (o.type === some && room-- <= 0) continue;
      const path = []; for (let a = from; a; a = a.from) path.push([a.x, a.y]);
      out.push({ figure: o, path });
    }
    return out;
  }
  /** Every building beside a better road, with its deliveries. */
  #hauls() {
    return this.#memo?.get('hauls') ?? this.batch(() => {
      const all = new Map();
      this.#memo.set('hauls', all); // known before it is full: a carpenter asks for the wood of the sawmills, which are done by then
      if (!this.#goodRoads().size) return all;
      const users = Object.fromEntries(USERS.map(t => [t, []]));
      for (const f of this.figures) users[f.type]?.push(f);
      for (const type of USERS) for (const f of users[type]) if (this.#ways(f).most) all.set(f, this.#fetch(f));
      return all;
    });
  }
  /** Asks something about a figure as if it stood there already. */
  #supposing(f, ask) {
    const there = this.#allUnder(f);
    if (there[0] === f) return this.batch(() => ask(f));
    const { figures } = this, { level = 1, path, moved, turned } = f, me = { ...laid(f.type, level), x: f.x, y: f.y, ...(turned && { turned }), ...(path && { path }), ...(TYPES[f.type].maxLife && { life: TYPES[f.type].maxLife({ level }) }) };
    try { this.figures = [...figures.filter(o => !there.includes(o) && o !== moved), me]; return this.#fresh(() => ask(me)); } finally { this.figures = figures; }
  }
  /** What comes to a building by road: [{ figure, path: [[x, y]...] }], path: the road tiles from beside the source to beside the building. Also for one that is only planned. */
  deliveries(f) { return USES[f.type] ? this.#supposing(f, f => this.#hauls().get(f) ?? []) : []; }
  /** { used, most, near, roads } of deliveries; most is 0 for what takes none and where no better road is beside it. near: the road leads only to what is in reach anyway. roads: the tiles its carts can use: [[x, y]...]. */
  deliveryRoom(f) {
    return USES[f.type] ? this.#supposing(f, f => {
      const { most, reached } = this.#ways(f), used = this.#hauls().get(f)?.length ?? 0;
      return { used, most, near: most > 0 && !used && this.#sources(f).length > 0, roads: reached.map(a => [a.x, a.y]) };
    }) : { used: 0, most: 0, near: false, roads: [] };
  }

  // ---- animals and workshops
  /** The walnuts the pigs of a farm dig under, one for each pig. */
  digs(farm) {
    const known = this.once('digs', () => new Map());
    if (!known.has(farm)) known.set(farm, this.uses(farm).filter(o => o.type === 'Walnut' && alive(o)).sort((a, b) => b.level - a.level || byPlace(a, b)).slice(0, at(flockPigs, farm)));
    return known.get(farm);
  }
  sheepOf(farm) {
    const known = this.once('flocks', () => new Map());
    if (!known.has(farm)) known.set(farm, at(flockSheep, farm) + Math.min(MORE_SHEEP, this.uses(farm).filter(o => o.type === 'Pasture').length));
    return known.get(farm);
  }
  /** The animals of a farm: { sheep, pigs, digging }, digging: pigs with a walnut to dig under. */
  flockOf(farm) { return this.#supposing(farm, f => ({ sheep: this.sheepOf(f), pigs: at(flockPigs, f), digging: this.digs(f).length })); }
  /** The kinds of wood a sawmill has. What a nursery gives is plain wood. */
  woodsOf(mill) {
    const known = this.once('woods', () => new Map());
    if (!known.has(mill)) known.set(mill, new Set(this.uses(mill).filter(woodOf).map(o => o.type === 'Nursery' ? 'Tree' : o.type)));
    return known.get(mill);
  }
  /** What a carpenter works with: { mills, kinds }, the best working sawmills and how many kinds of wood they have together. */
  workshop(f) {
    const mills = this.uses(f).filter(o => o.type === 'Sawmill' && this.woodsOf(o).size && !this.deserted(o))
      .sort((a, b) => this.sharers(f.type, a) - this.sharers(f.type, b) || this.woodsOf(b).size - this.woodsOf(a).size || byPlace(a, b)).slice(0, MOST_MILLS);
    return { mills, kinds: new Set(mills.flatMap(m => [...this.woodsOf(m)])).size };
  }
  /** The sawmill that keeps the fire of a glassworks burning: the one that fewest share. */
  kilnWood(f) {
    return this.uses(f).filter(o => o.type === 'Sawmill' && this.woodsOf(o).size && !this.deserted(o)).reduce((best, o) => !best || this.sharers(f.type, o) < this.sharers(f.type, best) ? o : best, undefined);
  }
  /** The chance that a dig site finds something in a night with all hands at work. */
  findChance(f) { return at(findChance, f) * (1 + Math.min(4, this.around(f, 1).filter(o => o.type === 'OldWall').length) / 4); }
  /** Whether a road leads to a market, however long. */
  nearMarket(f) { return this.connected(f).some(o => o.type === 'Market'); }
  /** Everybody a figure is of use to: buildings that have it in reach or get it by road. */
  #usersOf(f) {
    const near = this.around(f, NEAR).filter(o => TYPES[o.type].reach && within(o, f, TYPES[o.type].reach(o)) && (USES[o.type]?.worth(this, o, f) > 0 || o.type === 'Apiary' && nectarOf(this, f)));
    if (TRADED.has(f.type)) for (const [o, list] of this.#hauls()) if (list.some(d => d.figure === f)) near.push(o);
    return near;
  }
  /** Canals that hang together with the first ones, up to `far` tiles from them. */
  #along(first, most = Infinity) {
    const map = this.#tiles(), far = new Map(first.map(f => [f, 0]));
    for (const [a, n] of far) if (n < most) for (const [dx, dy] of SIDES) {
      const b = map.get(tileKey(a.x + dx, a.y + dy));
      if (b?.type === 'Canal' && !far.has(b)) far.set(b, n + 1);
    }
    return [...far.keys()];
  }
  /** Canals that carry the water of a pond. */
  #canals(pond) { return this.#along([pond], 3 * pond.level).slice(1); }
  /** Whether a sprinkler finds water from here. */
  #nearWater(x, y) {
    if (bySea({ x, y })) return true;
    const { wet, works } = this.#waters(), at = { x, y };
    return this.figures.some(f => (f.type === 'Well' || f.type === 'Pond' || wet.has(f) || works.has(f)) && within(f, at, HOSE));
  }
  /** The tiles a figure reaches, and how: { via, tiles: [[x, y]...] }. */
  area(f) {
    const t = TYPES[f.type], via = t.via ?? (t.reach ? 'radius' : 'none');
    if (via === 'none') return { via, tiles: [] };
    if (via === 'land') return { via, tiles: TILES.get(landAt(f.x, f.y)) };
    if (f.type === 'Stable') { // the better roads it serves, and what stands beside them
      const roads = this.#goodRoads(), mine = new Set(edgeOf(f).map(([dx, dy]) => roads.get(tileKey(f.x + dx, f.y + dy))?.net).filter(Boolean)), seen = new Map([[tileKey(f.x, f.y), [f.x, f.y]]]);
      for (const a of roads.values()) if (mine.has(a.net)) for (const [dx, dy] of [[0, 0], ...SIDES]) { const o = this.figureAt(a.x + dx, a.y + dy); if (o && TYPES[o.type].road) for (const at of tilesOf(o)) seen.set(tileKey(...at), at); }
      return { via, tiles: [...seen.values()] };
    }
    if (via === 'road') return { via, tiles: this.connected(f, t.steps?.(f)).flatMap(tilesOf) };
    const seen = new Map(), cover = (c, r) => { const [w, h] = spanOf(c); for (let y = c.y - r; y < c.y + h + r; y++) for (let x = c.x - r; x < c.x + w + r; x++) if (landAt(x, y)) seen.set(tileKey(x, y), [x, y]); };
    const idle = f.type === 'Canal' ? !this.#waters().wet.has(f) : t.onTop && !this.#waters().works.has(f);
    if (!idle) cover(f, t.reach(f));
    const canals = f.type === 'Pond' ? this.#canals(f) : [];
    for (const c of canals) cover(c, 1);
    return { via: t.onTop ? 'canal' : f.type === 'Pond' && !canals.length ? 'radius' : via, tiles: [...seen.values()] };
  }
  /** at: where water reaches: level: the best well or pond, pond: the best pond, heals: whether plants win back life there; sea water counts as a pond of level 1. wet: canals with water. works: sprinklers with water. */
  #waters() {
    return this.once('waters', () => {
      const at = new Map(), wet = new Set(), works = new Set();
      const pour = (x, y, level, pond, heals) => {
        const key = tileKey(x, y), w = at.get(key);
        at.set(key, { level: Math.max(w?.level ?? 0, level), pond: Math.max(w?.pond ?? 0, pond), heals: Boolean(w?.heals || heals) });
      };
      const shower = (f, r) => { for (let y = f.y - r; y <= f.y + r; y++) for (let x = f.x - r; x <= f.x + r; x++) if (landAt(x, y)) pour(x, y, 1, 1, false); };
      const from = [], idle = [], canals = [];
      for (const f of this.figures) {
        if (f.type === 'Sprinkler') idle.push(f);
        if (f.type === 'Canal') canals.push(f);
        if (f.type !== 'Well' && f.type !== 'Pond') continue;
        const pond = f.type === 'Pond', heals = f.level >= (pond ? 8 : 4);
        from.push(f);
        if (pond) for (const c of this.#canals(f)) wet.add(c);
        for (const [x, y] of this.area(f).tiles) pour(x, y, f.level, pond ? f.level : 0, heals);
      }
      if (canals.length) for (const c of this.#along(canals.filter(c => shoreSides(c.x, c.y).length))) { wet.add(c); shower(c, 1); }
      if (idle.length) {
        // Water goes from sprinkler to sprinkler, first from what has some of its own.
        const reach = (a, b) => within(a, b, HOSE), start = f => { works.add(f); from.push(f); shower(f, SPRAY); };
        from.push(...wet);
        let left = idle.filter(f => { if (!bySea(f)) return true; start(f); return false; });
        for (const a of from) if (left.length) left = left.filter(f => { if (!reach(a, f)) return true; start(f); return false; }); // from grows meanwhile
      }
      return { at, wet, works };
    });
  }
  /** 1 while a sprinkler sprays: it has water, and it is not winter. Then the ground stays damp, and plants do as well as before. */
  sprayMask(x, y) { const f = this.sprinklerAt(x, y); return f && this.seasonOf(f).id !== 'winter' && this.#waters().works.has(f) ? 1 : 0; }
  /** Whether a sprinkler finds water. */
  sprays(f) { return this.#waters().works.has(f); }
  /** Plants that dry out where they stand. */
  get thirsty() { return this.batch(() => this.figures.filter(f => isPlant(f) && !this.watered(f))); }
  /** The best water on any of its tiles. */
  waterAt(f) {
    const { at } = this.#waters();
    return TYPES[f.type]?.size ? Math.max(...tilesOf(f).map(([x, y]) => at.get(tileKey(x, y))?.level ?? 0)) : at.get(tileKey(f.x, f.y))?.level ?? 0;
  }
  /** Plants that are cared for do not age: flowers that rest and come back, wheat beside clover, everything near water, around a nursery or farm of their kind, under a great oak, and on rich soil. */
  watered(f) {
    if (this.rains || TYPES[f.type].perennial || this.waterAt(f) || f.type === 'Wheat' && this.around(f, 1).some(o => o.type === 'Clover') || isTree(f) && f.level > 3 || soilAt(f.x, f.y)?.kind === 'rich' || this.landmark('GreatOak', f)) return true;
    return this.once('growers', () => this.figures.filter(o => TYPES[o.type].sows)).some(o => within(o, f, TYPES[o.type].reach(o)) && TYPES[o.type].sows.tends(f));
  }
  lightBonus(f) {
    const lights = this.once('lights', () => this.figures.filter(o => o.type === 'Lighthouse'));
    return lights.reduce((best, o) => within(o, f, at(beamReach, o)) ? Math.max(best, 1 + at(beamMore, o)) : best, 1);
  }
  /** What people see and hear from a home: { green, noise }, the figures that raise love there and those that take some. */
  beside(f) { const by = this.around(f, 2); return { green: by.filter(o => isGreen(o, f)), noise: f.level > 6 || this.hearsBells(f) ? [] : by.filter(o => isNoisy(o, f)) }; }
  hearsBells(f) { return this.once('bells', () => this.figures.filter(o => o.type === 'Church' && took(o, 'bells'))).some(o => within(o, f, 3)); }
  oakBonus(f) { const oak = this.landmark('GreatOak', f); return oak ? at(oakLove, oak) : 1; }

  /** Whether anything can be built on a land: it is ours, and somebody lives there. */
  isOpen(land) { return this.lands.includes(land.name) && (!land.landing || this.isSettled(land)); }
  /** 1 while the flower on this tile blooms. */
  bloomMask(x, y) { const f = this.figureAt(x, y); return f && inBloom(this, f) ? 1 : 0; }
  /** How many pigs dig for truffles under the walnut on this tile: farms choose for themselves, so each may send one. */
  pigsAt(x, y) {
    const f = this.figureAt(x, y);
    return f?.type === 'Walnut' ? this.batch(() => this.#usersOf(f).filter(o => o.type === 'Farm' && this.digs(o).includes(f)).length) : 0;
  }
  /** 1 while a pig digs for truffles under the walnut on this tile. */
  truffleMask(x, y) { return this.pigsAt(x, y) ? 1 : 0; }
  /** Bitmask of sides a tile joins: 1 = x-1, 2 = y-1, 4 = x+1, 8 = y+1. */
  #mask(x, y, joins) { return SIDES.reduce((m, [dx, dy], i) => { const f = this.figureAt(x + dx, y + dy); return f && joins(f) ? m | 1 << i : m; }, 0); }
  roadMask(x, y) { return this.#mask(x, y, f => TYPES[f.type].road); }
  canalMask(x, y) { return this.#mask(x, y, f => f.type === 'Canal' || f.type === 'Pond'); }
  wallMask(x, y) { return this.#mask(x, y, f => f.type === 'Wall' || f.type === 'Watchtower'); }

  // ---- what a day brings
  #work(f) {
    let money = 0, love = 0;
    TYPES[f.type].work?.(this, f, (o, m, l) => { money += m; love += l; });
    return { money, love };
  }
  /** What the money of a figure is multiplied by: hands, season, guild. */
  #busy(f, hands = this.filled(f)) {
    const t = TYPES[f.type], guild = isWorkplace(f) && this.landmark('Guildhall', f);
    return (t.jobs ? hands * this.paceOf(f) : 1) * this.#inSeason(f) * this.weatherFactor(f.type, f) * (guild ? 1 + at(guildMoney, guild) : 1);
  }
  /** Whether too few people make it earn or plant less. What brings only love, such as a church, does so with fewer hands too. */
  slowed(f) { return this.filled(f) < 1 && Boolean(TYPES[f.type].sows || this.batch(() => this.#work(f).money)); }
  /** What one figure makes per day, before the mood of the people. */
  production(f) {
    return this.batch(() => { const p = this.#work(f); return { money: p.money && p.money * this.#busy(f), love: p.love }; });
  }
  /**
   * What a figure reaches, also when it is not built yet or has another level: { via, tiles, targets: [{ figure, text, good, money, love, path?, truffles? }], own }.
   * path: how it came by road, see deliveries. truffles: pigs of the one dig under the other.
   * moved: the figure that would leave its place for this one. text is what the two mean to each other. money and love are the target's part in production(); own is what the figure makes by itself.
   */
  coverage({ type: asked, x, y, level: wanted = 1, path, moved, turned }) {
    const met = this.#allUnder({ type: asked, x, y, turned }), [there] = met, { type, level: least } = laid(asked, wanted), built = there?.type === type && there.x === x && there.y === y && !(TYPES[asked].lays && there.level < least), { figures } = this;
    const over = !built && (TYPES[asked].lays && there?.type === 'Road' || there && TYPES[asked].on === there.type), level = built && TYPES[asked].lays ? there.level : least;
    const f = built ? there : { type, x, y, level, path, ...(turned && { turned }), ...(TYPES[type].maxLife && { life: TYPES[type].maxLife({ level }) }) }, was = f.level;
    const others = figures.filter(o => !met.includes(o) && o !== moved), staffing = [];
    const state = list => list.map(o => ({ ...this.production(o), dry: isPlant(o) && !this.watered(o) }));
    const earns = this.incomeFactor; // what the player gets of it
    try {
      f.level = level; this.figures = [...others, f];
      const own = { money: 0, love: 0 }, parts = new Map(), add = (o, money, love, defence = 0) => {
        const p = o === f ? own : parts.get(o) ?? parts.set(o, { money: 0, love: 0, defence: 0 }).get(o);
        p.money += money; p.love += love; if (o !== f) p.defence += defence;
      };
      const paths = new Map(), dug = new Set();
      const [area, reached, after] = this.#fresh(() => {
        const area = this.area(f), busy = this.#busy(f), reached = [];
        TYPES[type].work?.(this, f, (o, m, l) => add(o, m * busy, l));
        TYPES[type].defence?.(this, f, (o, d) => add(o, 0, 0, d));
        for (const [x, y] of area.tiles) { const o = this.figureAt(x, y); if (o && o !== f && !(TYPES[o.type].size && reached.includes(o))) reached.push(o); }
        for (const o of parts.keys()) if (!reached.includes(o)) reached.push(o); // a giant tree helps from further away
        for (const o of this.#usersOf(f)) if (!reached.includes(o)) reached.push(o);
        for (const d of this.#hauls().get(f) ?? []) { paths.set(d.figure, d.path); if (!reached.includes(d.figure)) reached.push(d.figure); }
        for (const o of reached) {
          const d = this.#hauls().get(o)?.find(d => d.figure === f || type === 'Road' && d.path.some(([a, b]) => a === x && b === y));
          if (d) paths.set(o, d.path);
          if (type === 'Farm' ? this.digs(f).includes(o) : type === 'Walnut' && o.type === 'Farm' && this.digs(o).includes(f)) dug.add(o);
        }
        staffing.push(['staffing', this.staffing], ['crews', this.crews]); // otherwise a new workplace seems to take from every other one
        return [area, reached, state(reached)];
      });
      this.figures = over ? [...others, there] : others;
      const before = this.#fresh(() => state(reached), staffing);
      const targets = reached.flatMap((o, i) => {
        const p = parts.get(o) ?? { money: 0, love: 0, defence: 0 }, money = after[i].money - before[i].money, love = after[i].love - before[i].love;
        // Two of a kind take from each other: show what the other one loses.
        // A better road over an old one: only what is new.
        const m = o.type === type || over ? money : p.money + money, l = o.type === type || over ? love : p.love + love, way = paths.get(o), pigs = dug.has(o);
        const sum = amounts(m * earns, l), text = [pigs ? sum ? tx`${sum} truffles` : 'pigs dig here' : sum, p.defence && tx`+${p.defence} defence`, before[i].dry && !after[i].dry && (WATER.includes(type) ? 'watered' : 'cared for')].filter(Boolean).join(', ');
        return text || !over && (p.money || p.love) || way ? [{ figure: o, text: text || amounts(p.money * earns, p.love) || 'counts here', good: m + l * WORTH.love >= 0, money: p.money, love: p.love, ...(way && { path: way }), ...(pigs && { truffles: true }) }] : [];
      });
      return { ...area, targets, own };
    } finally { f.level = was; this.figures = figures; }
  }
  // A road network pays once, not once per tile.
  payers() {
    const paid = new Set();
    return this.figures.filter(f => {
      if (f.type !== 'Road') return true;
      if (paid.has(f)) return false;
      this.connected(f).forEach(r => paid.add(r));
      return true;
    });
  }
  /** Homes a cold snap leaves alone: the ones a full granary keeps warm. */
  #snug() { return this.once('snug', () => { const warm = new Set(); for (const f of this.figures) if (f.type === 'Granary' && f.level > 7) for (const o of this.connected(f)) warm.add(o); return warm; }); }
  /** Homes with green around them: a heat wave is kinder there. */
  #shade() { return this.once('shade', () => new Set(this.figures.filter(f => this.capacity(f) && this.around(f, 2).some(o => isGreen(o, f))))); }
  /** Love the people cost a day. */
  get drain() { return this.burden * (1 - this.relief); }
  /** Homes where it is winter. */
  get winterHomes() { return this.once('winter homes', () => this.season.id !== 'winter' && !LANDS.some(l => this.ownSeason(l) === 'winter') ? [] : this.figures.filter(f => this.capacity(f) && this.seasonOf(f).id === 'winter')); }
  /** How much of the cold a winter ball keeps away: 0 without one, to 1. */
  get warmth() { return 0; }
  /** Homes without a warm stove: in winter those without timber, unless a full granary cares for them. Where winter never ends, that is so all year. */
  get coldHomes() { return this.once('cold', () => this.#coldHomes()); }
  #coldHomes() {
    const cold = new Set(), homes = this.winterHomes;
    if (!homes.length || this.warmth === 1 || this.goods.includes('Timber')) return cold;
    for (const f of homes) cold.add(f);
    for (const f of this.figures) if (f.type === 'Granary' && f.level > 7) for (const o of this.connected(f)) cold.delete(o);
    return cold;
  }
  /** Whether a home is cosy: where winter never ends, a warm stove is worth as much as a tree beside the house. */
  isCosy(f) { return ALWAYS[soilAt(f.x, f.y)?.kind] === 'winter' && !this.coldHomes.has(f); }
  /** What they would cost without any comforts. Winter is hard on homes without timber. Around a great treehouse nobody feels crowded: calm counts them, by its strength. */
  get burden() {
    // The town of a rival that joined stays a town of its own: its people do not crowd the player's.
    const calm = calmOf(this), towns = new Map(), add = (f, n) => { const land = landAt(f.x, f.y), key = land?.rival ? land : null, t = towns.get(key) ?? towns.set(key, { people: 0, cold: 0, calm: 0 }).get(key); t.people += this.capacity(f); t.cold += n; if (calm.size) t.calm += (this.capacity(f) + n) * (calm.get(land) ?? 0); };
    const cold = this.coldHomes, { chill, swelter } = EFFECTS[this.weather.id] ?? {}, shield = this.shield, snug = chill ? this.#snug() : null, shade = swelter ? this.#shade() : null;
    for (const f of this.figures) add(f, (cold.has(f) ? this.capacity(f) * (COLD - 1) * (1 - this.warmth) : 0) + (chill && !snug.has(f) ? this.capacity(f) * chill * this.weatherHere(f).k * shield : 0) + (swelter && !shade.has(f) ? this.capacity(f) * swelter * this.weatherHere(f).k * shield : 0));
    let sum = 0;
    for (const { people, cold, calm } of towns.values()) { const each = Math.min(MOST_EACH, DRAIN + CROWD * Math.max(0, people - ROOMY)); sum += (people + cold) * each - calm * (each - DRAIN); }
    return sum * this.rates.drain;
  }
  /** What the next night does to love. */
  get loveChange() { return fading(this.loveProduction, this.drain); }
  /** The same for each of them, on average. */
  get drainEach() { return this.population ? this.drain / this.population : DRAIN * this.rates.drain; }
  get upkeep() { return this.soldiers * SOLDIER_UPKEEP * (this.figures.some(f => f.type === 'Barracks' && took(f, 'kitchen')) ? 0.5 : 1); }
  /** What figures earn is multiplied by this: mood, difficulty, festivals. */
  get incomeFactor() { return this.mood.income * this.rates.income * this.extras.income; }
  #sum() {
    return this.batch(() => {
      let money = 0, love = this.extras.love - this.drain;
      const made = this.payers().map(f => ({ f, ...this.production(f) }));
      for (const p of made) { money += p.money; love += p.love; }
      return { made, money: money * this.incomeFactor - this.upkeep, love };
    });
  }
  /** Works out what a day brings, and returns it figure by figure. */
  recount() {
    const { made, money, love } = this.#sum();
    this.moneyProduction = Math.round(money);
    this.loveProduction = love;
    return made;
  }
  addLove(n) { this.love = Math.min(100, Math.max(0, this.love + n)); }
  random() { this.seed = this.seed * 48271 % 2147483647; return this.seed / 2147483647; }

  // ---- building
  countsForPrice(f) { return !f.grown; }
  /** What the next copy costs; without a tile on the land of the map. Plants that came by themselves do not count. On a tile with an old road a better one costs only the difference. */
  price(type, x, y) {
    const { cost, lays } = TYPES[type];
    if (lays) { const there = this.figureAt(x, y); return cost[0] - (there?.type === 'Road' ? ROAD_COST[there.level - 1] : 0); }
    return x === undefined && isSea(type) ? this.cheapest(type) : this.priceOn(type, x === undefined ? null : seaAt(x, y));
  }
  /** What the next copy costs on an island of the open sea, or with null on the land of the map. Each of these islands counts for itself, and the land of the map together. without: a figure that does not count. */
  priceOn(type, land, without) {
    const { cost, dearer = DEARER } = TYPES[type];
    return nice(cost[0] * dearer ** this.figures.reduce((n, f) => n + (f.type === type && f !== without && this.countsForPrice(f) && seaAt(f.x, f.y) === land), 0));
  }
  /** Where the next copy could stand, and what it costs there: [{ land, price }], land: null for the land of the map. At least one. */
  prices(type) {
    const { lays, land: kind, unique } = TYPES[type], all = [];
    if (lays) return [{ land: null, price: this.price(type) }];
    if (!isSea(type)) all.push(null);
    for (const l of LANDS) if (l.shape && this.isOpen(l) && (!kind || kind === l.kind) && !freezes(type, l) && !(unique && this.figures.some(f => f.type === type && landAt(f.x, f.y) === l))) all.push(l);
    return (all.length ? all : [null]).map(land => ({ land, price: this.priceOn(type, land) }));
  }
  /** The least the next copy costs anywhere. */
  cheapest(type) { return Math.min(...this.prices(type).map(p => p.price)); }
  hasRoomFor(type) { return LANDS.some(l => TILES.get(l).some(([x, y]) => this.canPlace(x, y, type) || canTurn(type) && this.canPlace(x, y, type, true))); }
  /** Why the player cannot build this here now; '' when it can be built. */
  refusal(type, x, y, turned) {
    return TYPES[type].fixed || !this.unlocked(type) ? 'You cannot build this yet.' : this.obstacle(type, x, y, turned) || lack(this.money, this.price(type, x, y));
  }
  // put, raise and remove do one thing without a look at the kingdom afterwards; whoever calls them ends with settle().
  put(type, x, y, turned) {
    const t = TYPES[type], cost = this.price(type, x, y), all = this.#allUnder({ type, x, y, turned }), [gone] = all, over = gone?.type === 'Road', f = { ...laid(type), x, y, ...(turned && canTurn(type) && { turned: true }), ...(t.stages && { stage: 0, days: 0 }), paid: cost + (over ? gone.paid ?? 0 : 0) };
    for (const o of all) this.figures.splice(this.figures.indexOf(o), 1);
    if (t.maxLife) f.life = t.maxLife(f);
    if (t.project) { const looks = new Set(this.figures.filter(o => o.type === type).map(o => o.look ?? 0)); let look = 0; while (looks.has(look)) look++; if (look) f.look = look; } // every copy in other colours
    this.money -= cost; if (!over) this.addLove(t.love); // the old road was a joy already
    this.figures.push(f);
    return f;
  }
  place(type, x, y, turned) {
    if (this.refusal(type, x, y, turned)) return null;
    const f = this.put(type, x, y, turned);
    this.settle();
    return f;
  }

  #upgradeCost(f) {
    const plans = this.figures.some(o => o.type === 'Library' && o.level > 7) ? 0.05 : 0, masters = this.landmark('Guildhall', f)?.level > 3 ? 0.1 : 0;
    return nice(TYPES[f.type].cost[f.level] * (1 - plans - masters - this.extras.upgrades));
  }
  /** What the next level costs, and what stands in the way of it besides money: { cost, reason }; without cost when there is no next level. */
  #nextLevel(f) {
    const t = TYPES[f.type];
    if (t.noLevels) return { reason: 'This cannot be upgraded.' };
    if (t.selfGrows) return { reason: 'Wheat grows by itself where pond water reaches it.' };
    if (t.cost[f.level] === undefined) return { reason: 'Already at its highest level.' };
    return { cost: this.#upgradeCost(f), reason: t.gate && f.level >= t.gate(this, f) ? t.gateHint : this.heldBack(f.type, f.level + 1) };
  }
  /**
   * { ok, cost, reason, before, after, perk, gain, payback, worth }; without cost, after and the rest when there is no next level.
   * gain: what the whole kingdom gains a day { money, love, people }, neighbours too. payback: days until the money alone is back, or null.
   * worth: the same with love and people counted by WORTH.
   */
  upgradeInfo(f) {
    const t = TYPES[f.type], snap = () => ({ ...this.production(f), capacity: this.capacity(f), jobs: this.jobsOf(f), text: t.describe(f) });
    const before = snap(), none = { perk: '', gain: null, payback: null, worth: null };
    const { cost, reason: held } = this.#nextLevel(f);
    if (cost === undefined) return { ok: false, reason: held, before, ...none };
    f.level++; const after = this.#fresh(snap); f.level--;
    const reason = held || lack(this.money, cost);
    const g = this; let gain;
    return {
      ok: !reason, cost, reason, before, after, perk: perkOf(f.type, f.level + 1, f.path, this.choosing),
      // Counted only when asked for: it takes two looks at the whole kingdom.
      get gain() {
        if (gain) return gain;
        const a = g.#sum(); f.level++; const b = g.#sum(); f.level--;
        return gain = { money: b.money - a.money, love: b.love - a.love, people: after.capacity - before.capacity };
      },
      get payback() { return paidBack(cost, this.gain.money); },
      get worth() { const days = cost / (this.gain.money + this.gain.love * WORTH.love + this.gain.people * WORTH.person); return days > 0 && days < 1000 ? days : null; },
    };
  }
  /**
   * What a building can become when it reaches level 4, or still can when it never chose: [{ id, name, text, money, love }]; null when there is nothing to choose.
   * money, love: what the whole kingdom gains a day compared with now.
   */
  choices(f) {
    const { paths } = TYPES[f.type], { level } = f;
    if (!paths || !this.choosing || f.path || level < 3) return null;
    const now = this.#sum();
    try {
      f.level = Math.max(4, level);
      return paths.map(p => { f.path = p.id; const then = this.#sum(); return { ...p, money: then.money - now.money, love: then.love - now.love }; });
    } finally { f.level = level; delete f.path; }
  }
  /** Chooses for good what a building of level 4 or more is. */
  choose(f, path) {
    if (!this.choosing || f.level < 4 || f.path || !TYPES[f.type].paths?.some(p => p.id === path)) return false;
    f.path = path; this.settle();
    return true;
  }
  /** room: for how many more people it makes room. */
  raise(f, cost, room = 0) {
    const share = f.life / this.maxLife(f);
    this.money -= cost; f.paid = (f.paid ?? 0) + cost;
    this.addLove(room);
    f.level++;
    if (TYPES[f.type].maxLife) f.life = Math.ceil(share * this.maxLife(f));
  }
  /** path: what it becomes when this takes it to level 4; it can also be chosen later. */
  upgrade(f, path) {
    const info = this.upgradeInfo(f);
    if (!info.ok || path && (!this.choosing || f.level !== 3 || !TYPES[f.type].paths?.some(p => p.id === path))) return false;
    this.raise(f, info.cost, info.after.capacity - info.before.capacity);
    if (path) f.path = path;
    this.settle();
    return true;
  }

  // ---- building in stages, see mega.js
  /** What the next stage of a building site costs: null when there is none or the present one still goes on, else { stage, cost, reason }. */
  stageOffer(f) {
    const { stages, cost: [cost] } = TYPES[f.type];
    return f.stage === undefined || f.days < STAGE_DAYS || f.stage + 1 >= stages ? null : { stage: f.stage + 1, cost, reason: lack(this.money, cost) };
  }
  /** Pays for the next stage, and it begins. */
  beginStage(f) {
    const o = this.stageOffer(f);
    if (!o || o.reason || !this.figures.includes(f)) return false;
    this.money -= o.cost; f.paid += o.cost; f.stage = o.stage; f.days = 0;
    this.settle();
    return true;
  }

  /** What destroying gives back; null when it cannot be destroyed. Half of what was really paid for this one, so neither rising prices nor free plants make money. */
  /** The player's word on who gets workers first when there are too few. */
  staffFirst(f, on) {
    if (!this.jobsOf(f)) return false;
    if (on) f.first = true; else delete f.first;
    this.settle();
    return true;
  }
  destroyInfo(f) {
    const t = TYPES[f.type];
    if (t.fixed && !t.digs) return null;
    if (f.grown) return { money: Math.floor((f.paid ?? 0) / 2), love: 0, capacity: 0 };
    if (t.ships && t.ships[f.level - 1] > this.freeShips) return null; // its ships are needed
    return { money: Math.floor((f.paid ?? 0) / 2), love: -t.love - Math.max(0, this.capacity(f) - (t.cap?.[0] ?? 0)), capacity: -this.capacity(f) };
  }
  remove(f, back) {
    this.money += back.money; this.addLove(back.love);
    this.figures.splice(this.figures.indexOf(f), 1);
    const { on } = TYPES[f.type]; if (on) this.figures.push({ type: on, x: f.x, y: f.y, level: 1 });
  }
  destroy(f) {
    const back = this.destroyInfo(f);
    if (!back) return false;
    this.remove(f, back); this.settle();
    return true;
  }

  // ---- moving
  /** A twentieth of what it takes to build one like it. */
  #moveFee(f) {
    const t = TYPES[f.type];
    return t.keepsake ? 0 : Math.max(5, nice((f.type === 'Road' ? ROAD_COST[f.level - 1] : t.cost.slice(0, f.level).reduce((a, b) => a + b, 0)) / 20));
  }
  /** What a figure costs more where it goes, when prices there count for themselves: nobody builds cheaply on a new island to carry it home. */
  #moreThere(f, x, y) {
    const from = seaAt(f.x, f.y), to = seaAt(x, y);
    return from === to || TYPES[f.type].keepsake || !this.countsForPrice(f) ? 0 : Math.max(0, this.priceOn(f.type, to) - this.priceOn(f.type, from, f));
  }
  /**
   * { cost, reason, swap } for moving a figure as it is. swap: what stands there and would take its place, or null.
   * A swap costs what it would by hand over a free tile: the cheaper one moves twice, the other one once.
   */
  moveOffer(f, x, y) {
    const there = this.#under(f.type, x, y), swap = there && there !== f && !there.grown ? there : null, fee = this.#moveFee(f), other = swap ? this.#moveFee(swap) : 0;
    const cost = (swap ? fee + other + Math.min(fee, other) + this.#moreThere(swap, f.x, f.y) : fee) + this.#moreThere(f, x, y), fixed = [f, swap].find(o => o && !canMove(o.type));
    const reason = !this.figures.includes(f) ? 'It is gone.' : fixed ? tx`The ${labelOf(fixed.type).toLowerCase()} cannot move.` : f.x === x && f.y === y ? 'It already stands here.'
      : swap && swap.type === f.type && swap.level === f.level && swap.path === f.path ? 'Both are the same, so a swap would change nothing.'
      : this.trial(() => {
        this.figures = this.figures.filter(o => o !== f && o !== swap);
        const back = !this.obstacle(f.type, x, y) && swap && this.obstacle(swap.type, f.x, f.y);
        return back ? tx`${labelOf(swap.type)} cannot go to the other place. ${back}` : this.obstacle(f.type, x, y);
      }) || lack(this.money, cost);
    return { cost, reason, swap };
  }
  move(f, x, y) {
    const { cost, reason, swap } = this.moveOffer(f, x, y), grown = this.#under(f.type, x, y);
    if (reason) return false;
    for (const [o, i, j] of swap ? [[f, x, y], [swap, f.x, f.y]] : [[f, x, y]]) { const more = this.#moreThere(o, i, j); if (more) o.paid = (o.paid ?? 0) + more; }
    this.money -= cost;
    if (swap) { swap.x = f.x; swap.y = f.y; }
    f.x = x; f.y = y;
    this.figures = this.figures.filter(o => swap || o !== grown); // a new list, so that nobody goes on with the old places
    this.settle();
    return true;
  }

  // ---- many at once, and what that would bring
  /** What an action may change; touched: the figures whose own values change. restore() puts it all back, with the same figures. */
  keep(touched = []) {
    const kept = { figures: this.figures, money: this.money, love: this.love, soldiers: this.soldiers, was: touched.map(f => [f, { ...f }]) };
    this.figures = [...this.figures];
    return kept;
  }
  restore({ figures, money, love, soldiers, was }) {
    this.figures = figures; this.money = money; this.love = love; this.soldiers = soldiers; this.#index = null;
    for (const [f, values] of was) { for (const k in f) delete f[k]; Object.assign(f, values); }
  }
  /** Does something for real, returns what came of it, and takes it back. */
  trial(work, touched) {
    const memo = this.#memo, kept = this.keep(touched);
    this.#memo = null;
    try { return work(); } finally { this.restore(kept); this.#memo = memo; }
  }
  #buildAll(type, tiles) {
    const placed = [], seen = tiles.map(({ x, y, turned }) => {
      const price = this.price(type, x, y), reason = this.refusal(type, x, y, turned);
      if (!reason) placed.push(this.put(type, x, y, turned));
      return { x, y, ...(turned && { turned }), ok: !reason, price, reason };
    });
    return { placed, cost: seen.reduce((s, t) => t.ok ? s + t.price : s, 0), tiles: seen };
  }
  /** What building on these tiles, one after the other, would come to; a large building on { x, y, turned? }: { type, cost, count, tiles: [{ x, y, ok, price, reason }], reason }. */
  planMany(type, tiles) {
    const { placed, cost, tiles: seen } = this.trial(() => this.#buildAll(type, tiles));
    return { type, cost, count: placed.length, tiles: seen, reason: seen.find(t => !t.ok)?.reason ?? '' };
  }
  placeMany(type, tiles) {
    const { placed, cost } = this.#buildAll(type, tiles);
    if (placed.length) this.settle();
    return { placed, cost };
  }
  /**
   * What raising these trees by one level each, in this order, would come to: { cost, count, able, total, highest, held, trees: [{ figure, ok, price, reason }] }.
   * able: how many could go up if money were no matter, total: what those cost. highest, held: how many cannot, as they are at the top or lack a forester.
   */
  planRaise(figures) {
    const own = new Set(this.figures), plan = { cost: 0, count: 0, able: 0, total: 0, highest: 0, held: 0 };
    plan.trees = this.batch(() => [...new Set(figures)].filter(f => own.has(f) && isTree(f)).map(f => {
      const { cost: price, reason: held } = this.#nextLevel(f), reason = held || lack(this.money - plan.cost, price);
      if (held) plan[price === undefined ? 'highest' : 'held']++; else { plan.able++; plan.total += price; }
      if (!reason) { plan.count++; plan.cost += price; }
      return { figure: f, ok: !reason, price, reason };
    }));
    return plan;
  }
  /** Raises those of the trees that can go up, as far as the money reaches: { raised, cost, left }, left: how many it did not reach. */
  raiseMany(figures) {
    const { trees, cost, count, able } = this.planRaise(figures), done = trees.filter(t => t.ok);
    for (const t of done) this.raise(t.figure, t.price);
    if (count) this.settle();
    return { raised: done.map(t => t.figure), cost, left: able - count };
  }
  /** The same trees as far up as they can go, the lowest first, until the money is used up: { steps: [{ figure, price }], raised, cost, left }, left: how many the money stopped on their way. */
  planTop(figures) {
    const own = new Set(this.figures), trees = [...new Set(figures)].filter(f => own.has(f) && isTree(f)), levels = trees.map(f => f.level), steps = [];
    let cost = 0, left = 0;
    try {
      this.batch(() => {
        for (let level = 1; level < Math.max(...trees.map(f => TYPES[f.type].cost.length), 0); level++) for (const f of trees) if (f.level === level) {
          const { cost: price, reason } = this.#nextLevel(f);
          if (price === undefined || reason) continue;
          if (lack(this.money - cost, price)) { left++; continue; }
          steps.push({ figure: f, price }); cost += price; f.level++;
        }
      });
    } finally { trees.forEach((f, i) => { f.level = levels[i]; }); } // only a look ahead
    return { steps, raised: [...new Set(steps.map(s => s.figure))], cost, left };
  }
  /** Does it: { raised, cost, left }. */
  raiseTop(figures) {
    const { steps, raised, cost, left } = this.planTop(figures);
    for (const s of steps) this.raise(s.figure, s.price);
    if (steps.length) this.settle();
    return { raised, cost, left };
  }
  // ---- "what if" for a whole map or a whole list: works out only what one figure can have an effect on
  /** What one figure adds to the sums: money made without hands, money that waits for hands, love, units of its goods. */
  #part(f) {
    const { money, love } = this.#work(f), m = money && money * this.#busy(f, 1), units = this.unitsOf(f, money);
    return TYPES[f.type].jobs ? { free: 0, hands: m, love, units } : { free: m, hands: 0, love, units };
  }
  /** How things stand, to compare with in #shift. */
  #standing() {
    const sum = this.hasCrews ? this.#fresh(() => this.#sum()) : null; // only asked for when hands are short, see #shift
    return { ...this.#parts(), sum };
  }
  #parts() {
    return this.#fresh(() => {
      const parts = new Map(this.payers().map(f => [f, this.#part(f)])), kinds = new Map(), sum = { free: 0, hands: 0, love: 0 };
      for (const p of parts.values()) { sum.free += p.free; sum.hands += p.hands; sum.love += p.love; }
      for (const f of this.figures) kinds.get(f.type)?.push(f) ?? kinds.set(f.type, [f]);
      const { goods, made, burden, relief, staffing, crews, upkeep, incomeFactor, population, jobs } = this, hauls = this.#hauls();
      const networks = new Map(this.figures.map(f => [f, this.connected(f)]));
      return { parts, kinds, ...sum, hauls, networks, goods: goods.length, made, burden, relief, staffing, crews, upkeep, incomeFactor, population, jobs, cold: this.coldHomes, snug: this.winterHomes.filter(f => this.ownSeason(soilAt(f.x, f.y))), known: this.#memo };
    });
  }
  /** The road network of a figure that was just built, put together from the ones it touches, instead of walking over all roads again. */
  #joined(nets, f) {
    const all = new Set([f]), map = this.#tiles();
    for (const [dx, dy] of edgeOf(f)) {
      const b = map.get(tileKey(f.x + dx, f.y + dy));
      if (b && !all.has(b) && TYPES[b.type].road && (f.type === 'Road' || b.type === 'Road')) for (const o of nets.get(b)) all.add(o);
    }
    return all;
  }
  /**
   * The deliveries after f was built (over `gone`) or raised, from those before: every building with a good road looks around again, as what changed may join a forest or break it.
   * Returns those that did. The roads and stables are the same as before.
   */
  #haulAgain(base, f) {
    const all = new Map(base.hauls), again = new Set();
    this.#memo.set('hauls', all);
    for (const type of USERS) for (const u of type === f.type ? [...base.kinds.get(type) ?? [], f] : base.kinds.get(type) ?? []) if (this.#ways(u).most) { again.add(u); all.set(u, this.#fetch(u)); }
    return again;
  }
  /** How much more { money, love } a day brings than in `base`, now that f was built (over the plants or the road in `gone`) or raised. more(): asked in the same breath. */
  #shift(base, f, built, gone, more) {
    const { type } = f, t = TYPES[type], plant = isPlant(f), wet = WATER.includes(type), known = new Map(base.known), land = landAt(f.x, f.y), room = this.capacity(f);
    // over: a better road on an old one, which connects nothing new. carts: roads or horses are new. moves: carts may go another way.
    const over = gone[0]?.type === 'Road', carts = type === 'Road' && f.level > 1 || type === 'Stable', traded = TRADED.has(type) || gone.some(o => TRADED.has(o.type)), moves = carts || traded && known.get('good roads').size > 0;
    const roads = built && t.road && !over, stirred = new Set([...STIRS[type] ?? [], ...!roads && t.cap ? FOR_PEOPLE : [], ...GREENERY.includes(type) || gone.length ? ['BotanicalGarden'] : []]);
    for (const k of [type, 'staffing', 'comforts', 'winter homes', 'cold', 'Bathhouse shares', 'InstrumentMaker shares']) known.delete(k);
    if (!built || type === 'Guildhall') { known.delete('population'); known.delete('jobs'); }
    else { known.set('population', base.population + room); known.set('jobs', base.jobs + this.jobsOf(f)); }
    if (built) { const there = base.known.get(land); if (there) known.set(land, [...gone.length ? there.filter(o => !gone.includes(o)) : there, f]); }
    if (plant || wet || t.good || gone.length || traded || moves) known.delete('goods');
    if (traded || moves) for (const k of ['woods', 'flocks', 'digs', 'Carpenter shares', 'Weaver shares', 'ShepherdHut shares', 'Glassworks shares']) known.delete(k);
    if (moves) { known.delete('sources'); for (const t of USERS) known.delete(t + ' near'); }
    if (carts) for (const k of ['good roads', 'ways', 'hauls', 'Sawmill shares', 'Mill shares']) known.delete(k);
    known.delete('crews');
    if (type === 'Sawmill' || type === 'Nursery' || isTree(f)) known.delete('Sawmill shares');
    if (type === 'Nursery' || isTree(f)) known.delete('Nursery shares');
    if (type === 'Mill' || type === 'Wheat') known.delete('Mill shares');
    const net = roads && this.#joined(base.networks, f);
    if (net) known.set('networks', { net, list: [...net], rest: base.networks });
    if (type === 'Market' || net && base.kinds.get('Market')?.some(m => net.has(m))) known.delete('Market shares');
    if (wet) known.delete('waters');
    if (type === 'Lighthouse') known.delete('lights');
    if (type === 'Church') known.delete('bells');
    if (t.sows) known.delete('growers');
    // Too few people, before or after: one more job or bed can send others to work elsewhere, so all of it is added up again.
    if (base.crews || this.#fresh(() => this.#shortOfHands, known)) {
      for (const k of ['made', 'goods', 'stock', 'standing']) known.delete(k);
      if (moves) for (const k of [...known.keys()]) if (k === 'hauls' || String(k).endsWith(' shares')) known.delete(k);
      return this.#fresh(() => { const { money, love } = this.#sum(); return { money: money - base.sum.money, love: love - base.sum.love, more: more?.() ?? 0 }; }, known);
    }
    return this.#fresh(() => {
      let free = 0, hands = 0, love = 0;
      const units = {}; // how many units more are made of each kind
      const count = (p, sign, o) => {
        if (!p) return;
        free += sign * p.free; hands += sign * p.hands; love += sign * p.love;
        if (p.units) { const { good } = TYPES[o.type]; units[good] = (units[good] ?? 0) + sign * p.units; }
      };
      const look = new Set(this.around(f, NEAR)).add(f);
      if (moves) for (const o of carts ? this.#hauls().keys() : this.#haulAgain(base, f)) {
        const was = base.hauls.get(o) ?? [], list = this.#hauls().get(o) ?? [];
        if (list.length !== was.length || list.some((d, i) => d.figure !== was[i].figure)) { look.add(o); if (USES[o.type].shared) { stirred.add(o.type); this.#memo.delete(o.type + ' shares'); } }
        else if (list.some(d => d.figure === f)) look.add(o);
      }
      if (this.goods.length !== base.goods) stirred.add('Market');
      if (base.snug.length) { const cold = this.coldHomes; for (const o of base.snug) if (cold.has(o) !== base.cold.has(o)) look.add(o); } // stoves went on or out where winter never ends
      for (const kind of stirred) for (const o of base.kinds.get(kind) ?? []) if (!gone.includes(o)) look.add(o);
      if (roads) for (const kind of ALONG_ROADS) for (const o of base.kinds.get(kind) ?? []) if (kind === 'Church' ? isBuilding(f) && landAt(o.x, o.y) === land : kind === 'Library' || kind === 'SledgeRun' ? room : net.has(o)) look.add(o);
      // A sawmill with other wood is something else to a carpenter, and a farm with another flock to weavers and shepherds.
      if (traded || moves) for (const [kind, source] of [['Carpenter', 'Sawmill'], ['Weaver', 'Farm'], ['ShepherdHut', 'Farm']])
        for (const o of base.kinds.get(kind) ?? []) if (!look.has(o) && this.uses(o).some(s => s.type === source && look.has(s))) look.add(o);
      for (const o of look) if (o.type !== 'Road') { count(base.parts.get(o), -1, o); count(this.#part(o), 1, o); }
      if (roads) { // networks may have grown together, and each pays once
        let road = null;
        for (const o of net) if (o.type === 'Road') { road = o; count(base.parts.get(o), -1); }
        if (road) count(this.#part(road), 1);
      }
      if (!over) for (const o of gone) count(base.parts.get(o), -1, o);
      const changed = Object.keys(units).filter(g => units[g]);
      if (changed.length) { const made = { ...base.made }; for (const g of changed) made[g] = (made[g] ?? 0) + units[g]; this.#memo.set('made', made); }
      const burden = room || this.season.id === 'winter' || base.snug.length || type === 'GreatTreehouse' ? this.burden : base.burden, relief = room || changed.length ? this.relief : base.relief;
      return {
        money: (free + (base.hands + hands) * this.staffing - base.hands * base.staffing) * base.incomeFactor - this.upkeep + base.upkeep,
        love: love - burden * (1 - relief) + base.burden * (1 - base.relief), more: more?.() ?? 0,
      };
    }, known);
  }
  /** Good things about a place that no day's income shows yet, in dollars a day: what stays fresh, room to sow, what a tower guards. */
  #promise(f, dry) {
    const t = TYPES[f.type];
    if (t.perennial) return inBloom(this, f) ? 0 : 2 * this.around(f, NEAR).filter(o => o.type === 'Apiary' && within(o, f, TYPES.Apiary.reach(o))).length; // it will bloom again
    if (isPlant(f)) return this.watered(f) ? 2 : 0;
    if (t.sows) return this.area(f).tiles.filter(([x, y]) => !this.figureAt(x, y)).length + dry.filter(p => t.sows.tends(p) && within(p, f, t.reach(f))).length;
    if (f.type === 'DigSite') return this.finds.length < FINDS.length ? 200 * this.findChance(f) : 0;
    if (t.mega) return 100 * strengthOf(this, f);
    if (WATER.includes(f.type)) return 2 * dry.filter(p => this.waterAt(p)).length;
    let guard = 0; t.defence?.(this, f, (_, n) => { guard += n; });
    return 5 * guard;
  }
  /** Where a type can stand now: [[x, y, turned]]. */
  places(type) {
    if (TYPES[type].fixed || !this.unlocked(type)) return [];
    return this.batch(() => LANDS.filter(l => this.lands.includes(l.name)).flatMap(l => TILES.get(l)).flatMap(([x, y]) => [false, ...canTurn(type) ? [true] : []].filter(turned => this.canPlace(x, y, type, turned)).map(turned => [x, y, turned])));
  }
  /**
   * Where a large building goes when the player points at a tile: { x, y, turned? }, or null when the island there has no room for it. Over the tile if it can, with its middle as close as possible, else in the free place nearest to it.
   * turned: how it should lie. It only lies the other way round when that brings it closer to the tile, and never when strict. From the water it goes to an island it would touch.
   */
  placeNear(type, { x, y }, turned = false, strict = false) {
    const [w, h] = spanOf({ type, turned }), touched = tilesOf({ type, turned, x: x - Math.floor((w - 1) / 2), y: y - Math.floor((h - 1) / 2) });
    const lands = new Set((landAt(x, y) ? [[x, y]] : touched).map(at => landAt(...at)).filter(Boolean)), beyond = (from, n, at) => Math.max(from - at, 0, at - (from + n - 1));
    let best = null, least = null;
    for (const [i, j, round = false] of lands.size ? this.places(type) : []) {
      if (strict && round !== turned || !lands.has(landAt(i, j))) continue;
      const f = { type, x: i, y: j, turned: round }, [fw, fh] = spanOf(f), middle = middleOf(f), rank = [Math.hypot(beyond(i, fw, x), beyond(j, fh, y)), Number(round !== turned), Math.hypot(middle.x - x, middle.y - y)], at = least ? rank.findIndex((n, k) => n !== least[k]) : 0;
      if (at >= 0 && (!least || rank[at] < least[at])) { least = rank; best = { x: i, y: j, ...(round && { turned: true }) }; }
    }
    return best;
  }
  /** As spots(), but with a lot of free land only what is on the two lands that look best at a glance. */
  goodSpots(type) {
    const free = this.places(type), some = glance(free);
    if (some === free) return this.spots(type, free);
    const lands = [...new Set(this.spots(type, some).sort((a, b) => b.score - a.score).map(s => landAt(s.x, s.y)))].slice(0, 2);
    return this.spots(type, free.filter(([x, y]) => lands.includes(landAt(x, y))));
  }
  /**
   * The free tiles where a type can stand: [{ x, y, turned?, money, love, score }]. money, love: what the whole kingdom makes more a day with one there;
   * score: 0 for the worst place to 1 for the best.
   */
  spots(type, free = this.places(type)) {
    const t = TYPES[type];
    if (!free.length) return [];
    const base = this.once('standing', () => this.#standing()), all = this.figures, map = new Map(this.#tiles()), out = [], values = [];
    const dry = this.batch(() => all.filter(f => isPlant(f) && !this.watered(f)));
    try {
      for (const [x, y, turned] of free) {
        const f = { ...laid(type), x, y, ...(turned && { turned }) }, at = t.onTop ? [] : tilesOf(f).map(([i, j]) => tileKey(i, j)), gone = at.map(k => map.get(k)).filter(Boolean), list = gone.length ? all.filter(o => !gone.includes(o)) : [...all];
        if (t.maxLife) f.life = t.maxLife(f);
        list.push(f); for (const k of at) map.set(k, f);
        this.figures = list; this.#index = { list, length: list.length, last: f, map };
        const { money, love, more } = this.#shift(base, f, true, gone, () => this.#promise(f, dry));
        out.push({ x, y, ...(turned && { turned }), money, love, score: 1 }); values.push(money + love * WORTH.love + more);
        for (const k of at) map.delete(k);
        for (const o of gone) map.set(tileKey(o.x, o.y), o); // only plants and roads make way, and those have one tile
      }
    } finally { this.figures = all; this.#index = null; }
    const low = Math.min(...values), span = Math.max(...values) - low;
    if (span > 0.01) out.forEach((s, i) => { s.score = (values[i] - low) / span; });
    return out;
  }
  /** Every figure with what it makes a day and what the next level would bring the whole kingdom: [{ figure, land, money, love, upgrade }]. */
  ledger() {
    const base = this.once('standing', () => this.#standing()), factor = base.incomeFactor;
    return this.batch(() => this.figures.map(f => {
      const p = base.parts.get(f), info = this.upgradeInfo(f), { cost, reason } = info;
      let upgrade = null;
      if (cost !== undefined) {
        f.level++;
        try { const { money, love } = this.#shift(base, f, false, []); upgrade = { cost, reason, money, love, payback: paidBack(cost, money) }; } finally { f.level--; }
      }
      return { figure: f, land: landAt(f.x, f.y).name, money: p ? (p.free + p.hands * this.filled(f)) * factor : 0, love: p?.love ?? 0, upgrade };
    }));
  }

  // ---- soldiers
  get soldierRoom() { return this.figures.reduce((n, f) => n + (TYPES[f.type].room?.(f) ?? 0), 0); }
  /** Barracks can be lost, and people too: soldiers without a bed go home. */
  billet() { this.soldiers = Math.min(this.soldiers, Math.max(this.away, Math.min(this.soldierRoom, this.population))); }
  /** What training n people costs, and why it cannot be done. */
  trainOffer(n) {
    const cost = n * SOLDIER_COST, room = this.soldierRoom - this.soldiers, people = this.population - this.soldiers;
    const reason = !Number.isInteger(n) || n < 1 ? 'Choose how many.' : !this.unlocked('Barracks') ? 'There are no soldiers here.' : !this.soldierRoom ? 'You need barracks.'
      : room < n ? room > 0 ? tx`There is room for ${room} more.` : 'The barracks are full.' : people < n ? 'You do not have that many people.'
      : this.money < cost ? tx`You need $${Math.ceil(cost - this.money)} more.` : '';
    return { cost, reason };
  }
  /** As many as there are beds, people and money for. */
  get mostToTrain() { return Math.max(0, Math.min(this.soldierRoom - this.soldiers, this.population - this.soldiers, Math.floor(this.money / SOLDIER_COST))); }
  train(n) {
    const { cost, reason } = this.trainOffer(n);
    if (reason) return false;
    this.money -= cost; this.soldiers += n; this.settle();
    return true;
  }
  /** Soldiers go home, except those who are away. */
  dismiss(n) {
    if (!Number.isInteger(n) || n < 1 || n > this.soldiers - this.away) return false;
    this.soldiers -= n; this.settle();
    return true;
  }
  /** Soldiers at home, towers and walls. */
  defenceOf(landName) { return Math.max(0, this.soldiers - this.away) * (this.figures.some(f => f.type === 'Barracks' && f.level > 2) ? 1.5 : 1) + this.wallsOf(landName); }
  /** Towers and walls of a land. */
  wallsOf(landName) {
    let sum = 0;
    for (const f of this.figures) if (TYPES[f.type].defence && landAt(f.x, f.y).name === landName) TYPES[f.type].defence(this, f, (o, n) => { sum += n; });
    return sum;
  }

  // ---- growing
  /** A nursery or farm grows one plant within its reach, or tends to one when there is no room. */
  sow(f) {
    const { every, type, tends, tend } = TYPES[f.type].sows, r = TYPES[f.type].reach(f);
    if ((this.day + f.x + f.y) % every(f) || this.seasonOf(f).id === 'winter' && !took(f, 'glass') || this.random() > this.filled(f)) return [];
    const out = [], land = landAt(f.x, f.y), [w, h] = spanOf(f);
    for (let n = this.seasonOf(f).id === 'spring' ? 2 : 1; n > 0; n--) {
      const free = [];
      for (let y = f.y - r; y < f.y + h + r; y++) for (let x = f.x - r; x < f.x + w + r; x++)
        if (landAt(x, y) === land && !this.shut(x, y) && !this.figureAt(x, y) && this.isAvailable(x, y)) free.push([x, y]);
      if (free.length) {
        const [x, y] = free[Math.floor(this.random() * free.length)], p = { type: type(f), x, y, level: 1, grown: true };
        p.life = this.maxLife(p); this.figures.push(p); out.push(p);
      } else {
        const p = this.around(f, r).filter(tends).sort((a, b) => a.level - b.level || a.life - b.life).find(p => tend(this, f, p));
        if (p) out.push(p);
      }
    }
    return out;
  }
  wear(f, amount) { const max = this.maxLife(f); f.life = Math.min(max, Math.max(0, Math.round((Math.min(f.life, max) - amount) * 10) / 10)); }
  /** How tall wheat grows where it stands: { level, mill: the level of the best one, 0 without any, pond: the level of the best water, seed: 1 when a good farm helps, sprayed: whether its best water is a sprinkler }. */
  fieldOf(f) { return this.batch(() => this.#fieldOf(f)); }
  #fieldOf(f) {
    const { mill, farms } = this.once('fields', () => ({ mill: Math.max(0, ...this.figures.filter(o => o.type === 'Mill').map(o => o.level)), farms: this.figures.filter(o => o.type === 'Farm' && o.level > 2) }));
    const pond = this.#waters().at.get(tileKey(f.x, f.y))?.pond ?? 0, seed = farms.some(o => within(o, f, TYPES.Farm.reach(o))) ? 1 : 0;
    const sprayed = pond === 1 && this.figures.some(o => o.type === 'Sprinkler' && this.sprays(o) && within(o, f, SPRAY));
    return { level: Math.min(TYPES.Wheat.cost.length, Math.min(Math.max(1, mill), 1 + pond) + seed), mill, pond, seed, sprayed };
  }
  /** Lives a plant loses to the weather of the day, besides growing old: thirst where no water is, soaking beside water, gales for young plants without a wall near. */
  #harm(f, dry) {
    const w = this.weatherHere(f), e = EFFECTS[w.id];
    if (!e || !w.k) return 0;
    const k = w.k * this.shield;
    let loss = dry && e.thirst ? e.thirst * k : 0;
    if (e.soak && this.canalMask(f.x, f.y)) loss += e.soak * k;
    if (e.gale && f.level < 4 && !this.around(f, 2).some(o => o.type === 'Wall' || o.type === 'Watchtower')) loss += e.gale * k;
    return loss;
  }
  /** One night of ageing and harvesting. helped: extra lives from people doing chores. Returns the wheat that grew or shrank.
   *  told: a Map to fill with what takes life from each plant: { loss: lives a night, by: the mills and sawmills, healed: by water }. */
  age(helped = new Map(), told = new Map()) {
    const grown = new Set();
    this.batch(() => {
      const { at } = this.#waters();
      // Levels change what waters and shades nothing, so one look at the water is enough for the night.
      for (const f of this.figures) {
        const t = TYPES[f.type], water = t.maxLife && at.get(tileKey(f.x, f.y));
        if (t.selfGrows && this.seasonOf(f).id !== 'winter') {
          const { level } = this.fieldOf(f);
          if (level !== f.level) { f.level = level; grown.add(f); }
        }
        if (t.maxLife && !t.perennial) {
          const dry = !(helped.has(f) || this.watered(f)), loss = (dry ? 0.2 : 0) + this.#harm(f, dry) - (water?.heals ? 1 : 0) - (helped.get(f) ?? 0);
          this.wear(f, loss); told.set(f, { loss, by: [], healed: Boolean(water?.heals) });
        }
      }
      for (const f of this.figures) if (TYPES[f.type].harvests && !this.deserted(f) && !took(f, f.type === 'Mill' ? 'sow' : 'care')) {
        const weakest = this.uses(f).filter(p => TYPES[f.type].harvests(p) && alive(p)).sort((a, b) => a.life - b.life)[0];
        if (weakest) { this.wear(weakest, 1); const w = told.get(weakest); if (w) { w.loss++; w.by.push(f); } }
      }
    });
    return grown;
  }
  /** One night for everything that grows. Returns the figures whose look changed. */
  growPlants(helped) {
    const grown = this.age(helped);
    for (const f of this.figures.filter(f => TYPES[f.type].sows)) for (const p of this.sow(f)) grown.add(p);
    return [...grown];
  }
  /** Takes away plants that ran out of life, and returns them. */
  clearDead() {
    const died = this.figures.filter(f => TYPES[f.type].maxLife && !alive(f));
    if (died.length) this.figures = this.figures.filter(f => alive(f) || !TYPES[f.type].maxLife);
    return died;
  }
}
