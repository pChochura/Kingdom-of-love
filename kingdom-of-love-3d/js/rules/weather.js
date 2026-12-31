// The calendar of the years and the weather in them. Everything here is a pure function of the climate seed of a kingdom:
// the same seed always gives the same years, and nothing takes from the dice of the game (game.random), so older saves play on as they did.
import { tx } from '../language/lang.js';

/** How hard a spell is: 1 mild, 2 usual, 3 harsh. What it does is multiplied by SEVERITY[severity]. */
export const SEVERITY = [0, 0.6, 1, 1.5];
export const SEVERITY_NAMES = ['', 'Mild', 'Usual', 'Harsh'];
/** The most a season can be longer or shorter than the map says. The year as a whole stays as long as it was. */
export const SEASON_SWING = 3;
/** A spell of this weather is as long as one of these numbers of days. */
const SPELL = { rain: [2, 4], dry: [3, 4], wind: [2, 3], drought: [3, 5], flood: [2, 3], cold: [3, 5], heat: [3, 4], storm: [1, 2] };

/**
 * rank: the first rank that knows it, the spells before that are fair days. seasons: where it comes. weight: how often.
 * good: whether it is no trouble at all. gentle: what even a peaceful kingdom sees.
 */
export const WEATHER = {
  fair: { name: 'Fair', rank: 0, seasons: [], weight: 0, good: true, gentle: true, text: 'A quiet day. Nothing changes.', tip: '' },
  rain: { name: 'Rain', rank: 0, seasons: ['spring', 'autumn'], weight: 3, good: true, gentle: true, text: 'Rain waters every plant, so none grows old. Mills earn more. Bees stay at home.', tip: 'A good day for planting. Mills profit.' },
  dry: { name: 'Dry spell', rank: 0, seasons: ['summer'], weight: 3, text: 'Plants that no water reaches grow old twice as fast.', tip: 'A well, a pond or a sprinkler keeps plants alive. People who tend plants help too.' },
  wind: { name: 'Wind', rank: 1, seasons: ['spring', 'autumn', 'winter'], weight: 2, gentle: true, text: 'Mills turn faster. Bees and boats stay at home.', tip: 'Mills profit; fisheries and apiaries earn less.' },
  drought: { name: 'Drought', rank: 2, seasons: ['summer'], weight: 2, text: 'Plants without water wither fast. Mills, farms and bees earn less, and flour and cheese come in smaller amounts. Vineyards love it.', tip: 'Ponds and canals with water keep fields and mills going.' },
  cold: { name: 'Cold snap', rank: 2, seasons: ['winter'], weight: 3, text: 'Every home that is not warmed by a full granary costs more love. Sawmills and weavers earn more, fisheries less.', tip: 'Timber in stock and a granary of level 8 keep people warm.' },
  flood: { name: 'Heavy rain', rank: 2, seasons: ['spring', 'autumn'], weight: 2, text: 'Plants beside canals and ponds drown. Sawmills, quarries and carpenters work slower. Other plants are watered.', tip: 'Keep plants a tile away from the water.' },
  heat: { name: 'Heat wave', rank: 3, seasons: ['summer'], weight: 2, text: 'Plants without water wither. Homes without green around them cost more love. Inns and vineyards earn more.', tip: 'Trees and ponds beside the homes give shade.' },
  storm: { name: 'Storm', rank: 3, seasons: ['spring', 'autumn', 'winter'], weight: 2, text: 'Young plants break, houses need repairs, and fisheries, pearleries and mills stand still. Far voyages that are out meet it.', tip: 'Walls shelter plants. Thick walls of level 7 need no repair. A lighthouse takes the sting out of a mild storm.' },
};
export const WEATHER_IDS = Object.keys(WEATHER);
export const FAIR = Object.freeze({ id: 'fair', severity: 0, day: 1, length: 1, k: 0 });

/**
 * What each weather does to the earnings of a figure type (income, as a factor at usual severity) and to plants.
 * thirst: lives a plant loses a night where no water is. gale: lives young plants lose. soak: lives plants beside water lose.
 * waters: all plants count as watered. chill: share of love more that every home that is not warm costs. swelter: the same for homes without green around.
 * repair: dollars for every house below level 7, a night.
 */
export const EFFECTS = {
  rain: { waters: true, income: { Mill: 1.12, Apiary: 0.5, Fishery: 0.9 } },
  dry: { thirst: 0.25 },
  wind: { income: { Mill: 1.2, Apiary: 0.7, Fishery: 0.85 } },
  drought: { thirst: 0.5, income: { all: 0.93, Mill: 0.7, Farm: 0.8, Apiary: 0.75, Vineyard: 1.15 } },
  flood: { waters: true, soak: 0.5, income: { all: 0.94, Sawmill: 0.65, Quarry: 0.55, Carpenter: 0.75, Mill: 1.1 } },
  cold: { chill: 0.08, income: { all: 0.95, Weaver: 1.2, Sawmill: 1.1, Fishery: 0.65 } },
  heat: { thirst: 0.4, swelter: 0.06, income: { all: 0.94, Inn: 1.3, Vineyard: 1.2, Mill: 0.85 } },
  storm: { gale: 0.8, repair: 2, income: { all: 0.88, Fishery: 0.35, Pearlery: 0.4, Mill: 0.45 } },
};

// ---- the dice. A small generator that every call starts anew from its own numbers.
function hash(...numbers) {
  let h = 2166136261;
  for (const n of numbers) { h ^= n >>> 0; h = Math.imul(h, 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15; }
  return h >>> 0;
}
function dice(...numbers) {
  let a = hash(...numbers);
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

/** The first year: a gentle one, the same for everybody, in which every early weather comes once. [season, first day of it, days, weather]. */
const FIRST_YEAR = [[0, 4, 3, 'rain'], [1, 3, 4, 'dry'], [2, 3, 3, 'wind'], [2, 8, 2, 'rain'], [3, 4, 4, 'cold'], [3, 1, 2, 'wind']];

/**
 * The years of one kingdom. seed: the climate seed, or null for a kingdom without weather, where every year is the one of the map.
 * base: the days of each season on this map, and the year is always as long as all of them.
 */
export class Climate {
  #lengths = new Map(); #spells = new Map();
  constructor(seed, base, ids = SEASON_IDS) { this.seed = seed ?? null; this.base = base; this.ids = ids; this.total = base.reduce((a, b) => a + b, 0); }

  /** The days of every season of a year. The first year has what the map says; after that each season is up to SEASON_SWING days longer or shorter, and together they stay as long. */
  lengths(year) {
    if (this.seed === null || year <= 1) return this.base;
    let out = this.#lengths.get(year);
    if (out) return out;
    const roll = dice(this.seed, year, 11), swing = this.base.map(() => Math.floor(roll() * (2 * SEASON_SWING + 1)) - SEASON_SWING);
    for (let sum = swing.reduce((a, b) => a + b, 0); sum !== 0;) {
      const i = Math.floor(roll() * swing.length), step = sum > 0 ? -1 : 1;
      if (Math.abs(swing[i] + step) <= SEASON_SWING) { swing[i] += step; sum += step; }
    }
    out = this.base.map((b, i) => b + swing[i]);
    this.#lengths.set(year, out);
    return out;
  }
  /** Where a day stands: { year, yearDay, index: of the season, day: in the season, days: of the season }. */
  at(day) {
    const year = Math.floor((day - 1) / this.total) + 1, lens = this.lengths(year);
    let rest = (day - 1) % this.total + 1;
    for (let i = 0; i < lens.length; i++) { if (rest <= lens[i]) return { year, yearDay: (day - 1) % this.total + 1, index: i, day: rest, days: lens[i] }; rest -= lens[i]; }
  }
  /** The first day of a season of a year, counted from the first day of the game. */
  startOf(year, index) { return (year - 1) * this.total + 1 + this.lengths(year).slice(0, index).reduce((a, b) => a + b, 0); }

  /** Every spell of a year, whatever the rank: [{ from, to, id, severity }], days counted from the first day of the game. */
  spells(year) {
    if (this.seed === null) return [];
    let out = this.#spells.get(year);
    if (out) return out;
    out = [];
    const lens = this.lengths(year);
    if (year === 1) {
      for (const [index, start, days, id] of FIRST_YEAR) {
        const from = this.startOf(1, index) + start - 1, to = Math.min(from + days - 1, this.startOf(1, index) + lens[index] - 1);
        if (start <= lens[index]) out.push({ from, to, id, severity: 1 });
      }
    } else {
      // Harder years come as the kingdom grows older: fewer mild spells and more harsh ones, up to a limit.
      const mild = Math.max(0.1, 0.4 - 0.04 * (year - 2)), harsh = Math.min(0.4, 0.06 * (year - 1));
      let last = '';
      for (let index = 0; index < lens.length; index++) {
        const roll = dice(this.seed, year, 100 + index), id = this.ids[index], first = this.startOf(year, index), days = lens[index];
        const count = 1 + (days >= 9 && roll() < 0.6 ? 1 : 0) + (days >= 12 && roll() < 0.3 ? 1 : 0), part = Math.floor(days / count);
        for (let n = 0; n < count; n++) {
          const options = WEATHER_IDS.filter(w => WEATHER[w].seasons.includes(id) && w !== last), total = options.reduce((s, w) => s + WEATHER[w].weight, 0);
          let pick = roll() * total, kind = options[options.length - 1];
          for (const w of options) { if ((pick -= WEATHER[w].weight) < 0) { kind = w; break; } }
          const [lo, hi] = SPELL[kind], length = Math.min(part - 1, lo + Math.floor(roll() * (hi - lo + 1))), offset = Math.floor(roll() * Math.max(1, part - length)), r = roll();
          if (length < 1) continue;
          const from = first + n * part + offset;
          out.push({ from, to: from + length - 1, id: kind, severity: r < mild ? 1 : r > 1 - harsh ? 3 : 2 });
          last = kind;
        }
      }
    }
    this.#spells.set(year, out);
    return out;
  }
  /**
   * The weather of a day for a kingdom of a rank. A weather its rank does not know yet is a fair day, and so is anything that is not gentle when gentle: true.
   * Returns { id, severity, day: in the spell, length: of the spell, k: how strongly it works with the difficulty }.
   */
  on(day, { rank = 0, gentle = false, feel = 1 } = {}) {
    if (this.seed === null) return FAIR;
    const year = Math.floor((day - 1) / this.total) + 1, s = this.spells(year).find(s => day >= s.from && day <= s.to);
    if (!s) return FAIR;
    const w = WEATHER[s.id];
    if (w.rank > rank || gentle && !w.gentle) return FAIR;
    return { id: s.id, severity: s.severity, day: day - s.from + 1, length: s.to - s.from + 1, k: SEVERITY[s.severity] * (gentle ? 0.6 : feel) };
  }
    /**
   * How strongly a weather works on an island, as a factor: 1 at home. Where an island is rich, stony or on a reef decides some; the rest is the seed of the kingdom,
   * which gives every other island one weather that is worse there and one that is milder. It never changes what lands.js makes of a seed.
   */
  landFactor(name, kind, id) {
    if (this.seed === null || !name || id === 'fair') return 1;
    const own = KIND_CLIMATE[kind]?.[id];
    if (own !== undefined) return own;
    const roll = dice(this.seed, hashText(name), 7), harmful = WEATHER_IDS.filter(w => w !== 'fair' && w !== 'rain');
    const worse = harmful[Math.floor(roll() * harmful.length)];
    let better = harmful[Math.floor(roll() * harmful.length)];
    if (better === worse) better = harmful[(harmful.indexOf(worse) + 1) % harmful.length];
    return id === worse ? 1.5 : id === better ? 0.5 : 1;
  }
  /** What is worse and what is milder on an island: { worse: [id], better: [id] }. */
  climateOf(name, kind) {
    const worse = [], better = [];
    for (const id of WEATHER_IDS) { const f = this.landFactor(name, kind, id); if (f > 1) worse.push(id); else if (f < 1) better.push(id); }
    return { worse, better };
  }
  /** The next days from day on, today included: [{ day, ...weather }]. */
  forecast(day, days, options) { return Array.from({ length: days }, (_, i) => ({ day: day + i, ...this.on(day + i, options) })); }
}
/**
 * How thick the mist of a morning is, 0 for none: about one morning in six, more often in autumn and after rain, never in wind, heat or drought. It is only for the eye.
 * now, before: the ids of the weather today and yesterday.
 */
export function morningMist(seed, day, season, now, before) {
  if (!['fair', 'rain', 'cold'].includes(now)) return 0;
  const roll = dice(seed ?? 0, day, 611), often = { spring: 0.14, summer: 0.07, autumn: 0.24, winter: 0.1 }[season] + (before === 'rain' || before === 'flood' ? 0.3 : 0);
  return roll() < often ? 0.7 + 0.3 * roll() : 0;
}
/** Where the kind of an island decides: deep soil keeps its water, rock catches the wind, a reef takes the storms, a volcano is hot and dry. */
const KIND_CLIMATE = { rich: { drought: 0.5, dry: 0.5, flood: 1.5 }, rock: { wind: 1.5, storm: 1.5, flood: 0.5 }, coral: { storm: 1.5, heat: 0.5 }, volcano: { heat: 1.5, drought: 1.5, cold: 0.5 } };
const hashText = text => { let h = 7; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619); return h >>> 0; };
const SEASON_IDS = ['spring', 'summer', 'autumn', 'winter'];

/** What a weather does to the earnings of one type of building: a factor, 1 when nothing. shield: how much of the harm a station has taken away. */
export function earnsWith(weather, type, shield = 1) {
  const income = EFFECTS[weather.id]?.income;
  if (!income || !weather.k) return 1;
  const one = m => m === undefined ? 1 : Math.max(0, 1 + (m - 1) * (m < 1 ? weather.k * shield : weather.k));
  return one(income[type]) * (type === 'Monument' ? 1 : one(income.all));
}

/** Buildings and plants that answer a weather, for the advice of the people. */
export const HELPS = {
  dry: ['Well', 'Pond', 'Sprinkler'], drought: ['Pond', 'Canal', 'Sprinkler', 'Well'], heat: ['Tree', 'Conifer', 'Pond'],
  cold: ['Sawmill', 'Granary', 'Conifer'], storm: ['Wall', 'Lighthouse', 'Watchtower', 'Station'], flood: ['Wall'],
  rain: ['Wheat', 'Mill'], wind: ['Mill'],
};

/** One line for the morning, and for the journal. */
export const describeWeather = w => w.id === 'fair' ? '' : tx`${WEATHER[w.id].name}: ${WEATHER[w.id].text}`;
