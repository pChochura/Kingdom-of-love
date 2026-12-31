// The tables that set the pace of a kingdom: love, seasons, difficulties, ranks, goods people like, voyages and chores.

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
export const SOLDIER_COST = 40, SOLDIER_UPKEEP = 2;
/** The kinds of goods a market counts: up to VARIETY of them squared, and STEP for every one above that, so that a long list does not make a market a gold mine. */
export const VARIETY = 7, STEP = 8;
export const variety = (kinds, stalls = false) => (Math.min(kinds, VARIETY) + stalls) ** 2 + STEP * Math.max(0, kinds - VARIETY);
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
/** What one kingdom in a save can hold at most: more than there are tiles on all land. */
export const MOST_FIGURES = 5000;
