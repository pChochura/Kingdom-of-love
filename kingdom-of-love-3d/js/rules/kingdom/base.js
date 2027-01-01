// The first part of every kingdom, see kingdom.js: what it consists of, its calendar and weather, and looking things up on the map.
import { tx } from '../../language/lang.js';
import { LASTING, MOODS, RANKS, SEASONS } from './balance.js';
import { baseDays } from './goals.js';
import { FROZEN, atShore, freezes, hasPlain, placesFor, soilAt, soilSuits, suits } from './kinds.js';
import { HOSE, TYPES, at, landUnder, lookAhead, spanOf, tileKey, tilesOf, took } from './types.js';
import { ALWAYS, ISLANDS, LANDS, landAt } from '../land/lands.js';
import { Climate, EFFECTS, FAIR, earnsWith } from '../weather.js';

export class Base {
  _index = null; // figures by tile, see figureAt
  _memo = null; // answers that hold while nothing changes, see once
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
  _inSeason(f) {
    const land = soilAt(f.x, f.y), more = (TYPES[f.type].season?.[this.seasonAt(land).id] ?? 1) - 1;
    return 1 + (more && this.heldSeason(land) ? more * LASTING : more);
  }

  // ---- looking things up. Others may change `figures` too, so the index checks that it still fits.
  _tiles() {
    const list = this.figures, i = this._index;
    if (i && i.list === list && i.length === list.length && i.last === list[list.length - 1]) return i.map;
    const map = new Map();
    for (const f of list) { const t = TYPES[f.type]; if (t.size) for (const [x, y] of tilesOf(f)) map.set(tileKey(x, y), f); else if (!t.onTop) map.set(tileKey(f.x, f.y), f); }
    this._index = { list, length: list.length, last: list[list.length - 1], map };
    return map;
  }
  /** Within batch() the answer to a question is worked out once. Nothing may change meanwhile. Asked outside of one, a question is a batch of its own: what it asks in turn can be dear, such as the way of all goods. */
  once(key, work) {
    if (!this._memo) return this._fresh(work);
    if (!this._memo.has(key)) this._memo.set(key, work());
    return this._memo.get(key);
  }
  batch(work) { return this._memo ? work() : this._fresh(work); }
  /** A long search in steps, each of which knows what the earlier ones found out, so that the picture can move in between. Start it again when anything changes. */
  *inSteps(search) {
    for (const known = new Map(); ;) {
      const before = this._memo; let step;
      this._memo = known;
      try { step = search.next(); } finally { this._memo = before; }
      if (step.done) return step.value;
      yield;
    }
  }
  _fresh(work, known = []) {
    const before = this._memo;
    this._memo = new Map(known);
    try { return work(); } finally { this._memo = before; }
  }
  /** What stands on a tile: a large building on each of its tiles. */
  figureAt(x, y) { return this._tiles().get(tileKey(x, y)); }
  /** The sprinkler on a tile, on top of whatever figureAt() finds there. */
  sprinklerAt(x, y) { return this.figures.find(f => f.type === 'Sprinkler' && f.x === x && f.y === y); }
  /** What a new figure of a type would meet on a tile. */
  _under(type, x, y) { return TYPES[type]?.onTop ? this.sprinklerAt(x, y) : this.figureAt(x, y); }
  /** Everything it would meet there, on all of its tiles. */
  _allUnder(f) {
    if (!TYPES[f.type]?.size) { const there = this._under(f.type, f.x, f.y); return there ? [there] : []; }
    return [...new Set(tilesOf(f).map(([x, y]) => this.figureAt(x, y)).filter(Boolean))];
  }
  /** Every other figure up to r tiles away. */
  around(f, r) {
    const map = this._tiles(), out = [], [w, h] = spanOf(f);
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
    if (freezes(type, land) && !hasPlain(land)) return FROZEN(land);
    if (!freezes(type, land) && !suits(type, land)) return t.land ? tx`This only works on ${placesFor(type).join(', ')}.` : 'This only stands on an island of the open sea.';
    if (t.mega && land.kind === 'storm' && t.land !== 'storm') return tx`Only one wonder belongs on ${land.name}, and it is not this one.`; // there is no second island for the one that does
    if (t.mega && this.figures.some(f => TYPES[f.type].mega && landAt(f.x, f.y) === land)) return tx`${land.name} already has a mega structure.`;
    if (t.unique && this.figures.some(f => f.type === type && landAt(f.x, f.y) === land)) return tx`${land.name} already has one.`;
    if (t.single && this.figures.some(f => f.type === type)) return 'Your kingdom already has one.';
    return '';
  }
  /** Why a figure cannot go here; '' when it can. What a nursery or farm grew makes way. turned: a large building the other way round; x, y is its first tile either way. */
  obstacle(type, x, y, turned) {
    const t = TYPES[type], tiles = tilesOf({ type, x, y, turned }), l = landUnder(tiles), there = this._under(type, x, y);
    if (!l) return 'There is only water here.';
    if (this.#closed(l)) return this.#closed(l);
    if (this.shut(x, y)) return this.shut(x, y);
    const unfit = t ? this.unfit(type, l) : '';
    if (unfit) return unfit; // first of all: no other tile of this land would do
    if (t?.size) for (const at of tiles) { const taken = this.#taken(at, l); if (taken) return taken; } // before the soil: water has none
    if (t && !soilSuits({ type, x, y, turned })) return t.land ? 'This only works inside the border around the island.' : FROZEN(l);
    if (t?.lays && there?.type === 'Road') { if (there.level >= t.lays) return 'This road is as good already.'; } // a better road goes over a worse one
    else if (there && !there.grown && there.type !== t?.on) return 'Something already stands here.';
    if (t?.onTop && TYPES[this.figureAt(x, y)?.type]?.size) return 'Something already stands here.';
    if (t?.onTop && !this._nearWater(x, y)) return tx`No water within ${HOSE} tiles. Start nearer to the sea, a well, a pond or another sprinkler.`;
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
}
