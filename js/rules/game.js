// The player's kingdom: ranks, wishes, goals, voyages, visitors, chores and festivals on top of what every kingdom can do.
// It is one class in parts, each built on the one before, see the files in game/. Here is how a kingdom begins, and how it is saved and read.
// The parts ask each other through `this`; a name that begins with _ is for them only. Everybody else imports from this file.
import { readLoan } from './bank.js';
import { readClock } from './clock.js';
import { Editions } from './game/editions.js';
import { VISITORS } from './game/visitors.js';
import { readGuide } from './guide.js';
import { BUILDABLE, CHORES, DEEDS, DIFFICULTIES, GOODS, ISLANDS, LANDS, MOST_FIGURES, RANKS, TYPES, VOYAGES, WEDDING, atShore, goodBuild, goodGround, goodRoom, landAt, tilesOf } from './kingdom.js';
import { readWorks } from './land/filling.js';
import { goodFinds } from './land/finds.js';
import { apart, groundNow, islandsNow, startNow, useStart } from './land/lands.js';
import { SEA_MOST, readSea } from './land/offers.js';
import { goodBall, goodGuest } from './mega.js';
import { readNeeds } from './needs.js';
import { purseOf, readOld } from './old.js';
import { JOURNEY_TIME, freshReign, give, readReign } from './reign.js';
import { Rivals } from './rivals.js';
import { Storm } from './storm.js';
import { readTax } from './tax.js';
import { goodWonder } from './wonders.js';
export * from './kingdom.js';

export class Game extends Editions {
  /**
   * start: the map, see lands.js; a saved kingdom has its own. From here on the rules go by that map, but a scene is built for one map only (islands of the open sea may come and go in it): whoever just wants
   * to look at a kingdom with another map uses Game.check, or apart() from lands.js. old: the kingdom left behind, see old.js; it goes with a start that has a land for it.
   */
  constructor(saved, seed = Date.now() % 2147483646 + 1, difficulty = 'normal', start = startNow(), old = undefined) {
    useStart(saved ? saved.start : start, saved?.islands, saved?.ground);
    super(LANDS.filter(l => !l.rival && !l.old).map(l => l.name), seed);
    this.start = startNow(); this.islands = islandsNow(); // islands of the open sea, see addIsland
    this.ground = groundNow(); // land that was created, see filling.js: what there is, and
    this.works = []; // what was ordered for the morning: [{ x, y, land, paid }]
    this.old = readOld(saved ? saved.old : old); // never changes
    if (Boolean(this.start?.old) !== Boolean(this.old)) throw new Error('Unreadable save');
    if (!Object.hasOwn(DIFFICULTIES, difficulty)) throw new Error('Unknown difficulty');
    this.version = 2; this.edition = 6; this.difficulty = difficulty; // edition: which rules the kingdom was last played by, see refit
    this.money = 90; this.lowest = 0; // lowest: what this night may bring the money down to, see earn
    this.tax = null; // yearly taxes after the wedding, see tax.js
    this.loan = null; // what the bank lent, see bank.js
    this.rank = 0; this.wish = null; this.nextWishDay = 3;
    this.voyages = []; this.voyagesDone = 0; this.done = []; // ships at sea, trips finished, ids of deeds
    this.chorePriority = Object.keys(CHORES);
    this.guest = null; this.nextVisitDay = 5; this.lastGuest = ''; // guest: { id, until, n, good? }, see visitor
    this.boosts = []; // what visitors left behind: { from, until, love?, income?, upgrades?, good?, money? }
    this.festival = null; this.nextFestivalDay = 1; this.gamesDay = undefined; // gamesDay: when a Colosseum held its last games
    this.ball = undefined; // the last winter ball of an ice palace: { day, power }
    this.cellar = 0; // units of food in all ice cellars together
    this.wonder = undefined; // the type of the wonder the player follows, see wonders.js
    this.goal = null; // what the player saves up for: { kind: 'upgrade', type, x, y, level } | { kind: 'build', type, owned }, see saving
    this.weddingDays = 0; // nights that counted, see wedding
    this.needs = {}; this.fed = 1; this.feast = { nights: 0, last: 0 }; // from which day on a good counts, share of the people who ate last night, nights in a row with full bars; see needs.js
    this.since = undefined; // how the kingdom stood when the year began, see _mark
    this.reign = freshReign(); // royal wishes and keepsakes, see reign.js
    this.guide = null; // who shows a new player around, see guide.js
    this.replant = false; // whether gardeners put back what withers
    this.climateSeed = saved ? null : seed; // the years and the weather come from this, see weather.js; saves from before have none and no weather
    this.storm = null; // the conquest of Stormwatch from the day it is seen, see storm.js
    this.clock = null; // the season that the Season Clock holds, see clock.js
    this.sea = null; // islands for sale and those on their way, once the open sea has begun: { offers, coming, told }, see offers.js
    if (saved) this.#load(saved);
    else {
      this.figures.push({ type: 'Monument', x: 7, y: 7, level: 1 });
      if (this.old) { this.money += purseOf(this.old.people); this.reign = give(this.reign, this.old.gift); }
    }
    this.rivals = new Rivals(this, saved?.rivals); // also decides who holds which land
    this._sightStormwatch();
    if (saved && !this.homeLost && !this.figures.every(f => this.lands.includes(landAt(f.x, f.y).name))) throw new Error('Unreadable save');
    if (saved && !this._standsWell()) throw new Error('Unreadable save');
    if (saved && !(saved.edition >= 4)) this._rehouse(saved.edition >= 3);
    if (saved && !(saved.edition >= 2)) this._refit();
    if (saved && !(saved.edition >= 5)) this._hireCrews();
    if (saved && !(saved.edition >= 6)) this._beginBars();
    this.recount();
    this.since ??= this._mark(); // older saves: the year is told from today on
    this._fillSea();
  }
  /** Reads a save against its own map and comes back to the present one. Throws when it cannot be read. */
  static check(saved) { return apart(() => new Game(saved)); }

  toJSON() {
    const { version, edition, difficulty, day, money, love, figures, soldiers, rank, wish, nextWishDay, seed, voyages, voyagesDone, done, chorePriority, guest, nextVisitDay, lastGuest, boosts, festival, nextFestivalDay, weddingDays, replant, goal, since, reign, rivals, start, islands, old, guide, sea, finds, gamesDay, ball, cellar, storm, clock, tax, loan, climateSeed, wonder, ground, works, needs, fed, feast } = this;
    return { version, edition, ...(start && { start }), ...(islands.length && { islands }), ...(Object.keys(ground).length && { ground }), ...(works.length && { works }), ...(old && { old }), ...(guide && { guide }), difficulty, day, money, love, figures, soldiers, rank, wish, nextWishDay, seed, voyages, voyagesDone, done, chorePriority, guest, nextVisitDay, lastGuest, boosts, festival, nextFestivalDay, ...(gamesDay && { gamesDay }), ...(ball && { ball }), ...(cellar && { cellar }), weddingDays, ...(this.hasBars && { needs, fed, feast }), replant, goal, since, reign, rivals, ...(sea && { sea }), ...(finds.length && { finds }), ...(storm && { storm }), ...(clock && { clock }), ...(tax && { tax }), ...(loan && { loan }), ...(wonder && { wonder }), ...(climateSeed !== null && { climate: climateSeed }) };
  }
  // Saves come from browser storage, so nothing in them is trusted: everything is checked, and only what is known is taken over.
  #load(s) {
    const ok = test => { if (!test) throw new Error('Unreadable save'); };
    const int = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi, num = (n, lo, hi) => Number.isFinite(n) && n >= lo && n <= hi, day = n => int(n, 1, 1e9);
    const list = (a, most) => Array.isArray(a) && a.length <= most, take = (o, keys) => Object.fromEntries(keys.filter(k => o[k] !== undefined).map(k => [k, o[k]]));
    ok(s && s.version === 2 && typeof s.difficulty === 'string' && Object.hasOwn(DIFFICULTIES, s.difficulty));
    ok(day(s.day) && num(s.money, s.tax ? -1e15 : 0, 1e15) && num(s.love, 0, 100) && int(s.rank, 0, RANKS.length - 1) && day(s.nextWishDay) && int(s.seed, 1, 2147483646) && int(s.soldiers, 0, 1e5));
    ok(list(s.figures, MOST_FIGURES) && s.figures.length);
    ok(s.islands?.some(l => l.kind === 'storm') ? s.storm : s.storm === undefined);
    Object.assign(this, take(s, ['difficulty', 'day', 'soldiers'])); // what follows is checked against these
    if (s.storm) this.storm = new Storm(this, s.storm);
    const { storm } = this, held = s.storm?.held ?? [], used = new Set(), once = key => !used.has(key) && Boolean(used.add(key));
    for (const f of [...s.figures, ...held]) {
      ok(f && typeof f.type === 'string' && Object.hasOwn(TYPES, f.type) && Number.isInteger(f.x) && Number.isInteger(f.y));
      const t = TYPES[f.type], l = landAt(f.x, f.y);
      ok(l && goodBuild(f) && tilesOf(f).every(([x, y]) => once(`${x},${y}${t.onTop ? ' top' : ''}`)) && !t.lays && int(f.level, 1, f.type === 'Road' ? 3 : t.cost.length) && (!t.shore || atShore(f) || f.type === 'Landing') && goodGround(f, l) && (!t.unique || once(`${f.type} ${l.name}`)) && (!t.mega || once(`mega ${l.name}`)));
      ok(f.type !== 'Landing' || l.landing?.x === f.x && l.landing.y === f.y);
      ok((!t.maxLife || num(f.life, 0, t.maxLife(f))) && (f.paid === undefined || num(f.paid, 0, 1e15)) && (f.grown === undefined || f.grown === true) && goodRoom(f) && (f.look === undefined || t.project && int(f.look, 1, 999)) && (f.first === undefined || f.first === true && Boolean(t.jobs)) && (f.lodgers === undefined || t.cap && int(f.lodgers, 1, 1000)) && (f.path === undefined || t.paths?.some(p => p.id === f.path)));
      ok(!t.military || DIFFICULTIES[s.difficulty].raids);
      ok(l.kind !== 'storm' && !held.includes(f) || storm?.fits(f, held.includes(f)));
      ok(!t.mega || t.land !== 'storm' || storm?.won);
    }
    ok(!storm?.step || s.figures.some(f => f.type === 'Landing' && landAt(f.x, f.y).kind === 'storm'));
    ok(s.figures.every(f => !TYPES[f.type].size || tilesOf(f).every(([x, y]) => !used.has(`${x},${y} top`)))); // nothing waters a large building
    const w = s.wish;
    ok(w === null || w && ['build', 'grow', 'love'].includes(w.kind) && int(w.target, 0, 1e6) && day(w.until) && num(w.money, 0, 1e12) && num(w.love, 0, 100) && (w.kind !== 'build' || BUILDABLE.includes(w.type) && int(w.count, 1, 9)));
    ok(list(s.voyages, 100) && s.voyages.every(v => v && typeof v.kind === 'string' && Object.hasOwn(VOYAGES, v.kind) && day(v.until) && num(v.money, 0, 1e9) && num(v.love, 0, 100) && typeof v.again === 'boolean' && (v.kind === 'settle' ? ISLANDS.some(l => l.name === v.land && l.kind !== 'storm') && num(v.cost, 0, 1e6) : v.land === undefined) && (v.kind === 'journey' ? num(v.left, 0, JOURNEY_TIME) && (v.seen === null || num(v.seen, 0, 1e16)) : v.left === undefined && v.seen === undefined)) && ['journey', 'friends'].every(k => s.voyages.filter(v => v.kind === k).length < 2) && (this.old || s.voyages.every(v => v.kind !== 'friends')));
    ok(int(s.voyagesDone, 0, 1e9) && list(s.done, 100) && new Set(s.done).size === s.done.length && s.done.every(id => DEEDS.some(d => d.id === id)));
    ok(this.setChorePriority(s.chorePriority));
    const g = s.guest;
    ok(g === null || g && VISITORS.some(v => v.id === g.id) && day(g.until) && num(g.n, 0, 1e9) && (g.id === 'merchant' ? GOODS.includes(g.good) : g.good === undefined));
    ok(day(s.nextVisitDay) && (s.lastGuest === '' || VISITORS.some(v => v.id === s.lastGuest)));
    ok(list(s.boosts, 50) && s.boosts.every(b => b && VISITORS.some(v => v.id === b.from) && day(b.until) && (b.good === undefined || GOODS.includes(b.good)) && [[b.love, 10], [b.income, 1], [b.upgrades, 0.5], [b.money, 1e9]].every(([n, most]) => n === undefined || num(n, 0, most))));
    ok(s.festival === null || s.festival && day(s.festival.until) && num(s.festival.love, 0, 1000) && num(s.festival.income, 0, 1) && (s.festival.games === undefined || s.festival.games === true) && (s.festival.feast === undefined || s.festival.feast === true && !s.festival.games && !s.festival.ball));
    ok(s.gamesDay === undefined || int(s.gamesDay, 1, s.day));
    ok(s.ball === undefined || goodBall(s.ball, s.day, this.yearDays, year => this.seasonsOf(year).at(-1).days));
    ok(!s.festival || s.festival.ball === undefined || s.festival.ball === true && s.ball && !s.festival.games && s.festival.income === 0);
    ok(goodGuest(s.festival, s.day, Boolean(this.storm?.won)));
    ok(s.cellar === undefined || int(s.cellar, 1, s.figures.reduce((n, f) => n + (TYPES[f.type].holds?.[f.level - 1] ?? 0), 0)));
    ok(s.climate === undefined || int(s.climate, 1, 2147483646)); this.climateSeed = s.climate ?? null;
    ok(s.weddingDays === undefined || int(s.weddingDays, 0, WEDDING.goal)); // older saves know no wedding
    ok(day(s.nextFestivalDay) && (s.replant === undefined || typeof s.replant === 'boolean')); // older saves know no gardeners
    const bars = readNeeds(s); // nor bars for food, comfort and luxury
    const guide = readGuide(s.guide); // nor a matchmaker who shows them around
    const reign = readReign(s.reign); // nor royal wishes
    ok(RANKS[s.rank].win || !reign.year && !reign.wish);
    ok(s.figures.every(f => !TYPES[f.type].keepsake || s.figures.filter(o => o.type === f.type).length <= (reign.keepsakes[f.type] ?? 0)));
    const a = s.goal ?? null; // nor savings
    ok(a === null || typeof a.type === 'string' && Object.hasOwn(TYPES, a.type) && (a.kind === 'build' ? BUILDABLE.includes(a.type) && int(a.owned, 0, MOST_FIGURES) && (a.land === undefined || LANDS.some(l => l.shape && l.name === a.land)) : a.kind === 'upgrade' && s.figures.some(f => f.type === a.type && f.x === a.x && f.y === a.y && f.level === a.level)));

    ok(s.finds === undefined || goodFinds(s.finds)); // nor the open sea
    const last = RANKS.findIndex(r => r.wedding), open = s.rank >= last || s.weddingDays >= WEDDING.goal, sea = s.sea === undefined ? null : open && readSea(s.sea, this.openIslands);
    ok(s.sea === undefined || sea); ok(this.openIslands <= SEA_MOST);
    const works = readWorks(s.works); ok(works && (open || !works.length && !s.ground)); this.works = works;
    const tax = readTax(s.tax, this); ok(!tax || open); // nor taxes
    const loan = readLoan(s.loan); // nor banks
    ok(goodWonder(s.wonder) && (!s.wonder || open)); // nor wonders
    const y = s.since; // nor what a year began with
    ok(y === undefined || y && int(y.day, 1, s.day) && int(y.people, 0, 1e6) && num(y.money, s.tax ? -1e15 : 0, 1e15) && num(y.love, 0, 100) && int(y.rank, 0, RANKS.length - 1) && int(y.done, 0, s.done.length)
      && [y.islands, y.won].every(a => list(a, 50) && a.every(n => typeof n === 'string' && n.length < 50)));

    Object.assign(this, take(s, ['difficulty', 'day', 'money', 'love', 'rank', 'nextWishDay', 'seed', 'soldiers', 'voyagesDone', 'nextVisitDay', 'lastGuest', 'nextFestivalDay', 'gamesDay', 'weddingDays', 'replant']));
    // Up to 1.0.2 a raid could take a building below level 4 and leave its path: such a path is dropped, so that the save opens.
    const figure = f => take(f, ['type', 'x', 'y', 'level', 'life', 'grown', 'paid', ...f.level > 3 ? ['path'] : [], 'room', 'lodgers', 'turned', 'stage', 'days', 'paused', 'look', 'first']);
    this.figures = s.figures.map(figure);
    if (storm) { storm.held = held.map(figure); ok(open); }
    this.clock = readClock(s.clock, this.year, Boolean(storm?.won));
    this.ball = s.ball && take(s.ball, ['day', 'power']); this.cellar = s.cellar ?? 0;
    Object.assign(this, bars); this.reign = reign; this.guide = guide; this.sea = sea; this.tax = tax; this.loan = loan; this.wonder = s.wonder; this.finds = [...s.finds ?? []];
    this.goal = a && take(a, ['kind', 'type', 'x', 'y', 'level', 'owned', 'land']);
    this.since = y && take(y, ['day', 'people', 'money', 'love', 'rank', 'done', 'islands', 'won']);
    this.wish = w && take(w, ['kind', 'type', 'count', 'target', 'until', 'money', 'love']);
    this.voyages = s.voyages.map(v => take(v, ['kind', 'until', 'money', 'love', 'again', 'land', 'cost', 'left', 'seen'])); this.done = [...s.done];
    this.guest = g && take(g, ['id', 'until', 'n', 'good']);
    this.boosts = s.boosts.map(b => take(b, ['from', 'until', 'love', 'income', 'upgrades', 'good', 'money']));
    this.festival = s.festival && take(s.festival, ['until', 'love', 'income', 'games', 'ball', 'queen', 'feast']);
  }
}
