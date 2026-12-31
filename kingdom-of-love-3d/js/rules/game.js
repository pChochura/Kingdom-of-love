// The player's kingdom: ranks, wishes, goals, voyages, visitors, chores and festivals on top of what every kingdom can do.
import { near, glance, isSea, LANDS, ISLANDS, landAt, MOST_FIGURES, TYPES, WORTH, BUILDABLE, RANKS, GOODS, VOYAGES, SETTLE_COST, DEEDS, CHORES, COMFORTS, FOREIGN, WEDDING, DIFFICULTIES, VARIETY, oldRoom, goodRoom, labelOf, countOf, goodBuild, goodGround, suits, tilesOf, atShore, lack, signed, signedCash, signedLove, granaryGives, MOST_CHEER, fading, Kingdom } from './kingdom.js';
import { Rivals } from './rivals.js';
import { EFFECTS, WEATHER, SEVERITY_NAMES, HELPS } from './weather.js';
import { TILES, STANDS, useStart, startNow, islandsNow, groundNow, moreGround, massOf, placeIsland, placeStormwatch, apart } from './land/lands.js';
import { planGround, readyGround, readWorks, tilePrice, whyNoGround } from './land/filling.js';
import { SEA_MOST, fillOffers, fitsOn, priceOf, readSea } from './land/offers.js';
import { FINDS, goodFinds } from './land/finds.js';
import { Storm } from './storm.js';
import { lastingOf, clockOffer, setClock, readClock } from './clock.js';
import { JOURNEY_TIME, freshReign, openYear, choose as chooseRoyal, hear, night, beforeNight, nightsLeft, isGranted, grant, miss, give, leastOwned, treasure, describeReign, readReign } from './reign.js';
import { readOld, purseOf, giftOf, GIFT_DAY, GIFT_LOVE, FRIENDLY, FRIENDLY_LOVE } from './old.js';
import { sitesOf, buildOn, gamesOffer, busyWith, ballOffer, ballWarmth, goodBall, seaIsOpen, queenComes, queensDays, goodGuest } from './mega.js';
import { allStand, goodWonder, titleOf, wondersOf } from './wonders.js';
import { lendsOf, loanOf, mostOf, payoffOf, readLoan, sumsOf } from './bank.js';
import { startTax, closeYear, billOf, projectOf, readTax } from './tax.js';
import { STEPS, OVER, readGuide } from './guide.js';
import { NEW_DAYS, OLD_DAYS, SLOWEST, HUNGER, SINKS, FEAST, HOUSE_LEVELS, announce, groupOf, heldBack, maker, readNeeds } from './needs.js';
import { tx, tr } from '../language/lang.js';
export * from './kingdom.js';

const cash = n => `$${Math.round(n).toLocaleString('en-US')}`;
const some = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const upper = text => text[0].toUpperCase() + text.slice(1), lower = text => text[0].toLowerCase() + text.slice(1);
const soon = days => days <= 1 ? 'tonight' : days === 2 ? 'tomorrow night' : tx`in ${days} nights`;
/** Extra lives for the plants people look after. */
/** Love that chores bring the same night, a day's work on homes each. */
const cheerOf = chores => Math.min(MOST_CHEER, chores.reduce((n, { kind, figure }) => n + (kind === 'repair' ? figure.level / 5 : 0), 0));
const helpOf = chores => new Map(chores.flatMap(({ kind, figure }) => kind === 'water' ? [[figure, 1]] : kind === 'tend' ? [[figure, 2]] : []));
const pick = (g, list) => list[Math.floor(g.random() * list.length)];
/** Goods a merchant can have for sale: none that the player has never heard of. */
const CRAFTS = { Furniture: 'Carpenter', Cloth: 'Weaver', Cheese: 'ShepherdHut', Truffles: 'Walnut' };
const missing = g => GOODS.filter(good => !g.goods.includes(good) && (!CRAFTS[good] || g.unlocked(CRAFTS[good])));
const smallestHome = g => g.figures.filter(f => f.type === 'House' && f.level < TYPES.House.cost.length).sort((a, b) => a.level - b.level)[0];

// Who may come by. n: a day's income of the kingdom when they came; all sums are made from it, so what a choice says is what it does.
// cost, love, money: paid, given or taken at once. boost: something that lasts. needs: why it cannot be chosen. act: anything else.
const VISITORS = [
  {
    id: 'merchant', name: 'A travelling merchant', when: g => missing(g).length, text: v => tx`"I have a warehouse full of ${v.good.toLowerCase()}. Shall we do business?"`,
    choices: [
      { id: 'buy', label: v => tx`Buy ${v.good.toLowerCase()}`, cost: 1.5, says: v => tx`You have ${v.good.toLowerCase()} for 10 days: markets, ships and winter homes count it.`, boost: v => ({ days: 10, good: v.good }) },
      { id: 'sell', label: () => 'Sell your own goods', money: 1, love: -2, says: () => 'Your people miss them for a while.', needs: g => g.goods.length ? '' : 'You have no goods to sell.' },
      { id: 'pass', label: () => 'No, thank you' },
    ],
  },
  {
    id: 'royals', name: 'A royal couple', when: g => g.love >= 40, text: () => '"We heard so much about your kingdom. We would love to dine here!"',
    choices: [
      { id: 'feast', label: () => 'Hold a feast', cost: 2.5, love: 14 },
      { id: 'supper', label: () => 'Offer a simple supper', cost: 0.5, love: 4 },
      { id: 'pass', label: () => 'Send them on', love: -3, says: () => 'They take it badly.' },
    ],
  },
  {
    id: 'refugees', name: 'A family without a home', when: smallestHome, text: () => '"A storm took our house. May we stay?"',
    choices: [
      { id: 'home', label: () => 'Let them build onto a house', love: -4, says: () => 'Your smallest house grows by one level, at no cost. It gets crowded for a while.', needs: g => smallestHome(g) ? '' : 'No house has room to grow.', act: g => { smallestHome(g).level++; } },
      { id: 'help', label: () => 'Pay for their journey', cost: 0.8, love: 7 },
      { id: 'pass', label: () => 'Turn them away', love: -3 },
    ],
  },
  {
    id: 'bard', name: 'A bard', text: () => '"A song for a bed? Or a whole week of songs for a purse?"',
    choices: [
      { id: 'week', label: () => 'Pay for a week of songs', cost: 1, says: () => '3% love a day for 7 days.', boost: () => ({ days: 7, love: 3 }) },
      { id: 'song', label: () => 'One song for supper', love: 3 },
      { id: 'pass', label: () => 'We like it quiet' },
    ],
  },
  {
    id: 'gardener', name: 'An old gardener', text: () => '"My cart is full of saplings, and my hands still know their work."',
    choices: [
      { id: 'plant', label: () => 'Plant the saplings', cost: 0.5, says: () => '4 conifers on free tiles beside what you have. You can build over them.', act: g => g.plantSaplings(4) },
      { id: 'care', label: () => 'Look after our plants', cost: 0.2, says: () => 'Every plant is as good as new.', act: g => { for (const f of g.figures) if (TYPES[f.type].maxLife) f.life = g.maxLife(f); } },
      { id: 'pass', label: () => 'Wish them a good day' },
    ],
  },
  {
    id: 'sailors', name: 'Shipwrecked sailors', when: g => g.settled.length || g.count('Harbour') || g.count('Fishery'), text: () => '"Our ship is on the rocks! Help us mend it, and we will not forget it."',
    choices: [
      { id: 'mend', label: () => 'Mend their ship', cost: 1, says: v => tx`They come back in 8 days with ${cash(v.n * 2)}.`, boost: v => ({ days: 8, money: v.n * 2 }) },
      { id: 'host', label: () => 'Give them soup and blankets', cost: 0.2, love: 5 },
      { id: 'salvage', label: () => 'Keep what washed ashore', money: 1, love: -6 },
    ],
  },
  {
    id: 'teacher', name: 'An old teacher', text: () => '"I taught half the world to read and to reckon. Is there a class for me here?"',
    choices: [
      { id: 'hire', label: () => 'Open a school for 12 days', cost: 1, says: () => 'Everything earns 15% more for 12 days.', boost: () => ({ days: 12, income: 0.15 }) },
      { id: 'story', label: () => 'Ask for a story', love: 3 },
      { id: 'pass', label: () => 'Not today' },
    ],
  },
  {
    id: 'matchmaker', name: 'A matchmaker', text: () => '"So many shy hearts here! Give me one evening."',
    choices: [
      { id: 'ball', label: () => 'Hold a ball', cost: 1.5, love: 9 },
      { id: 'walk', label: () => 'Arrange a walk in the park', cost: 0.3, says: () => '1.5% love a day for 4 days.', boost: () => ({ days: 4, love: 1.5 }) },
      { id: 'pass', label: () => 'Love finds its own way' },
    ],
  },
  {
    id: 'architect', name: 'An architect', text: () => '"What a charming town. May I improve it a little?"',
    choices: [
      { id: 'hire', label: () => 'Hire the architect', cost: 0.8, says: () => 'Upgrades cost 20% less for 5 days.', boost: () => ({ days: 5, upgrades: 0.2 }) },
      { id: 'draw', label: () => 'Let them draw the town', love: 2 },
      { id: 'pass', label: () => 'We like it as it is' },
    ],
  },
  {
    id: 'gambler', name: 'A cheerful gambler', text: () => '"Heads you win, tails I win. An honest coin, I swear!"',
    choices: [
      { id: 'play', label: () => 'Toss the coin', cost: 1, says: v => tx`Half the time you win ${cash(v.n * 2.2)}, else your stake is gone.`, act: (g, v) => { const won = g.random() < 0.5; if (won) g.earn(Math.round(v.n * 2.2)); return won ? tx`You win ${cash(v.n * 2.2)}!` : 'Tails. The gambler wins.'; } },
      { id: 'watch', label: () => 'Only watch the tricks', love: 2 },
      { id: 'pass', label: () => 'Show them the road' },
    ],
  },
];
const VISIT_DAYS = 4;
const CARTLOAD = 8; // units a day of what a merchant sold

// What goods from abroad do: every unit of spices a day makes festivals that much stronger, every unit of iron upgrades that much cheaper. Beyond MOST_ABROAD units nothing is added.
const PLAYED = 0.05; // the same for every instrument made at home
const SPICED = 0.1, FORGED = 0.02, MOST_ABROAD = 5;
/** What the town of a rival gives a day of its own goods once it is the player's: always enough for the wedding, and more when it is large. */
const tribute = people => Math.max(3, Math.round(people / 20));

const FESTIVAL = { days: [4, 4, 6, 6], love: [0.08, 0.1, 0.12, 0.16], income: [0.1, 0.15, 0.2, 0.25], price: [3, 3, 3, 2], rest: 5 }; // love: for every inhabitant, price: in days of income
// Everything that can go wrong, the worst first. See troubleOf and troubles.
const CLOSER = 12; // how many promising ideas are looked at tile by tile, see glance()
const WORRIES = ['love', 'dying', 'raid', 'money', 'wish', 'goal', 'hunger', 'workers', 'cold', 'dry', 'worn', 'idle', 'visitor', 'ship'];
const FIELDWORK = ['Mill', 'Farm', 'Apiary', 'Vineyard'];

export class Game extends Kingdom {
  #events = [];
  #steps = []; // what undo() can take back: [{ kept, events, text }], the last one at the end
  #acting = false; // inside such a step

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
    this.since = undefined; // how the kingdom stood when the year began, see #mark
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
    this.#sightStormwatch();
    if (saved && !this.homeLost && !this.figures.every(f => this.lands.includes(landAt(f.x, f.y).name))) throw new Error('Unreadable save');
    if (saved && !this.#standsWell()) throw new Error('Unreadable save');
    if (saved && !(saved.edition >= 4)) this.#rehouse(saved.edition >= 3);
    if (saved && !(saved.edition >= 2)) this.#refit();
    if (saved && !(saved.edition >= 5)) this.#hireCrews();
    if (saved && !(saved.edition >= 6)) this.#beginBars();
    this.recount();
    this.since ??= this.#mark(); // older saves: the year is told from today on
    this.#fillSea();
  }
  /** How the kingdom stands: with this the end of the year compares it. */
  #mark() {
    return { day: this.day, people: this.population, money: Math.round(this.money), love: Math.round(this.love * 10) / 10, rank: this.rank, done: this.done.length, islands: this.settled.map(l => l.name), won: this.rivals.list.filter(r => r.status !== 'free').map(r => r.id) };
  }
  /** Reads a save against its own map and comes back to the present one. Throws when it cannot be read. */
  static check(saved) { return apart(() => new Game(saved)); }
  /**
   * Brings a kingdom from before edition 2 to the rules of today: its granaries lived on sawmills and mills, now they store grain. What love they lose
   * comes for ten more days, so there is time to connect mills and farms, and a granary may choose its way again, because both ways mean something else now.
   * The help is an ordinary boost, and the version stays the same: a copy of the game that does not know editions can still read the save.
   */
  #refit() {
    let lost = 0;
    for (const f of this.figures) if (f.type === 'Granary') {
      const each = granaryGives(f), kinds = ['Sawmill', 'Mill', ...f.level > 3 && f.path !== 'pantry' ? ['Farm', 'Fishery'] : []];
      lost += each * this.connected(f).filter(o => kinds.includes(o.type)).length;
      if (this.choosing) delete f.path;
      TYPES.Granary.work(this, f, (o, money, love) => { lost -= love; });
    }
    // One boost may bring 10% at most.
    for (let left = Math.round(lost * 10) / 10; left > 0 && this.boosts.length < 50; left -= 10) this.boosts.push({ from: 'gardener', until: this.day + 10, love: Math.min(10, Math.round(left * 10) / 10) });
    if (lost >= 0.05) this.emit({ kind: 'stores', text: tx`Granaries now store grain: connect them to mills and farms. For 10 days you keep the ${signed(lost)}% love a day that sawmills brought.` });
  }

  /**
   * Before edition 4 people also lived in churches, granaries, sawmills and mills. Now these are only workplaces and houses have more room. Nobody is
   * lost: whoever finds no room lodges in the houses of the same town, the largest first. third: from edition 3, when levels no longer brought such figures more people.
   */
  #rehouse(third) {
    const towns = new Map(), townOf = f => landAt(f.x, f.y)?.rival ?? ''; // a rival that joined, or '' for the player's own -> how many need a bed
    for (const f of this.figures) {
      const was = f.type === 'House' ? f.level : f.room ?? oldRoom(third ? { type: f.type, level: 1 } : f) ?? this.capacity(f);
      towns.set(townOf(f), (towns.get(townOf(f)) ?? 0) + was - this.capacity(f)); delete f.room;
    }
    let moved = 0;
    for (const [town, n] of towns) {
      const homes = this.figures.filter(f => this.capacity(f) && townOf(f) === town).sort((a, b) => b.level - a.level), houses = homes.filter(f => f.type === 'House'), into = houses.length ? houses : homes;
      if (into.length) for (let i = 0; i < n; i++, moved++) { const f = into[i % into.length]; f.lodgers = (f.lodgers ?? 0) + 1; }
    }
    this.recount();
    this.emit({ kind: 'stores', text: tx`People now live in homes and work everywhere else: sawmills, mills, granaries, churches and libraries need workers. Houses have more room.${moved ? tx` People who moved into them: ${moved}.` : ''}` });
  }

  /**
   * Before edition 5 all workplaces shared the hands there were, and goods were made without any. Now some stand empty while people are short. The love that is lost with
   * their goods comes for ten more days, so there is time to build homes.
   */
  #hireCrews() {
    const { crews } = this;
    if (!crews) return;
    const empty = [...crews.values()].filter(n => !n).length, lost = Math.min(10, Math.round((this.drain - this.asIfStaffed(() => this.drain)) * 10) / 10);
    if (lost >= 0.1 && this.boosts.length < 50) this.boosts.push({ from: 'gardener', until: this.day + 10, love: lost });
    this.emit({ kind: 'stores', text: tx`Every workplace now has workers of its own, and makes nothing without them.${empty ? tx` Workplaces without anybody: ${empty}. Build homes, or say on the page of a building that it gets workers first.` : ''}` });
  }

  /** Before edition 6 any food, comfort or luxury would do, and nobody worked less without it. Now every good has its part. Nothing counts for the first ten days. */
  #beginBars() {
    if (!this.hasBars) return;
    this.needs = this.#announced(OLD_DAYS).needs;
    if (Object.keys(this.needs).length) this.emit({ kind: 'needs', text: tx`Your people now want some of every good: food to work well, comfort for larger houses, luxury for what is grand. Nothing counts for the next ${OLD_DAYS} days.` });
  }

  /** For everything that wants to tell the player something; see takeEvents. */
  emit(event) { this.#events.push(event); this.reign = hear(this.reign, event.kind, event); }
  /**
   * Everything since last asked: { kind: 'rank' | 'won' | 'wonders' | 'lost' | 'wish' | 'granted' | 'expired' | 'deed' | 'settled' | 'cruise' | 'storm' | 'season' | 'visitor' | 'left' | 'journey' | 'keepsake',
   * rank?, reward?, wish?, deed?, land?, voyage?, season?, visitor?, text? }, and what the rivals emit.
   */
  takeEvents() { return this.#events.splice(0); }
  get rules() { return DIFFICULTIES[this.difficulty]; }
  /** What there is to build in this game, also when still locked: no soldiers in a peaceful one. */
  get buildable() { return BUILDABLE.filter(t => (!TYPES[t].military || this.rules.raids) && (!isSea(t) || this.unlocked(t))); }
  unlocked(type) {
    const t = TYPES[type];
    if (t.military && !this.rules.raids) return false;
    if (t.weather && !this.hasWeather) return false; // a station has nothing to watch where there is no weather
    if (t.keepsake) return this.waiting(type) > 0;
    if (t.mega) return seaIsOpen(this) && this.settled.some(l => suits(type, l)) && (t.land !== 'storm' || this.storm.won); // the Storm Queen moves in once she is a friend
    return t.land ? this.settled.some(l => l.kind === t.land) : RANKS.some((r, i) => i <= this.rank && r.unlocks.includes(type));
  }
  get won() { return Boolean(RANKS[this.rank].win); }
  get homeLost() { return !this.lands.includes('Home'); }
  get over() { return this.love <= 0 || this.homeLost; }

  get rates() { return this.rules; }
  get choosing() { return this.rules.choices; }
  /** The town of a rival comes with everything in it; that must not make the next house at home dear. */
  countsForPrice(f) { return super.countsForPrice(f) && !landAt(f.x, f.y).rival; }
  get extras() {
    const e = { income: 1 + (this.festival?.income ?? 0), love: this.festival?.love ?? 0, upgrades: 0 };
    for (const b of this.boosts) { e.income += b.income ?? 0; e.love += b.love ?? 0; e.upgrades = Math.max(e.upgrades, b.upgrades ?? 0); }
    e.upgrades += FORGED * Math.min(MOST_ABROAD, (this.flows.in.Iron ?? 0) + (this.once('Forge', () => this.figures.filter(f => f.type === 'Forge')).length ? this.made.Iron ?? 0 : 0)); // from abroad, and from forges at home
    return e;
  }
  get tier() { return this.rank; }

  // ---- food, comfort and luxury, see needs.js
  get hasBars() { return true; }
  /** Whether the player could make a good: its maker is open, and so is an island for it. */
  #canMake(good) { const type = maker(good); return this.buildable.includes(type) && this.unlocked(type); }
  #announced(wait) { return announce(this.needs, { rank: this.rank, day: this.day, open: good => this.#canMake(good) }, wait); }
  counted(goods) { return this.hasBars ? goods.filter(good => this.needs[good] <= this.day) : null; }
  get pace() { return 1 - SLOWEST * (1 - this.fed); }
  /** How high love can go: hungry people do not love everything. */
  get ceiling() { return this.batch(() => 100 - HUNGER * (1 - (this.hasBars ? this.comforts.find(c => c.id === 'food')?.share ?? 1 : 1))); }
  /** Nothing lifts love above the ceiling, neither a new tree nor a feast. What is above it already fades at night. */
  addLove(n) { if (n <= 0) super.addLove(n); else this.love = Math.max(this.love, Math.min(this.ceiling, this.love + n)); }
  heldBack(type, level) { return this.hasBars ? this.batch(() => heldBack(this.comforts, type, level)) : ''; }
  refusal(type, x, y, turned) { const reason = super.refusal(type, x, y, turned); return TYPES[type].mega && (!reason || reason === lack(this.money, this.price(type, x, y))) && this.heldBack(type, 1) || reason; }
  /**
   * The bars to show: [{ id, name, state, share, days, rank, parts: [{ good, maker, have, need, state, days }] }]. They appear one rank before they count.
   * state: 'soon' until that rank, 'new' while a good is only announced, 'on' when it counts. days: until it does. share: how full it is, of what counts already, or of everything while nothing does.
   */
  get bars() {
    return !this.hasBars ? [] : this.once('bars', () => this.batch(() => COMFORTS.filter(c => this.rank >= c.rank - 1).map(({ id, name, rank, goods, each }) => {
      const open = goods.filter(good => this.#canMake(good)), on = this.rank >= rank, counts = on ? this.counted(open) : [], need = Math.ceil(this.mouths / each), { made, flows } = this, c = this.comforts.find(c => c.id === id);
      const parts = open.map(good => {
        const state = !on ? 'soon' : counts.includes(good) ? 'on' : 'new', want = Math.ceil(need / (state === 'on' ? counts.length : open.length));
        return { good, maker: maker(good), need: want, have: Math.max(0, Math.min(want, Math.floor((made[good] ?? 0) + (flows.in[good] ?? 0) - (flows.out[good] ?? 0)))), state, days: state === 'new' ? Math.max(0, (this.needs[good] ?? this.day + NEW_DAYS) - this.day) : 0 };
      });
      const wants = parts.reduce((n, p) => n + p.need, 0);
      return { id, name, state: !on ? 'soon' : counts.length ? 'on' : 'new', share: counts.length ? c.share : wants ? parts.reduce((n, p) => n + p.have, 0) / wants : 0, days: Math.max(0, ...parts.map(p => p.days)), rank: RANKS[rank].name, parts };
    })));
  }
  /** The highest level houses can be raised to now. */
  get houseLevel() { let level = 4; while (HOUSE_LEVELS[level + 1] && !this.heldBack('House', level + 1)) level++; return level; }
  /** Units a day by which a good falls short of its part of the bar, also while it is only announced. */
  lackOf(good) { const p = this.bars.find(b => b.id === groupOf(good)?.id && b.state !== 'soon')?.parts.find(p => p.good === good); return p ? p.need - p.have : 0; }
  /** Tells about goods that begin to be needed. */
  #announce() {
    if (!this.hasBars) return;
    const { needs, fresh } = this.#announced(NEW_DAYS); this.needs = needs;
    if (fresh.length) this.emit({ kind: 'needs', text: tx`In ${NEW_DAYS} days your people will also want: ${fresh.map(g => g.toLowerCase()).join(', ')}.` });
  }
  /** After a night with these comforts: how people work tomorrow, what begins to count, and whether there is a feast. */
  #afterSupper(comforts, say) {
    if (!this.hasBars) return;
    this.fed = comforts.find(c => c.id === 'food')?.share ?? 1;
    const missing = Object.keys(this.needs).filter(good => this.needs[good] === this.day && this.lackOf(good) > 0);
    if (missing.length) say('needs', tx`From today on your people want: ${missing.map(g => g.toLowerCase()).join(', ')}.`, 'bad', 3);
    const full = comforts.length > 0 && comforts.every(c => c.counts && c.share >= 1), { nights, last } = this.feast;
    this.feast = { nights: full ? Math.min(FEAST.nights, nights + 1) : 0, last };
    if (this.over || this.festival || this.feast.nights < FEAST.nights || last && this.day - last < FEAST.rest) return;
    this.feast = { nights: 0, last: this.day }; this.festival = { until: this.day + 1, love: 0, income: FEAST.income, feast: true };
    this.addLove(FEAST.love);
    say('festival', 'Nobody lacks anything, so your people hold a feast today!', 'good', 3, { love: FEAST.love });
  }
  get hasWeather() { return this.climateSeed !== null; }
  get weatherFeel() { return DIFFICULTIES[this.difficulty].weather; }
  /** Goods are kept from the weather from the Isles of Love until the Great Wedding is over: a night that fails for want of grain would only make the game longer. */
  get sheltered() { return this.rank >= RANKS.findIndex(r => r.wedding) - 1 && this.weddingDays < WEDDING.goal; }
  get warmth() { return ballWarmth(this); }
  // ---- the ice cellars
  get larder() { return this.cellar; }
  /** How much food all ice cellars have room for. */
  get larderRoom() { return this.figures.reduce((n, f) => n + (TYPES[f.type].holds?.[f.level - 1] ?? 0), 0); }
  /** What a night does to them: { eaten, kept }. Whatever food homes and deals leave goes in, as far as there is room. guests: of the Great Wedding, they eat too. */
  larderTonight(guests = 0) {
    const room = this.larderRoom;
    if (!room) return { eaten: 0, kept: 0 };
    return this.batch(() => {
      const { made, flows } = this, food = this.comfortsFor(this.mouths + guests).find(c => c.id === 'food'), eaten = food?.stored ?? 0;
      const there = COMFORTS.find(c => c.id === 'food').goods.reduce((n, good) => n + Math.max(0, (made[good] ?? 0) + (flows.in[good] ?? 0) - (flows.out[good] ?? 0)), 0);
      return { eaten, kept: Math.max(0, Math.min(room - this.cellar + eaten, Math.floor(there - (food ? food.have - eaten : 0)))) };
    });
  }
  #useLarder(guests, say) {
    const { eaten, kept } = this.larderTonight(guests);
    this.cellar += kept - eaten;
    if (!eaten) return;
    if (this.cellar) say('cellar', tx`Food was short. Your people ate ${eaten} from the ice cellar, and ${this.cellar} are left.`, 'plain', 1);
    else say('cellar', tx`Food was short. Your people ate the last ${eaten} from the ice cellar.`, 'bad', 2);
  }
  get sites() { return this.once('sites', () => sitesOf(this)); }
  /** What deals bring and take, what merchants left, and what the towns of rivals give that are the player's now. Timber for siege towers goes out too. */
  get flows() {
    return this.once('flows', () => {
      const deals = this.rivals?.flows, all = { in: { ...deals?.in }, out: { ...deals?.out } }, add = (good, n) => { all.in[good] = (all.in[good] ?? 0) + n; };
      for (const b of this.boosts) if (b.good) add(b.good, CARTLOAD);
      for (const good in FOREIGN) { const land = LANDS.find(l => l.rival === FOREIGN[good]); if (this.lands.includes(land.name)) add(good, tribute(this.peopleOn(land))); }
      const logs = this.storm?.kept(all);
      if (logs) all.out.Timber = (all.out.Timber ?? 0) + logs;
      return all;
    });
  }
  /** The town of a rival that joined goes on looking after itself. */
  get mouths() { return this.figures.reduce((n, f) => landAt(f.x, f.y)?.rival ? n : n + this.capacity(f), 0); }
  get hasCrews() { return true; }
  get relief() { return this.batch(() => this.comforts.reduce((sum, c, i) => sum + c.supplied * COMFORTS[i].saves, 0)); }
  /** Iron from forges at home is not for sale: rivals want none. */
  get stock() { return super.stock.map(s => GOODS.includes(s.good) ? s : { ...s, spare: 0 }); }
  get bought() { return [...this.rivals?.goods ?? [], ...this.boosts.flatMap(b => b.good ?? [])]; }

  // ---- the open sea
  /**
   * Gives the player one more island, settled at once: { kind, name, shape }, as designIsland() in lands.js makes it, with x, y when it has a place of its own. Returns its land, or null when
   * there is no room for it; then nothing has changed. Money is up to the caller. The scene follows with the next sync() in main.js.
   */
  addIsland(island) {
    const land = this.#arrive(island);
    if (land) this.settle();
    return land;
  }
  #arrive(island) {
    const record = placeIsland(island, this.sea?.coming);
    if (!record) return null;
    useStart(this.start, [...this.islands, record], this.ground); this.islands = islandsNow();
    const land = LANDS.at(-1);
    this.lands = [...this.lands, land.name];
    this.figures.push({ type: 'Landing', x: land.landing.x, y: land.landing.y, level: 1 }); this.addLove(TYPES.Landing.love);
    for (const [i, j] of land.stands ?? []) this.figures.push({ type: STANDS[land.kind], x: land.x + i, y: land.y + j, level: 1 });
    return land;
  }
  /** Whether the open sea has begun: on the morning after the Great Wedding, for good. */
  openSea() { return this.rank >= RANKS.findIndex(r => r.wedding) || this.weddingDays >= WEDDING.goal; }
  /** Islands of the open sea that this kingdom has bought, as records: those that came, and those on their way. */
  get #bought() { return [...this.islands.filter(l => l.kind !== 'storm'), ...this.sea?.coming ?? []]; }
  /** Puts new islands where one was bought. */
  #fillSea() {
    if (!this.openSea() || this.over) return;
    const { offers = [], coming = [], told = false } = this.sea ?? {}, owned = this.#bought;
    this.sea = { offers: owned.length < SEA_MOST ? fillOffers(offers, owned, this.seed) : [], coming, told };
  }
  /**
   * The islands for sale: null before the open sea begins, else { offers, coming: [record], owned, most }. An offer: { kind, name, shape, stands?, cost, reason, large }.
   * owned: how many were bought so far. reason: why it cannot be bought now, or ''. large: the types of large buildings made for its kind of land, as [{ type, fits }].
   */
  get seaOffers() {
    if (!this.sea || !this.openSea()) return null;
    const owned = this.#bought, people = RANKS.at(-1).population, big = Object.keys(TYPES).filter(t => TYPES[t].size && !TYPES[t].fixed);
    const offers = this.sea.offers.map(o => {
      const cost = priceOf(o, owned, people);
      return { ...o, cost, reason: this.over ? 'The game is over.' : this.money < cost ? tx`You need ${cash(Math.ceil(cost - this.money))} more.` : '', large: big.filter(t => TYPES[t].land === o.kind).map(type => ({ type, fits: fitsOn(o, TYPES[type].size) })) };
    });
    return { offers, coming: [...this.sea.coming], owned: owned.length, most: SEA_MOST };
  }
  /** Buys an island by its name. It gets its place in the sea at once and comes with the next night. false, and nothing is paid, when that cannot be. */
  buyIsland(name) {
    const offer = this.seaOffers?.offers.find(o => o.name === name);
    if (!offer || offer.reason || this.#bought.length >= SEA_MOST) return false;
    const { offers, coming } = this.sea, sold = offers.find(o => o.name === name), record = placeIsland(sold, coming);
    if (!record) return false;
    this.money -= offer.cost;
    this.sea = { told: true, offers: offers.filter(o => o !== sold), coming: [...coming, { ...record, paid: offer.cost }] };
    this.#fillSea(); this.settle();
    return true;
  }
  /** The night brings the islands that were bought. */
  #landfall(say) {
    for (const o of this.sea?.coming ?? []) {
      this.sea = { ...this.sea, coming: this.sea.coming.filter(c => c !== o) };
      const land = this.#arrive(o);
      if (!land) { this.money += o.paid; say('ship', tx`${o.name} could not be reached. You have your money back.`, 'bad', 3); continue; }
      this.emit({ kind: 'settled', land: land.name }); say('ship', tx`${land.name} is yours. Settlers came ashore.`, 'good', 3, { land: land.name });
    }
  }
  // ---- land out of the sea, see filling.js
  /** How many tiles were created so far, with those that are ordered. */
  get madeTiles() { return Object.values(this.ground).reduce((n, at) => n + at.length / 2, this.works.length); }
  get canMakeGround() { return this.openSea() && !this.over; }
  get tilePrice() { return tilePrice(this.madeTiles); }
  planGround(tiles) { return planGround(this, tiles); }
  whyNoGround(x, y, before = []) { return this.canMakeGround ? whyNoGround(this, x, y, before) : 'This begins with the open sea.'; }
  /** Orders new ground: paid at once, there in the morning. Returns what planGround() says. */
  makeGround(tiles) {
    const none = { tiles: [], count: 0, cost: 0, reason: '' };
    if (!this.canMakeGround) return none;
    return this.#step([], () => {
      const plan = planGround(this, tiles);
      if (plan.count) { this.money -= plan.cost; this.works = [...this.works, ...plan.tiles.filter(t => t.ok).map(({ x, y, land, price }) => ({ x, y, land, paid: price }))]; this.settle(); }
      return plan;
    }, p => p.count && tx`Ordered ${p.count} ${p.count === 1 ? 'tile' : 'tiles'} of new land`);
  }
  /** The night brings the ground that was ordered. */
  #riseGround(say) {
    if (!this.works.length) return;
    const { done, back } = readyGround(this); this.works = [];
    if (done.length) {
      useStart(this.start, this.islands, moreGround(this.ground, done)); this.ground = groundNow(); this.settle();
      say('ship', tx`New land has risen from the sea: ${done.length} ${done.length === 1 ? 'tile' : 'tiles'}.`, 'good', 3, { land: done[0].land });
    }
    if (back.length) { this.money += back.reduce((n, w) => n + w.paid, 0); say('ship', tx`${back.length} ${back.length === 1 ? 'tile' : 'tiles'} of new land could not be made. You have your money back.`, 'bad', 3); }
  }
  /** Every land of the player that has grown together with this one, and itself: they defend each other, and no ship has to sail there. */
  joinedTo(name) { const own = LANDS.find(l => l.name === name); return LANDS.filter(l => l === own || massOf(l) === massOf(own) && this.lands.includes(l.name)); }
  defenceOf(landName) {
    const lands = this.joinedTo(landName);
    return super.defenceOf(landName) + (lands.length > 1 ? lands.reduce((n, l) => n + (l.name === landName ? 0 : this.wallsOf(l.name)), 0) : 0);
  }

  /** Every dig site looks for something that no museum has yet. */
  #dig(say) {
    for (const f of this.figures.filter(f => f.type === 'DigSite')) {
      const left = FINDS.filter(o => !this.finds.includes(o.id));
      if (!left.length) return;
      if (this.random() >= this.findChance(f) * this.filled(f)) continue;
      const find = pick(this, left); this.finds = [...this.finds, find.id];
      say('find', tx`Your diggers found something: ${lower(tr(find.name))}. ${find.text}`, 'good', 3, { figure: f });
    }
  }
  /** Whether what stands on an island from the start is where it was when the island came: nothing that never was, and all of it but what can be dug out. A treehouse stands for its tree. */
  #standsWell() {
    const all = [...this.figures, ...this.rivals.figures], typeOf = f => TYPES[f.type].on ?? f.type, at = new Map(all.filter(f => Object.values(STANDS).includes(typeOf(f))).map(f => [`${f.x},${f.y}`, typeOf(f)]));
    for (const l of LANDS) for (const [i, j] of l.stands ?? []) { const key = `${l.x + i},${l.y + j}`, type = STANDS[l.kind]; if (at.get(key) === type) at.delete(key); else if (!TYPES[type].digs) return false; }
    return !at.size;
  }

  /** How many islands of the open sea are the player's. Stormwatch is none of them. */
  get openIslands() { return this.islands.filter(l => l.kind !== 'storm').length; }
  /** From the first day of the open sea Stormwatch lies on the horizon. */
  #sightStormwatch() {
    if (this.storm || !this.openSea()) return;
    const record = placeStormwatch(this.sea?.coming);
    if (!record) return;
    useStart(this.start, [...this.islands, record], this.ground); this.islands = islandsNow();
    this.storm = new Storm(this);
  }
  shut(x, y) { return this.storm && landAt(x, y)?.kind === 'storm' ? this.storm.shut(x, y) : ''; }
  unfit(type, land) {
    return super.unfit(type, land) || (TYPES[type].unique && land.kind === 'storm' && this.storm?.held.some(f => f.type === type) ? tx`${land.name} already has one.` : ''); // it rests there, and comes back
  }
  /** The Season Clock holds a season on one island. */
  heldSeason(land) {
    const held = this.clock && lastingOf(this);
    return held && held.land === land ? held.season.id : null;
  }
  /** What the Season Clock can do today, see clock.js. */
  get clockOffer() { return clockOffer(this); }
  setClock(land, season) {
    const next = setClock(this, land, season);
    if (!next) return false;
    this.clock = next; this.settle();
    return true;
  }

  // ---- taking things back: building, upgrading, destroying and moving, until something else happens
  keep(touched) {
    const { rank, wish, nextWishDay, done, goal, reign, cellar, tax, loan, works, needs } = this;
    return { ...super.keep(touched), own: { rank, wish, nextWishDay, done: [...done], goal, reign, cellar, tax, loan, works, needs } };
  }
  restore(kept) { super.restore(kept); Object.assign(this, kept.own); }
  /** text(result): what was done, or '' when nothing was. */
  #step(touched, work, text) {
    const kept = this.keep(touched), events = new Set(this.#events);
    this.#acting = true;
    let result; try { result = work(); } finally { this.#acting = false; }
    const said = text(result);
    if (said) this.#steps.push({ kept, events, text: said });
    return result;
  }
  place(type, x, y, turned) { return this.#step([], () => super.place(type, x, y, turned), f => f && tx`Built ${countOf([f])}`); }
  placeMany(type, tiles) { return this.#step([], () => super.placeMany(type, tiles), r => r.placed.length && tx`Built ${countOf(r.placed)}`); }
  upgrade(f, path) { return this.#step([f], () => super.upgrade(f, path), ok => ok && tx`Upgraded ${countOf([f])}`); }
  raiseMany(figures) { return this.#step(figures, () => super.raiseMany(figures), r => r.raised.length && tx`Upgraded ${countOf(r.raised)}`); }
  raiseTop(figures) { return this.#step(figures, () => super.raiseTop(figures), r => r.raised.length && tx`Upgraded ${countOf(r.raised)}`); }
  staffFirst(f, on) { return this.#step([f], () => super.staffFirst(f, on), ok => ok && (on ? tx`${labelOf(f.type)} gets workers first` : tx`${labelOf(f.type)} waits its turn for workers`)); }
  choose(f, path) { return this.#step([f], () => super.choose(f, path), ok => ok && tx`Decided about ${countOf([f])}`); }
  beginStage(f) { return this.#step([f], () => super.beginStage(f), ok => ok && tx`Began the next stage of ${countOf([f])}`); }
  destroy(f) { return this.#step([], () => super.destroy(f), ok => ok && (TYPES[f.type].keepsake ? tx`Took back ${countOf([f])}` : TYPES[f.type].digs ? tx`Dug out ${countOf([f])}` : tx`Destroyed ${countOf([f])}`)); }
  move(f, x, y) {
    const { swap } = this.moveOffer(f, x, y), both = swap ? [f, swap] : [f];
    return this.#step(both, () => {
      const { goal } = this, saver = both.find(o => goal?.x === o.x && goal.y === o.y);
      if (saver) this.goal = { ...goal, ...(saver === f ? { x, y } : { x: f.x, y: f.y }) }; // the savings go along
      const ok = super.move(f, x, y);
      if (!ok) this.goal = goal;
      return ok;
    }, ok => ok && (swap ? tx`Swapped ${countOf([f])} and ${countOf([swap])}` : tx`Moved ${countOf([f])}`));
  }
  /** What undo() would take back: null or { text, count }, count: how many steps there are. */
  get undoable() { const last = this.#steps.at(-1); return last ? { text: last.text, count: this.#steps.length } : null; }
  undo() {
    const step = this.#steps.pop();
    if (!step) return false;
    this.restore(step.kept); this.recount();
    this.#events = this.#events.filter(e => step.events.has(e));
    return true;
  }

  // ---- ships: every settled island keeps one busy, until it feeds itself or has grown together with home
  get ships() { return this.figures.reduce((n, f) => n + (TYPES[f.type].ships?.[f.level - 1] ?? 0), 0); }
  get ferries() { const home = this.joinedTo('Home'); return this.settled.filter(l => this.figureAt(l.landing.x, l.landing.y).level < 4 && !home.includes(l)).length; }
  get freeShips() { return this.ships - this.ferries - this.voyages.length - (this.rivals?.shipsAway ?? 0) - (this.storm?.shipsAway ?? 0); }
  #hasHarbour(path) { return this.figures.some(f => f.type === 'Harbour' && f.level > 3 && (f.path ?? 'trade') === path); }
  /** What a voyage would cost and bring if it left now: { days, cost, money, love, reason }. land only for 'settle'. */
  voyageOffer(kind, land) {
    const v = VOYAGES[kind], goods = this.goods.length, cargo = goods - Math.max(0, goods - VARIETY) / 2, best = Math.max(0, ...this.figures.filter(f => f.type === 'Harbour').map(f => f.level));
    const o = { days: v.days, cost: 0, money: 0, love: 0 };
    if (kind === 'settle') o.cost = SETTLE_COST[this.settled.filter(l => !l.shape).length + this.voyages.filter(a => a.kind === 'settle').length] ?? SETTLE_COST[SETTLE_COST.length - 1];
    // Every ship already out trading presses the price for the next one.
    const calm = 1 + this.voyages.filter(a => VOYAGES[a.kind].repeats).length / 5;
    if (kind === 'trade') o.money = Math.round(3 * (15 + 9 * cargo) / calm);
    if (kind === 'far') o.money = Math.round(8 * (30 + 15 * cargo) / calm);
    if (kind === 'friends') { o.money = Math.round(3 * (15 + 9 * cargo) / calm * FRIENDLY); o.love = FRIENDLY_LOVE; }
    if (v.repeats) { if (best > 2) o.days--; if (this.#hasHarbour('trade')) o.money = Math.round(o.money * 1.25); }
    if (kind === 'cruise') { const boats = this.#hasHarbour('cruise'); o.cost = Math.round((60 + 6 * this.population) * (boats ? 2 / 3 : 1)); o.love = boats ? 15 : 10; }
    // As much as an ordinary ship brings from two voyages, one short and one long.
    if (kind === 'journey') o.money = this.voyageOffer('trade').money + this.voyageOffer('far').money;
    o.reason = land?.kind === 'storm' ? 'Nobody settles here: it has to be won.' : land && !this.lands.includes(land.name) ? 'Someone else holds this island.' : land && this.isSettled(land) ? 'Already settled.' : this.voyages.some(a => land && a.land === land.name) ? 'Settlers are on their way.'
      : kind === 'friends' && !this.old ? 'Nobody is waiting for you there.'
      : kind === 'journey' && this.voyages.some(a => a.kind === kind) ? 'One ship is on this journey already.'
      : kind === 'friends' && this.voyages.some(a => a.kind === kind) ? 'One ship is visiting them already.'
      : !this.ships ? 'You need a harbour.' : this.freeShips < 1 ? 'All ships are busy.'
      : goods < (v.goods ?? 0) ? tx`You need ${v.goods} ${v.goods === 1 ? 'kind' : 'kinds'} of goods.`
      : o.cost > 0 && this.money < o.cost ? tx`You need $${Math.ceil(o.cost - this.money)} more.` : '';
    return o;
  }
  sail(kind, land) {
    const o = this.voyageOffer(kind, land);
    if (o.reason || kind === 'settle' && !ISLANDS.includes(land)) return null;
    const v = { kind, until: this.day + o.days, money: o.money, love: o.love, again: Boolean(VOYAGES[kind].repeats), ...(land && { land: land.name, cost: o.cost }), ...(kind === 'journey' && { left: JOURNEY_TIME, seen: null }) };
    this.money -= o.cost; this.voyages.push(v); this.settle();
    return v;
  }
  /** Whether a trading ship sets out again when it comes home. */
  setRepeat(v, again) { v.again = Boolean(again); }
  /**
   * Tells the rules what time it is outside, in milliseconds; true when a long journey ended by it. left: real time the ship still needs, seen: when the
   * clock was last looked at. Only time that passes between two looks counts, so a clock that is set back costs nothing but that.
   */
  passTime(now) {
    if (this.over || !Number.isFinite(now) || now < 0) return false;
    this.#openYear();
    const v = this.voyages.find(v => v.kind === 'journey');
    if (!v) return false;
    v.left = Math.max(0, v.left - Math.max(0, now - (v.seen ?? now))); v.seen = now;
    if (v.left > 0) return false;
    this.#comeHome(v); this.settle();
    return true;
  }
  #comeHome(v) {
    this.voyages.splice(this.voyages.indexOf(v), 1); this.voyagesDone++;
    const gift = treasure(this);
    if (gift) this.reign = give(this.reign, gift); else this.earn(v.money);
    this.emit({ kind: 'journey', gift, text: gift ? tx`The ship is back from its long journey with a keepsake: ${labelOf(gift)}. It waits in the build menu.` : tx`The ship is back from its long journey with ${cash(v.money)}.` });
  }
  #dock(tips, say) {
    const home = this.figures.find(f => f.type === 'Harbour');
    let earned = 0, ships = 0, loved = 0;
    for (const v of this.voyages.filter(v => v.until <= this.day)) {
      if (v.kind === 'journey') { this.#comeHome(v); continue; }
      this.voyages.splice(this.voyages.indexOf(v), 1); this.voyagesDone++;
      if (v.kind === 'settle') {
        // The island may have fallen to someone else on the way; then the settlers turn back with their money.
        if (!this.lands.includes(v.land)) { this.money += v.cost; say('ship', tx`Your settlers found ${v.land} taken and came home.`, 'bad', 3); continue; }
        const { x, y } = ISLANDS.find(l => l.name === v.land).landing;
        this.figures.push({ type: 'Landing', x, y, level: 1 }); this.addLove(TYPES.Landing.love);
        this.emit({ kind: 'settled', land: v.land }); say('ship', tx`Settlers came ashore on ${v.land}.`, 'good', 3, { land: v.land });
        continue;
      }
      let money = v.money;
      if (v.kind === 'far' && this.#stormed(v) && !this.storm?.calms) {
        money = Math.round(money / 2); this.addLove(-4);
        this.emit({ kind: 'storm', voyage: v }); say('storm', 'A storm took half the cargo of a ship.', 'bad', 3, { love: -4 });
      }
      this.earn(money); this.addLove(v.love); earned += money; if (money) loved += v.love;
      if (money) ships++;
      if (v.kind === 'cruise') { this.emit({ kind: 'cruise', voyage: v }); say('ship', 'The honeymoon couples are back, happier than ever.', 'good', 2, { love: v.love }); }
      if (money && home) tips.push({ figure: home, kind: 'money', amount: money, text: signedCash(money) });
      if (v.again) this.sail(v.kind);
    }
    if (earned) say('ship', tx`${ships === 1 ? 'A ship' : some(ships, 'ship')} came home with ${cash(earned)}.`, 'good', 2, { money: earned, ...(loved && { love: loved }) });
  }

  // Every change to the kingdom ends here, so ranks and wishes can never be missed.
  settle() {
    if (!this.#acting) this.#steps = []; // anything else than building: there is no way back past it
    this.billet(); this.cellar = Math.min(this.cellar, this.larderRoom); this.recount(); this.#checkGoal();
    if (this.wish && this.wishProgress() >= this.wish.target) {
      this.earn(this.wish.money); this.addLove(this.wish.love);
      this.emit({ kind: 'granted', wish: this.wish });
      this.wish = null; this.nextWishDay = this.day + 2;
    }
    for (const d of DEEDS) if (!this.done.includes(d.id) && this.batch(() => d.have(this)) >= d.goal) {
      this.done.push(d.id); this.earn(d.money); this.addLove(d.love);
      this.emit({ kind: 'deed', deed: d });
    }
    for (let next; !this.over && (next = RANKS[this.rank + 1]) && this.population >= next.population && this.love >= (next.love ?? 0) && (!next.steady || this.loveTonight >= 0)
      && this.settled.length >= (next.islands ?? 0) && (this.rivals?.won ?? 0) >= (next.rivals ?? 0) && (!next.wedding || this.weddingDays >= WEDDING.goal);) {
      this.rank++; this.earn(next.reward);
      this.emit({ kind: this.won ? 'won' : 'rank', rank: next.name, reward: next.reward });
    }
    this.#announce(); this.#openYear(); this.#grantRoyal(); this.#sightStormwatch();
    this.recount();
    this.learn();
  }

  // ---- the first days with the matchmaker, see guide.js
  /** Whether the first days still go on. Until they are over the people wish for nothing. */
  get taught() { return Boolean(this.guide) && this.guide.step < OVER; }
  /** Goes on to the first task that is not done yet. deed: 'look' or 'night', what the player just did. Returns whether anything changed. */
  learn(deed) {
    if (!this.taught) return false;
    let { step } = this.guide;
    if (this.rank > 0) step = OVER; // a village needs nobody to show the way
    else if (step) {
      if (deed && STEPS[step - 1].deed === deed) step++;
      while (STEPS[step - 1]?.done?.(this)) step++;
    }
    if (step === this.guide.step) return false;
    this.guide = { ...this.guide, step };
    if (step === OVER) this.nextWishDay = Math.max(this.nextWishDay, this.day + 2);
    return true;
  }
  /** Begins the first days, or sends the matchmaker away. Later than the first days there are only her hints. */
  showAround(on) { this.guide = on ? { step: 1, told: [] } : null; this.learn(); }
  /** Notes that a hint was given. */
  tell(id) { this.guide = { ...this.guide, told: [...this.guide.told, id] }; }

  wishProgress(w = this.wish) {
    return w.kind === 'build' ? this.count(w.type) : w.kind === 'grow' ? this.population : Math.floor(this.love);
  }
  #newWish() {
    const until = this.day + 7, roll = this.random();
    if (roll < 0.6) {
      // Only wishes that a few days of income can answer.
      const budget = this.money + 4 * this.moneyProduction;
      const types = BUILDABLE.filter(t => !TYPES[t].military && !TYPES[t].unique && !TYPES[t].single && t !== 'Canal' && t !== 'Sprinkler' && !TYPES[t].size && this.unlocked(t) && this.cheapest(t) <= budget && this.hasRoomFor(t));
      const type = pick(this, types) ?? 'Tree', cost = this.cheapest(type), count = cost <= budget / 6 ? 2 : 1;
      return { kind: 'build', type, count, target: this.count(type) + count, until, money: Math.round(cost * count * 0.6), love: 8 };
    }
    if (roll < 0.85 || this.love > 80)
      return { kind: 'grow', target: this.population + Math.max(2, Math.round(this.population * 0.15)), until, money: 20 + Math.max(0, this.moneyProduction), love: 6 };
    return { kind: 'love', target: Math.floor(this.love) + 10, until, money: 30 + 2 * Math.max(0, this.moneyProduction), love: 0 };
  }

  /** Every ship from elsewhere in these waters, see Rivals.traffic. The one with the gift comes the night before and stays for a day. */
  get traffic() {
    const { old, year, yearDay, day } = this, out = this.rivals.traffic;
    if (old && year > 1 && yearDay >= GIFT_DAY - 1 && yearDay <= GIFT_DAY + 1) out.push({ id: `gift-${year}`, kind: 'visitor', from: 'Old Kingdom', to: 'Home', color: '#f2a0b0', leave: day, until: day + 2 });
    if (this.storm) out.push(...this.storm.traffic);
    return out;
  }

  // ---- royal wishes and keepsakes
  /** The royal wishes of this year: null before the first win, else { year, left: nights, next: the day new ones come, offer: [{ id, name, text, gift, reason }], wish: null | { ..., state: 'open' | 'granted' | 'missed', have, target, unit, fresh }, waits, granted }. */
  get royal() { return this.won && this.reign.year ? this.batch(() => describeReign(this)) : null; }
  /** Chooses one of the three wishes, or with null none; on the same day a choice can still be taken back that way. */
  /** Takes in the keepsake for a full page of stamps, see town.js. Returns its type. */
  takeStampGift() { const type = leastOwned(this.reign); this.reign = give(this.reign, type); this.settle(); return type; }
  chooseRoyal(id) {
    const { wish } = this.reign;
    if (!this.royal || this.over) return false;
    if (id === null) {
      if (wish && !(wish.state === 'open' && wish.day === this.day)) return false;
      this.reign = { ...this.reign, wish: null, declined: !wish };
    } else {
      const next = chooseRoyal(this, id);
      if (!next) return false;
      this.reign = next;
    }
    this.settle();
    return true;
  }
  /** How many keepsakes of a type wait to be placed. Whatever does not stand on the map does. */
  waiting(type) { return Math.max(0, (this.reign.keepsakes[type] ?? 0) - this.count(type)); }
  #openYear() { if (this.won && !this.over && this.reign.year !== this.year && this.reign.wish?.state !== 'open') this.reign = this.batch(() => openYear(this)); }
  #grantRoyal(over) {
    if (this.over || !isGranted(this, over)) return;
    const { name, gift } = this.royal.wish;
    this.reign = grant(this.reign);
    this.emit({ kind: 'keepsake', gift, text: tx`The royal wish “${name}” is granted. Your keepsake waits in the build menu: ${labelOf(gift)}.` });
  }
  /** What the night did for the royal wish, and the end of the year. Nothing is lost when it was not granted. */
  #royalNight(eve, say) {
    const over = this.year !== this.reign.year;
    this.reign = night(this, eve);
    this.#grantRoyal(over);
    if (over) this.reign = miss(this.reign);
    if (eve.open && this.reign.wish?.state === 'missed') say('royal', over ? 'The royal wish was not granted this year. That is all right.' : 'The royal wish can no longer be granted this year. That is all right.', 'plain', 1);
    this.#openYear();
    if (this.yearDay === 1) say('royal', 'A new year: three royal wishes to choose from.', 'plain', 1);
  }

  // ---- taxes and the royal project, see tax.js
  /** Money that was earned: it counts for the taxes. What is only given back does not. */
  earn(n) { this.money += n; if (this.tax && n) this.tax = { ...this.tax, earned: this.tax.earned + n }; }
  /**
   * The taxes as the player sees them: null before the wedding, else { due: the day of the next bill, income: a day on average, bill: what it will be if every day of the rest of the year earns as today, soon: in winter,
   * last: the bill before, see tax.js, back: nights until money that is below zero is back at zero, null when it does not come back }.
   */
  get taxes() {
    const { tax } = this;
    if (!tax || this.over) return null;
    const left = nightsLeft(this), due = this.day + left, days = due - tax.since, earned = tax.earned + left * this.moneyProduction;
    return { due, income: earned / days, bill: billOf(earned, days), soon: this.season.id === 'winter', last: tax.last, back: this.money >= 0 ? 0 : this.moneyProduction > 0 ? Math.ceil(-this.money / this.moneyProduction) : null };
  }
  /** On the first morning of a year the bill is paid, whatever is there: only this takes money below zero. The counting begins the night after the wedding. */
  #payTaxes(say) {
    if (this.over) return;
    if (this.tax && this.yearDay === 1) {
      this.tax = closeYear(this.tax, this.day);
      const { bill } = this.tax.last;
      this.money -= bill;
      if (bill) say('tax', this.money < 0 ? tx`Taxes for the past year: ${cash(bill)}. Building waits until the treasury has recovered.` : tx`Taxes for the past year: ${cash(bill)}.`, 'plain', 4);
    } else if (!this.tax && this.openSea()) {
      this.tax = startTax(this.day);
      say('tax', 'So rich a kingdom pays taxes every New Year. “Your kingdom” shows how much.', 'plain', 3);
    }
  }
  // ---- the bank, see bank.js
  get bank() { return this.once('bank', () => this.figures.reduce((best, f) => f.type === 'Bank' && !(best?.level >= f.level) ? f : best, null)); }
  /** What a night brings after the bank has had its share. While money is below zero it takes nothing. */
  get comingIn() { return this.moneyProduction - (this.loan && this.money >= 0 ? Math.min(this.loan.night, this.loan.owed) : 0); }
  /** What the bank would lend now: null without one, else { days, nights, rate, most, sums: see sumsOf, reason }. What a festival adds for a few days does not count. */
  get loanOffer() {
    const { bank } = this;
    if (!bank || this.over) return null;
    const most = mostOf(bank, this.moneyProduction / this.extras.income), sums = sumsOf(bank, most);
    return { ...lendsOf(bank), most, sums, reason: this.loan ? 'Pay back the loan you have first.' : sums.length ? '' : 'Your kingdom earns too little for a loan.' };
  }
  /** The loan as the player sees it: null, or { owed, night, nights: how many are left, payoff: what it takes to be rid of it now, saves: the interest that saves, reason }. */
  get debt() {
    const { loan } = this;
    if (!loan) return null;
    const payoff = payoffOf(loan);
    return { owed: loan.owed, night: Math.min(loan.night, loan.owed), nights: Math.ceil(loan.owed / loan.night), payoff, saves: loan.owed - payoff, reason: this.money < payoff ? tx`You need ${cash(Math.ceil(payoff - this.money))} more.` : '' };
  }
  /** Money that is lent is not earned: no taxes on it. */
  borrow(sum) {
    const offer = this.loanOffer;
    if (!offer || offer.reason || !offer.sums.some(s => s.sum === sum)) return false;
    return this.#step([], () => { this.loan = loanOf(this.bank, sum); this.money += sum; this.settle(); return true; }, () => tx`Borrowed ${cash(sum)}`);
  }
  payOff() {
    const { debt } = this;
    if (!debt || debt.reason) return false;
    return this.#step([], () => { this.money -= debt.payoff; this.loan = null; this.settle(); return true; }, () => tx`Paid back ${cash(debt.payoff)}`);
  }
  /** The bank takes only what is there; then the loan runs a night longer. */
  #payLoan(say) {
    const { loan } = this;
    if (!loan || this.over) return;
    const pay = Math.min(loan.night, loan.owed, Math.max(0, Math.floor(this.money))), owed = loan.owed - pay;
    this.money -= pay; this.loan = owed ? { ...loan, owed } : null;
    if (!owed) say('loan', 'The loan is paid back.', 'good', 2, { money: -pay });
    else if (pay) say('loan', 'Paid back to the bank', 'plain', 1, { money: -pay });
  }
  /** The bank has to stay while a loan runs. */
  destroyInfo(f) { return f.type === 'Bank' && this.loan && this.count('Bank') === 1 ? null : super.destroyInfo(f); }

  /** What may be built in the name of the couple this year: null until a year of taxes is over, else { type, cost, done: it was paid for this year, next: the day of the next one, reason }. */
  get royalProject() {
    const { tax } = this;
    if (!tax?.last || this.over) return null;
    const { type, cost } = projectOf(tax.last, this.reign.keepsakes);
    return { type, cost, done: tax.project === this.year, next: this.day + nightsLeft(this), reason: this.money < 0 ? 'It waits until the treasury has recovered.' : this.money < cost ? tx`You need ${cash(Math.ceil(cost - this.money))} more.` : '' };
  }
  payRoyalProject() {
    const p = this.royalProject;
    if (!p || p.done || p.reason) return false;
    this.money -= p.cost; this.tax = { ...this.tax, project: this.year }; this.reign = give(this.reign, p.type);
    this.emit({ kind: 'keepsake', gift: p.type, text: tx`The royal project is finished: ${labelOf(p.type)}. It waits in the build menu.` });
    this.settle();
    return true;
  }

  // ---- visitors
  /** Who is waiting for an answer: null or { id, name, text, until, choices: [{ id, label, text, ok, reason }] }. */
  get visitor() {
    const v = this.guest, who = v && VISITORS.find(w => w.id === v.id);
    if (!who) return null;
    const choices = who.choices.map(c => {
      const cost = Math.round((c.cost ?? 0) * v.n), money = Math.round((c.money ?? 0) * v.n);
      const effects = [cost && tx`Costs ${cash(cost)}.`, money && tx`Brings ${cash(money)}.`, c.love && tx`${signed(c.love)}% love.`, tr(c.says?.(v))].filter(Boolean).join(' ');
      const reason = c.needs?.(this) || (cost > 0 && this.money < cost ? tx`You need ${cash(Math.ceil(cost - this.money))} more.` : '');
      return { id: c.id, label: c.label(v), text: effects || 'Nothing happens.', ok: !reason, reason };
    });
    return { id: v.id, name: who.name, text: who.text(v), until: v.until, choices };
  }
  answerVisitor(choiceId) {
    const v = this.guest, seen = this.visitor?.choices.find(c => c.id === choiceId);
    if (!seen?.ok) return false;
    const c = VISITORS.find(w => w.id === v.id).choices.find(c => c.id === choiceId);
    this.earn(Math.round((c.money ?? 0) * v.n)); this.money -= Math.round((c.cost ?? 0) * v.n); this.addLove(c.love ?? 0);
    if (c.boost) { const { days, ...b } = c.boost(v); this.boosts.push({ from: v.id, until: this.day + days, ...b }); }
    const text = c.act?.(this, v);
    if (typeof text === 'string') this.emit({ kind: 'left', visitor: v.id, text });
    this.#guestLeaves(); this.settle();
    return true;
  }
  #guestLeaves() { this.lastGuest = this.guest.id; this.guest = null; this.nextVisitDay = this.day + 5 + Math.floor(this.random() * 5); }
  #newGuest() {
    const who = pick(this, VISITORS.filter(v => v.id !== this.lastGuest && (!v.when || v.when(this))));
    this.guest = { id: who.id, until: this.day + VISIT_DAYS, n: Math.max(30, this.moneyProduction) };
    if (who.id === 'merchant') this.guest.good = pick(this, missing(this));
  }
  plantSaplings(n) {
    for (; n > 0; n--) {
      const free = LANDS.filter(l => this.lands.includes(l.name)).flatMap(l => TILES.get(l)).filter(([x, y]) => !this.figureAt(x, y) && this.canPlace(x, y, 'Conifer'));
      if (!free.length) return;
      const [x, y] = pick(this, free), f = { type: 'Conifer', x, y, level: 1, grown: true };
      f.life = this.maxLife(f); this.figures.push(f);
    }
  }

  // ---- festivals
  /** What a festival would cost and bring: { cost, days, love, income, spiced, played, reason }, and with the Storm Queen queen: her power, see queenComes(). love: per day, income: share on top, spiced and played: how much stronger spices and instruments make it, a share. */
  festivalOffer() {
    const level = Math.max(0, ...this.figures.filter(f => f.type === 'Plaza').map(f => f.level)), i = Math.max(0, level - 1);
    const cost = Math.max(150, Math.round(this.moneyProduction / this.extras.income * FESTIVAL.price[i] / 5) * 5);
    const reason = !level ? 'You need a plaza.' : this.festival ? busyWith(this.festival) : this.day < this.nextFestivalDay ? tx`People need a rest until day ${this.nextFestivalDay}.`
      : this.money < cost ? tx`You need $${Math.ceil(cost - this.money)} more.` : '';
    const spiced = SPICED * Math.min(MOST_ABROAD, this.flows.in.Spices ?? 0), played = PLAYED * Math.min(MOST_ABROAD, this.count('InstrumentMaker') ? this.made.Instruments ?? 0 : 0), more = 1 + spiced + played, queen = this.batch(() => queenComes(this));
    return { cost, days: FESTIVAL.days[i] + (queen?.days ?? 0), love: Math.round(Math.max(4, Math.round(this.population * FESTIVAL.love[i])) * more), income: Math.round(FESTIVAL.income[i] * more * 1000) / 1000, spiced, played, ...(queen && { queen: queen.power }), reason };
  }
  holdFestival() {
    const { cost, days, love, income, queen, reason } = this.festivalOffer();
    if (reason) return false;
    this.money -= cost; this.festival = { until: this.day + days, love, income, ...(queen && { queen }) }; this.nextFestivalDay = this.day + days - queensDays(this.festival) + FESTIVAL.rest;
    this.reign = hear(this.reign, 'festival');
    this.settle();
    return true;
  }
  /** The games of a Colosseum, a larger festival once a season: null without one, else as festivalOffer(). */
  get games() { return this.batch(() => gamesOffer(this)); }
  holdGames() {
    const { games } = this;
    if (!games || games.reason) return false;
    this.money -= games.cost; this.festival = { until: this.day + games.days, love: games.love, income: games.income, games: true, ...(games.queen && { queen: games.queen }) }; this.gamesDay = this.day;
    this.settle();
    return true;
  }
  /** The winter ball of an ice palace: null without one, else as festivalOffer(), see mega.js. */
  get winterBall() { return this.batch(() => ballOffer(this)); }
  holdBall() {
    const { winterBall: o } = this;
    if (!o || o.reason) return false;
    this.money -= o.cost; this.festival = { until: this.day + o.days, love: o.love, income: 0, ball: true, ...(o.queen && { queen: o.queen }) }; this.ball = { day: this.day, power: o.power };
    this.settle();
    return true;
  }

  /**
   * The Great Wedding, which the last rank asks for: null before the Isles of Love, else { days, goal, today, missing: [text] } and, until it is over,
   * { guests, price, love, comforts }: who comes in the coming night, what their feast costs, how much love they use up, and what everybody wants and has with them there.
   * days: how many nights counted. today: whether the coming one will. On the others nobody comes and nothing is paid. Whoever has the last rank has had the wedding.
   */
  get wedding() {
    const { goal } = WEDDING, last = RANKS.findIndex(r => r.wedding);
    if (this.rank < last - 1) return null;
    if (this.rank >= last || this.weddingDays >= goal) return { days: goal, goal, today: false, missing: [] };
    return this.once('wedding', () => {
      const { guests, price } = this.partyOf(this.weddingDays + 1), love = guests * this.drainEach, comforts = this.comfortsFor(this.mouths + guests);
      // The people want their bars full; guests are happy with anything.
      const missing = this.comforts.filter(c => c.share < 1).map(c => tx`${c.name}: ${Math.floor(c.share * 100 + 1e-9)}% of what your people want`);
      for (const c of comforts) if (c.supplied < 1) missing.push(tx`${c.name}: ${c.have} of ${c.need} a day`);
      for (const good in FOREIGN) { const n = this.flows.in[good] ?? 0; if (n < WEDDING[good]) missing.push(tx`${good}: ${n} of ${WEDDING[good]} a day`); }
      const short = price - this.money - Math.min(0, this.moneyProduction), fall = love - this.loveProduction - cheerOf(this.plannedChores());
      if (short > 0) missing.push(tx`${cash(Math.ceil(short))} more for the feast`);
      if (fall > 0) missing.push(tx`${Math.ceil(fall * 10) / 10}% more love a day`);
      return { days: this.weddingDays, goal, today: !missing.length, missing, guests, price, love, comforts };
    });
  }
  /** Who would come to the wedding on its night number n, and what the feast would cost: a poor kingdom pays by its income, without festivals. A rival's town that joined celebrates too. */
  partyOf(n) {
    const day = Math.max(10, this.moneyProduction / this.extras.income);
    return { guests: Math.round(WEDDING.guests * this.population * n), price: Math.round(Math.min(WEDDING.feast * this.population, WEDDING.income * day) * n) };
  }

  // ---- chores
  setChorePriority(list) {
    if (!Array.isArray(list) || list.length !== Object.keys(CHORES).length || !Object.keys(CHORES).every(k => list.includes(k))) return false;
    this.chorePriority = [...list];
    return true;
  }
  /** What the coming night does to love: never more than fading() allows is lost, and people who fix up homes give some back. The guests of a wedding night count. Wishes and visitors come on top. */
  get loveTonight() { return this.batch(() => this.#held(this.loveDrift, this.ceiling)); }
  /** The same without the ceiling: whether people cost more love than the town gives. */
  get loveDrift() { return this.batch(() => this.#loveWith(this.wedding) + cheerOf(this.plannedChores())); }
  /** What becomes of a change of love under a ceiling: it stops there, and what is above sinks to it slowly. */
  #held(change, ceiling) { const room = ceiling - this.love; return room < 0 ? Math.min(change, Math.max(-SINKS, room)) : Math.min(change, room); }
  #loveWith(wedding) { const guests = wedding?.today ? wedding.love : 0; return fading(this.loveProduction - guests, this.drain + guests); }
  /** What people without a job will do in the coming night: [{ kind, figure }]. Every five of them do one thing, the first kinds on the list first. */
  plannedChores() {
    return this.batch(() => {
      let hands = Math.floor(this.idle / 5);
      const out = [], taken = new Set(), of = test => this.figures.filter(f => !taken.has(f) && test(f));
      const byLife = (a, b) => a.life - b.life, byMoney = list => list.map(f => [f, this.production(f).money]).filter(([, m]) => m > 0).sort((a, b) => b[1] - a[1]).map(([f]) => f);
      const find = {
        water: () => of(f => TYPES[f.type].maxLife && !this.watered(f)).sort(byLife),
        tend: () => of(f => TYPES[f.type].maxLife && f.life <= 3).sort(byLife),
        harvest: () => byMoney(of(f => FIELDWORK.includes(f.type))),
        haul: () => byMoney(of(f => TYPES[f.type].good && !FIELDWORK.includes(f.type))),
        repair: () => { let cheer = 0; return of(f => f.type === 'House').sort((a, b) => b.level - a.level).filter(f => cheer < MOST_CHEER && (cheer += f.level / 5)); }, // the others find something else to do
      };
      for (const kind of this.chorePriority) {
        if (!hands) break;
        for (const figure of find[kind]().slice(0, hands)) { out.push({ kind, figure }); taken.add(figure); hands--; }
      }
      return out;
    });
  }

  // ---- what goes wrong
  /** How every plant comes through the coming night, chores and all: Map of plant -> { left: its life then, loss, by, healed }, see age(). */
  #morning() {
    return this.once('morning', () => {
      const plants = this.figures.filter(f => TYPES[f.type].maxLife), was = plants.map(f => [f.level, f.life]), help = helpOf(this.plannedChores()), told = new Map();
      this.day++;
      try { this.age(help, told); return new Map(plants.map(f => [f, { loss: 0, by: [], ...told.get(f), left: f.life }])); }
      finally { this.day--; plants.forEach((f, i) => { [f.level, f.life] = was[i]; }); }
    });
  }
  /** What mills and sawmills take from a plant, water or not: null, or { loss: lives a night, days: nights until it withers, by: who takes it, healed }. */
  wearOf(f) {
    if (!TYPES[f.type].maxLife) return null;
    const { left, loss, by, healed } = this.#morning().get(f);
    return by.length && loss > 0.01 ? { loss, days: left <= 0 ? 1 : Math.ceil(f.life / loss - 1e-6), by, healed } : null;
  }
  /** What saves a plant from those who wear it down: { help, chosen: the player chose that they go on for good }. */
  #rescue(f, { by, healed }) {
    const wheat = f.type === 'Wheat', young = by.filter(o => o.level < 4), one = young.find(o => near(o, f)) ?? young[0], name = wheat ? 'mill' : 'sawmill', way = wheat ? 'sowers' : 'careful foresters';
    if (!one) return { chosen: true, help: `${tr(by.some(o => near(o, f)) ? wheat ? 'The heavy millstones beside it never stop.' : 'The big saws beside it never stop.' : wheat ? 'The heavy millstones further away never stop.' : 'The big saws further away never stop.')} ${healed || by.length > 1 ? tr(wheat ? 'Move the wheat out of reach.' : 'Move the tree out of reach.') : tr(wheat ? 'A level 4 well makes up for it, or move the wheat.' : 'A level 4 well makes up for it, or move the tree.')}` };
    if (near(one, f)) return { help: this.choosing ? tx`Raise the ${name} beside it to level 4 and choose ${way}.` : tx`Raise the ${name} beside it to level 4.` };
    return { help: this.choosing ? tx`Raise the ${name} further away to level 4 and choose ${way}.` : tx`Raise the ${name} further away to level 4.` };
  }
  /** Whether gardeners can pay tonight for everything that withers, so that it stands there again in the morning. */
  get #gardenersPay() {
    return this.replant && this.once('gardeners pay', () => {
      const night = this.#morning(), cost = this.figures.reduce((n, f) => n + (!f.grown && night.get(f)?.left <= 0 ? this.price(f.type, f.x, f.y) : 0), 0);
      return cost <= this.money - (this.wedding?.today ? this.wedding.price : 0) + Math.min(0, this.moneyProduction);
    });
  }
  /** What is wrong with a figure: null or { kind: 'dying' | 'dry' | 'worn' | 'idle' | 'workers', text, short, urgent, help, also, calm, passing }. passing: it still earns something, or will again by itself. calm: gardeners see to it, so it is no reason to call the player. dying: gone tomorrow; worn: harvested faster than it grows. help: what to do about it; also: who wears it down from further away. */
  troubleOf(f) {
    return this.batch(() => {
      const t = TYPES[f.type], say = (kind, short, text, urgent = false) => ({ kind, text, short, urgent });
      if (t.maxLife) {
        // What came by itself comes again. So does what gardeners plant: a small plant and wheat, which grows by itself, lose nothing. A raised tree starts small again.
        const calm = this.#gardenersPay;
        if (f.grown || calm && (f.level === 1 || t.selfGrows)) return null;
        const { left, loss } = this.#morning().get(f), wear = this.wearOf(f), days = Math.ceil(f.life / loss - 1e-6);
        const { help, chosen = false } = wear ? this.#rescue(f, wear) : { help: 'Bring water: a well, a sprinkler, or people without a job.' };
        const also = wear?.by.filter(o => !near(o, f)), told = (...list) => ({ ...say(...list), help, also, calm });
        // Who chose big saws knows that they cut: that is no alarm.
        if (left <= 0) return told(chosen ? 'worn' : 'dying', 'Withers tonight', tx`It withers tonight. ${help}`, !chosen && !calm);
        if (loss <= 0 || days > 4) return null;
        return told(wear ? 'worn' : 'dry', wear ? 'Worn down' : 'Dry', tx`${wear ? tx`The ${f.type === 'Wheat' ? 'mill' : 'sawmill'} wears it down` : 'It is dry'}: it withers in ${days} days. ${help}`);
      }
      if (this.slowed(f)) { const n = this.jobsOf(f) - this.crewOf(f); return say('workers', tx`Needs ${n === 1 ? '1 person' : tx`${n} people`}`, this.deserted(f) ? 'Nobody works here, so it makes nothing. Build or raise houses, or let it have workers first.' : tx`Workers here: ${this.crewOf(f)} of ${this.jobsOf(f)}. It makes that much less. Build or raise houses, or let it have workers first.`); }
      const idle = (short, text) => say('idle', short, tx`It earns nothing. ${text}`), beside = test => this.around(f, t.reach(f)).some(test);
      if (f.type === 'Mill' && !this.waterAt(f)) return idle('No water', 'Bring water with a well, a pond, a canal or a sprinkler.');
      if (t.harvests && !this.production(f).money) return f.type === 'Mill' ? idle('No wheat', 'Sow wheat beside it.') : idle('No trees', 'Plant trees or a nursery beside it.');
      if (f.type === 'Apiary' && !beside(p => TYPES[p.type].maxLife && p.life > 0)) return idle('No plants', 'Plant something beside it.');
      if (f.type === 'Apiary' && !this.production(f).money) return { ...idle('Nothing blooms', 'The flowers rest and come back by themselves. Plant something that blooms at another time of the year.'), passing: true };
      if ((f.type === 'Weaver' || f.type === 'ShepherdHut') && !this.production(f).money) return idle('No sheep', 'Build a farm near it, or lead a paved road to one.');
      if (f.type === 'Carpenter') {
        const { mills } = this.workshop(f);
        if (!mills.length) return this.uses(f).some(o => o.type === 'Sawmill') ? idle('No wood', 'The sawmills near it need trees.') : idle('No sawmill nearby', 'Build a sawmill near it, or lead a paved road to one.');
        if (!this.nearMarket(f)) return { ...say('idle', 'No market', 'It sells furniture at the door, for half the price. Lead a road from it to a market.'), passing: true };
      }
      if (f.type === 'Glassworks' && !this.kilnWood(f)) return idle('No timber', this.uses(f).some(o => o.type === 'Sawmill') ? 'The sawmills near it need trees.' : 'Build a sawmill near it, or lead a paved road to one.');
      if (f.type === 'Bathhouse' && !this.production(f).love) return say('idle', 'No homes nearby', 'Nobody comes to bathe. Build homes up to 2 tiles away.');
      if (f.type === 'InstrumentMaker' && !this.production(f).money) return idle('No ancient tree nearby', 'It has to stand up to 2 tiles away from one.');
      if (f.type === 'Museum' && !this.finds.length) return say('idle', 'Nothing to show', 'There is nothing to show yet. A dig site finds old things.');
      if (f.type === 'Sprinkler' && !this.sprays(f)) return say('idle', 'No water', 'No water reaches it. Bring some closer: a well, a pond, a canal or another sprinkler, up to 5 tiles away.');
      if (f.type === 'Stable' && this.area(f).tiles.length < 2) return say('idle', 'No good road', 'Its horses have nowhere to go. Build a paved road or a cart road beside it.');
      if (f.type === 'Market' && !this.production(f).money) return idle('No customers', 'Bring goods to the kingdom, or lead a road to houses.');
      if (f.type === 'Granary' && !this.production(f).love) return say('idle', 'Not connected', 'It does nothing yet. Lead a road from it to a mill or a farm, or sow wheat beside it.');
      return null;
    });
  }
  /** The same trouble close together is one trouble. */
  #herds(figures) {
    const left = new Set(figures), herds = [];
    for (const f of left) {
      left.delete(f);
      const herd = [f], land = landAt(f.x, f.y);
      for (const a of herd) for (const b of left) if (Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) <= 3 && landAt(b.x, b.y) === land) { left.delete(b); herd.push(b); }
      herds.push(herd);
    }
    return herds;
  }
  get #wishWaits() { return this.wish && this.wishProgress() < this.wish.target; }
  get #wishText() { const w = this.wish; return w.kind === 'build' ? tx`for ${countOf(Array(w.count).fill(w))}` : w.kind === 'grow' ? tx`for ${w.target} people` : tx`for ${w.target}% love`; }
  /**
   * What hangs over buildings and plants, the most urgent first: [{ kind, short, text, urgent, keep, figures }]. Neighbours with the same trouble share a sign.
   * keep: too important to come and go: it withers tonight, nobody works there, or it does nothing at all.
   */
  get signs() {
    if (this.over || this.finished) return [];
    return this.batch(() => {
      const out = [], byKind = new Map();
      for (const f of this.figures) {
        const t = this.troubleOf(f);
        if (!t || t.calm) continue;
        const keep = t.urgent || (t.kind === 'workers' ? this.deserted(f) : t.kind === 'idle' && !t.passing), key = `${t.kind} ${keep} ${t.kind === 'workers' ? '' : t.short}`;
        (byKind.get(key) ?? byKind.set(key, new Map()).get(key)).set(f, { ...t, keep });
      }
      for (const left of byKind.values()) for (const [f, t] of left) {
        const figures = [...left.keys()].filter(o => near(o, f)), missing = figures.reduce((n, o) => n + this.jobsOf(o) - this.crewOf(o), 0);
        for (const o of figures) left.delete(o);
        out.push({ kind: t.kind, short: t.kind === 'workers' ? tx`Needs ${some(missing, 'person', 'people')}` : t.short, urgent: t.urgent, keep: t.keep, figures });
      }
      return out.sort((a, b) => b.urgent - a.urgent || b.keep - a.keep || WORRIES.indexOf(a.kind) - WORRIES.indexOf(b.kind));
    });
  }
  /**
   * What the player should look at, the most urgent first: [{ id, kind, text, urgent, figure or figures, also, land, open }]. also: others to show with them. kind: see WORRIES.
   * open: where to see to it when it is not about a figure: 'visitor' | 'wish' | 'army' | 'sea' | 'people'.
   */
  get troubles() {
    if (this.over) return [];
    return this.batch(() => {
      const out = [], byKind = new Map(), add = (kind, id, text, urgent, more) => out.push({ id: id ? `${kind}-${id}` : kind, kind, text, urgent, ...more });
      for (const f of this.figures) {
        const t = this.troubleOf(f);
        if (t && !t.calm && t.kind !== 'workers') { const key = t.kind + t.short + (t.help ?? ''); (byKind.get(key) ?? byKind.set(key, []).get(key)).push([f, t]); }
      }
      for (const list of byKind.values()) {
        const of = new Map(list);
        for (const herd of this.#herds(of.keys())) {
          const [f] = herd, { kind, short, text, urgent } = of.get(f), more = { land: landAt(f.x, f.y).name, ...(herd.length > 1 ? { figures: herd } : { figure: f }), also: [...new Set(herd.flatMap(o => of.get(o).also ?? []))] };
          add(kind, `${f.x},${f.y}`, herd.length > 1 ? `${upper(tr(countOf(herd)))}: ${lower(tr(short))}. ${tr(text.slice(text.indexOf('. ') + 2))}` : `${tr(labelOf(f.type))}: ${lower(tr(text))}`, urgent, more);
        }
      }
      if (this.staffing < 0.95) add('workers', '', tx`Too few people for the work. Empty jobs: ${this.jobs + this.soldiers - this.population}. Build or raise houses.`, false, { open: 'people' });
      const fade = -this.loveDrift, days = Math.ceil(this.love / fade);
      if (fade > 0 && days <= 10) add('love', '', tx`Love runs out in ${some(days, 'day')}. Plant trees, or hold off on houses.`, days <= 3, { open: 'people' });
      const food = this.bars.find(b => b.id === 'food' && b.state === 'on' && b.share < 1);
      if (food) add('hunger', '', tx`Hungry people work slower, and love stops at ${Math.floor(this.ceiling)}%. Missing: ${food.parts.filter(p => p.state === 'on' && p.have < p.need).map(p => p.good.toLowerCase()).join(', ')}.`, food.share < 0.5, { open: 'goods' });
      if (this.soldiers && this.money + this.moneyProduction < Math.min(0, this.money)) add('money', '', 'There is no money to pay your soldiers tonight. Some will go home.', true, { open: 'army' });
      if (this.season.id === 'winter' && !this.goods.includes('Timber') && this.population && this.warmth < 1) add('cold', '', 'There is no timber for the stoves, so people cost more love. Build a sawmill beside trees, or buy some.', false, { open: 'people' });
      const [icy] = this.season.id === 'winter' ? [] : this.coldHomes; // where winter never ends
      if (icy) add('cold', '', tx`The homes on ${landAt(icy.x, icy.y).name} are cold. Timber keeps them warm: from any sawmill of yours, or bought.`, false, { open: 'people' });
      const wait = this.#wishWaits && this.wish.until - this.day;
      if (wait && wait <= 2) add('wish', '', tx`The wish ${this.#wishText} ends ${soon(wait)}.`, wait <= 1, { open: 'wish' });
      const { guest } = this, stay = guest && guest.until - this.day;
      if (guest && stay <= 2) add('visitor', '', tx`${this.visitor.name} is waiting for an answer, until ${stay <= 1 ? 'tonight' : 'tomorrow night'}.`, false, { open: 'visitor' });
      for (const a of this.rivals.threats) {
        const left = a.until - this.day, who = this.rivals.get(a.rival).info.name;
        add('raid', `${a.rival}-${a.land}-${a.until}`, tx`${who} ${a.kind === 'raid' ? 'raids' : 'invades'} ${a.land} ${soon(left)}: ${Math.round(a.odds * 100)}% chance that they win.`, a.odds >= 0.3, { open: 'army', land: a.land });
      }
      const queen = this.storm?.threat;
      if (queen) add('raid', 'stormwatch', tx`The Storm Queen comes to Stormwatch ${soon(queen.until - this.day)}: ${Math.round(queen.odds * 100)}% chance that she wins.`, queen.odds >= 0.3, { open: 'storm', land: 'Stormwatch' });
      const { saving } = this;
      if (saving?.ready) add('goal', '', tx`You have saved enough: ${saving.text}.`, false, { open: 'goal' });
      if (this.freeShips > 0 && !this.voyageOffer('trade').reason) add('ship', '', this.freeShips === 1 ? 'A ship lies idle. Send it trading.' : tx`${this.freeShips} ships lie idle. Send them trading.`, false, { open: 'sea' });
      return out.sort((a, b) => b.urgent - a.urgent || WORRIES.indexOf(a.kind) - WORRIES.indexOf(b.kind) || (b.figures?.length ?? 1) - (a.figures?.length ?? 1));
    });
  }
  /** What is lost when the day ends now: [{ text, figure or figures, open }], most days nothing. */
  get tonight() {
    if (this.over) return [];
    return this.batch(() => {
      const out = [], dying = this.figures.filter(f => { const t = this.troubleOf(f); return t?.kind === 'dying' && !t.calm; }), tomorrow = this.day + 1;
      if (dying.length) out.push({ text: tx`${upper(countOf(dying).replace('buildings', 'plants'))} will wither.`, ...(dying.length > 1 ? { figures: dying } : { figure: dying[0] }) });
      const love = this.love + this.loveTonight;
      if (love <= 0) out.push({ text: 'Love runs out, and the game is over.', open: 'people' });
      if (this.#wishWaits && this.wish.until <= tomorrow && !(this.wish.kind === 'love' && Math.floor(love) >= this.wish.target)) out.push({ text: tx`The wish ${this.#wishText} will be forgotten.`, open: 'wish' });
      if (this.guest?.until <= tomorrow) out.push({ text: tx`${this.visitor.name} will leave without an answer.`, open: 'visitor' });
      for (const a of this.rivals.threats) if (a.until <= tomorrow && a.odds >= 0.3) out.push({ text: tx`${this.rivals.get(a.rival).info.name} attacks ${a.land}: ${Math.round(a.odds * 100)}% chance that they win.`, open: 'army' });
      const queen = this.storm?.threat;
      if (queen?.until <= tomorrow && queen.odds >= 0.3) out.push({ text: tx`The Storm Queen comes to Stormwatch: ${Math.round(queen.odds * 100)}% chance that she wins.`, open: 'storm' });
      if (this.soldiers && this.money + this.moneyProduction < Math.min(0, this.money)) out.push({ text: 'There is no money to pay your soldiers.', open: 'army' });
      return out;
    });
  }
  /** Every figure in a row: [{ figure, land, money, love, trouble, upgrade: null | { cost, reason, money, love, payback } }]. money, love: a day; for an upgrade what the whole kingdom gains. */
  ledger() { return this.batch(() => super.ledger().map(row => ({ ...row, trouble: this.troubleOf(row.figure) }))); }

  // ---- the goal after the last crown, see wonders.js
  /** The name of the rank, or a greater one once all wonders stand. */
  get title() { return titleOf(this, RANKS[this.rank].name); }
  get wonders() { return this.batch(() => wondersOf(this)); }
  /** The board tells about this wonder from now on, or with null about none. */
  followWonder(type) { this.wonder = type ?? undefined; }

  // ---- saving up for something, and ideas for what to do next
  /** Saves up for the next level of a figure, for something of a type (land: the name of an island of the open sea, where it has a price of its own), or with null for nothing any more. */
  saveFor(what) {
    const f = what?.figure, type = f?.type ?? what?.type;
    this.goal = f ? { kind: 'upgrade', type, x: f.x, y: f.y, level: f.level } : type ? { kind: 'build', type, owned: this.count(type), ...(what.land && { land: what.land }) } : null;
  }
  /** A goal ends when it is reached, or when there is nothing left to save for. */
  #checkGoal() {
    const { goal } = this;
    if (!goal) return;
    if (goal.land && !this.lands.includes(goal.land)) return this.goal = null;
    const f = goal.kind === 'upgrade' && this.figureAt(goal.x, goal.y), n = this.count(goal.type);
    if (goal.kind === 'upgrade' ? f?.type !== goal.type || f.level !== goal.level : n > goal.owned) this.goal = null;
    else if (goal.kind === 'build' && n < goal.owned) this.goal = { ...goal, owned: n };
  }
  /** How the saving goes: null or { text, type, figure?, cost, have, days, ready, reason }. days: at the income of today, or null. */
  get saving() {
    const { goal } = this;
    if (!goal) return null;
    const figure = goal.kind === 'upgrade' ? this.figureAt(goal.x, goal.y) : undefined, info = figure && this.upgradeInfo(figure), name = labelOf(goal.type);
    const cost = figure ? info.cost : goal.land ? this.priceOn(goal.type, LANDS.find(l => l.name === goal.land)) : this.price(goal.type), left = cost - this.money, reason = info && !info.poor ? info.reason : '';
    return {
      text: figure ? tx`${name} to level ${goal.level + 1}` : goal.land ? `${tr(name)}, ${tr(goal.land)}` : name, type: goal.type, figure, cost, have: Math.max(0, Math.min(cost, Math.floor(this.money))),
      days: left <= 0 ? 0 : this.comingIn > 0 ? Math.ceil(left / this.comingIn) : null, ready: left <= 0 && !reason, reason,
    };
  }
  /**
   * The best things to do next, at most three: [{ kind: 'upgrade' | 'build' | 'choose', type, figure? or x, y, cost, short, reason }].
   * short: money still missing. Only what a few days of income can pay is worth telling.
   */
  get advice() {
    const search = this.#ideas();
    return this.over ? [] : this.batch(() => { for (;;) { const step = search.next(); if (step.done) return step.value; } });
  }
  /** The same as a search in steps, see inSteps(): in a large kingdom it takes a while. */
  adviceInSteps() { return this.inSteps(this.#ideas()); }
  *#ideas() {
    if (this.over) return [];
    const income = Math.max(10, this.moneyProduction), budget = this.money + 5 * income, tonight = this.loveDrift, falling = tonight < 0 && this.love / -tonight < 25;
    const perLove = falling ? WORTH.love : this.love < Math.min(75, this.ceiling - 1) && this.day > 10 ? WORTH.love / 2 : WORTH.love / 8; // love is worth most while it is short
    const people = (type, level) => (TYPES[type].cap?.[level - 1] ?? 0) - (TYPES[type].cap?.[level - 2] ?? 0);
    // What the weather to come asks for is worth a little more: a well before a dry spell, a wall before a storm.
    const coming = new Map(); for (const d of this.outlook(this.lookahead)) for (const type of HELPS[d.id] ?? []) if (!coming.has(type) && d.id !== 'rain' && d.id !== 'wind') coming.set(type, d.id);
    // What the bars lack: the first unit of a good that is missing altogether counts twice. Truffles come from pigs and trees, not from one more farm; but wool and milk need one.
    const lacks = new Map();
    for (const b of this.bars) if (b.state !== 'soon') for (const p of b.parts) if (p.have < p.need && p.good !== 'Truffles') {
      lacks.set(p.maker, { good: p.good, worth: (b.id === 'food' ? 0.1 * income + 40 : 0.04 * income + 20) / (p.need * b.parts.length) * (p.have ? 1 : 2) });
      if ((p.good === 'Cheese' || p.good === 'Cloth') && !this.count('Farm')) lacks.set('Farm', lacks.get(p.maker));
    }
    const ideas = [], add = (idea, cost, money, love, guests, saves = 0) => {
      const lack = lacks.get(idea.type), worth = (money + love * perLove + guests * WORTH.person + saves * 8 + (lack?.worth ?? 0)) * (coming.has(idea.type) ? 1.3 : 1), days = cost / worth;
      if (cost > budget || !(days > 0 && days < 60)) return;
      const back = money > 0 ? Math.round(cost / money) : 0, words = [];
      if (lack) words.push(tx`Your people lack ${lack.good.toLowerCase()}.`);
      if (saves) words.push(tx`Saves ${saves === 1 ? 'a plant' : tx`${saves} plants`} from drying out.`);
      if (coming.has(idea.type)) words.push(tx`${WEATHER[coming.get(idea.type)].name} is coming: this helps.`);
      if (money >= 1) words.push(tx`Brings ${cash(money)} a day${back > 0 && back < 100 ? tx` and pays for itself in ${some(Math.max(1, back), 'day')}` : ''}.`);
      if (love >= 0.1) words.push(tx`${falling ? 'Love is falling: this gives' : 'Gives'} ${Math.round(love * 10) / 10}% love a day.`);
      if (guests > 0) words.push(tx`Room for ${guests === 1 ? 'one more person' : tx`${guests} more people`}.`);
      if (words.length) ideas.push({ ...idea, cost, short: Math.max(0, Math.ceil(cost - this.money)), reason: words.join(' '), rank: days * (1 + 0.04 * income / worth) }); // small change is not worth a rich kingdom's time
    };
    for (const { figure, upgrade: u } of this.ledger()) if (u && (!u.reason || u.poor)) add({ kind: 'upgrade', type: figure.type, figure }, u.cost, u.money, u.love, people(figure.type, figure.level + 1));
    const dry = this.figures.filter(f => ['dry', 'dying'].includes(this.troubleOf(f)?.kind) && !this.watered(f));
    for (const type of this.buildable) {
      const t = TYPES[type], prices = this.prices(type), cost = Math.min(...prices.map(p => p.price));
      if (t.military || t.size || t.via && t.noLevels || !this.unlocked(type) || cost > budget || t.love < 0 && this.love + t.love < 25) continue;
      const wide = type === 'Well' || type === 'Sprinkler' ? t.reach({ level: 1 }) : -1, saved = s => dry.filter(p => Math.max(Math.abs(p.x - s.x), Math.abs(p.y - s.y)) <= wide).length;
      const look = spots => { const best = new Map(); for (const s of spots) { const n = saved(s), v = s.money + s.love * perLove + n * 8, l = landAt(s.x, s.y), land = l.shape ? l : null; if (v > (best.get(land)?.v ?? -Infinity)) best.set(land, { ...s, saves: n, v }); } return best; }; // the best place for each price
      const offer = (best, closer) => { for (const [land, s] of best) add({ kind: 'build', type, x: s.x, y: s.y, ...(closer && { closer }) }, this.priceOn(type, land), s.money, s.love, people(type, 1), s.saves); };
      const places = this.places(type), some = glance(places);
      offer(look(this.spots(type, some)), some !== places && (at => { const here = landAt(at.x, at.y); offer(look(this.spots(type, places.filter(([x, y]) => landAt(x, y) === here)))); }));
      yield;
    }
    // Where there was only a glance, the promising lands are searched tile by tile.
    for (const i of ideas.sort((a, b) => a.rank - b.rank).filter(i => i.closer).slice(0, CLOSER)) { ideas.splice(ideas.indexOf(i), 1); i.closer(i); yield; }
    ideas.sort((a, b) => a.rank - b.rank);
    // Three different things, and not only upgrades or only new buildings.
    const sort = i => TYPES[i.type].category === 'Plant' ? 'plant' : i.type; // one plant is enough
    const out = [], undecided = this.choosing && this.figures.find(f => f.level > 3 && !f.path && TYPES[f.type].paths), room = undecided ? 2 : 3;
    for (const i of ideas) if (out.length < room && !out.some(o => sort(o) === sort(i)) && (out.length < room - 1 || out.some(o => o.kind !== i.kind) || !ideas.some(o => o.kind !== i.kind))) out.push(i);
    if (undecided) out.push({ kind: 'choose', type: undecided.type, figure: undecided, cost: 0, short: 0, reason: 'It can become one of two things. You decide.' });
    return out;
  }

  // ---- gardeners
  setReplant(on) { this.replant = Boolean(on); }
  /** Puts back plants that withered and that the player had planted, at the usual price. A plant that is put back cheers nobody up: withering must not pay. */
  #putBack(died) {
    const { money, love } = this;
    let n = 0;
    for (const f of died) if (!f.grown && !this.refusal(f.type, f.x, f.y)) { this.put(f.type, f.x, f.y); n++; }
    this.love = love;
    return { n, cost: money - this.money };
  }

  /** Returns { report, tips: [{figure, kind, amount, text}], died: [figure], grown: [figure], over }. */
  nextDay() {
    const before = { money: this.money, love: this.love, people: this.population }, lines = [], tips = [], chores = this.plannedChores(), { wedding, sites, comforts, ceiling } = this, eve = this.batch(() => beforeNight(this));
    const say = (kind, text, tone = 'plain', weight = 1, more = {}) => lines.push({ kind, text, tone, weight, ...more });
    this.#steps = []; this.lowest = Math.min(0, this.money);
    if (wedding?.today) this.money -= wedding.price;
    const played = this.weather; // the weather of the day that ends now
    this.day++;
    const newSeason = this.seasonDay === 1;
    if (newSeason) { this.emit({ kind: 'season', season: this.season.id, text: this.season.text }); say('season', tx`${this.season.name} is here. ${this.season.text}`, 'plain', 3); }
    this.#weatherNews(played, say);
    this.passing = played;
    let grown;
    try { grown = this.growPlants(helpOf(chores)); } finally { this.passing = null; }
    this.#dock(tips, say); this.#landfall(say); this.#riseGround(say); this.#dig(say);

    const factor = this.incomeFactor, made = new Map(this.recount().map(p => [p.f, p]));
    for (const [figure, p] of made) {
      const money = Math.round(p.money * factor);
      if (money) tips.push({ figure, kind: 'money', amount: money, text: signedCash(money) });
      if (p.love) tips.push({ figure, kind: 'love', amount: p.love, text: signedLove(p.love) });
    }
    let earned = 0;
    const cheer = cheerOf(chores);
    for (const { kind, figure } of chores) {
      if (kind === 'harvest' || kind === 'haul') earned += (made.get(figure)?.money ?? 0) * factor / 4;
    }
    earned = Math.round(earned);
    if (chores.length) say('chores', tx`People without a job did ${some(chores.length, 'chore')}${earned ? tx` and earned ${cash(earned)}` : ''}.`, 'good', 1, { money: earned, love: cheer });
    this.earn(this.moneyProduction + earned);
    const fix = this.#repairs(played);
    if (fix) { this.money -= fix; say('weather', tx`The storm damaged homes: repairs cost ${cash(fix)}.`, 'bad', 2, { money: -fix, icon: 'w-storm' }); }
    super.addLove(this.#held(this.#loveWith(wedding) + cheer, ceiling)); // as it was foretold
    this.#useLarder(wedding?.today ? wedding.guests : 0, say);
    const died = this.clearDead();
    const back = this.replant ? this.#putBack(died) : { n: 0 }, withered = died.length === 1 ? tx`A ${labelOf(died[0].type).toLowerCase()} withered` : tx`${died.length} plants withered`;
    if (back.n) say('died', tx`${withered}. Gardeners planted ${back.n === died.length ? back.n === 1 ? 'a new one' : 'new ones' : tx`${back.n} again`} for ${cash(back.cost)}.`, 'plain', 2, { money: -back.cost });
    else if (died.length) say('died', `${withered}.`, 'bad', 2, died.length === 1 ? { figure: died[0] } : {});
    const fresh = grown.filter(f => f.grown && f.level === 1 && !died.includes(f)).length;
    if (fresh) say('grown', tx`${some(fresh, 'plant')} came up by ${fresh === 1 ? 'itself' : 'themselves'} or got fresh care.`, 'good', 1);
    if (this.money < this.lowest) {
      const leave = Math.min(this.soldiers - this.away, Math.ceil(this.soldiers / 5));
      this.money = this.lowest; this.soldiers -= leave;
      say('upkeep', leave ? tx`There is no money for soldiers: ${leave} went home.` : 'The treasury is empty.', 'bad', 3);
    }

    for (const line of this.rivals.nextDay(this) ?? []) lines.push(line);
    this.storm?.nextDay(say);
    if (this.clock?.year === this.year - 1 && this.yearDay === 1) say('stormwatch', tx`The seasons turn again on ${this.clock.land}. The Season Clock can be set for a new year.`, 'plain', 2);
    const walnut = !this.done.includes('truffles') && this.figures.flatMap(f => f.type === 'Farm' ? this.digs(f) : [])[0];
    if (walnut) say('truffles', 'Your pigs found the first truffles under a walnut tree.', 'good', 3, { figure: walnut });
    if (wedding?.today) {
      const done = ++this.weddingDays, { goal } = WEDDING;
      say('wedding', done < goal ? tx`The Great Wedding, day ${done} of ${goal}: ${wedding.guests} guests danced.` : 'The Great Wedding is complete. The whole kingdom danced!', 'good', done < goal ? 2 : 3, { money: -wedding.price });
    }
    const stood = allStand(this);
    buildOn(this, sites, say);
    if (!stood && allStand(this)) this.emit({ kind: 'wonders' });
    this.dawning = true;
    this.learn('night');
    this.settle();
    this.dawning = false;
    this.#endings(say);
    this.#afterSupper(comforts, say);
    this.#fillSea();
    if (this.sea && !this.sea.told) say('sea', 'Your ships now find new islands in the open sea. You can buy them on the page of your ships.', 'good', 3);
    if (!this.over && this.reign.year) { eve.died = died.length > 0; this.#royalNight(eve, say); }
    this.#payLoan(say);
    this.#payTaxes(say);
    if (this.staffing < 1 && !this.over) say('jobs', tx`Too few people for the work. Empty jobs: ${this.jobs + this.soldiers - this.population}.`, 'bad', 1);
    if (newSeason && this.season.id === 'winter' && !this.goods.includes('Timber')) say('cold', 'There is no timber for the stoves. Build a sawmill beside trees, or buy some.', 'bad', 3);
    const tonight = this.loveDrift;
    if (this.love > 0 && tonight < 0 && this.love < -6 * tonight) say('love', tx`${this.loveChange > this.loveProduction ? tx`Your people miss ${Math.round(-this.loveProduction)}% love a day. It fades by ${Math.round(-tonight * 10) / 10}% a night and` : 'Love'} runs out in ${some(Math.ceil(this.love / -tonight), 'day')}. Plant trees, or hold off on houses.`, 'bad', 3);
    if (this.over) { this.emit({ kind: 'lost', reason: this.homeLost ? 'home' : 'love', text: this.homeLost ? 'Your home has fallen.' : 'There is no love left.' }); say('lost', this.homeLost ? 'Your home has fallen.' : 'There is no love left.', 'bad', 4); }

    lines.sort((a, b) => b.weight - a.weight);
    for (const l of lines) l.weight = Math.min(3, l.weight);
    const report = { day: this.day, season: this.season.id, newSeason, money: Math.round(this.money - before.money), love: this.love - before.love, population: this.population - before.people, lines: lines.slice(0, 6) };
    if (report.lines.some(l => l.kind === 'sea')) this.sea = { ...this.sea, told: true };
    if (this.yearDay === 1) { report.past = this.since; this.since = this.#mark(); } // how it was a year ago
    return { report, tips, died, grown, over: this.over };
  }
  /** What the weather of a new day says to the player, when it changes. */
  #weatherNews(was, say) {
    const now = this.weather;
    if (now.id === was.id && now.severity === was.severity) return;
    if (now.id === 'fair') { say('weather', 'The weather has cleared.', 'plain', 1, { icon: 'w-fair' }); return; }
    const w = WEATHER[now.id];
    say('weather', tx`${w.name} begins, for ${now.length === 1 ? 'a day' : tx`${now.length} days`}. ${SEVERITY_NAMES[now.severity]}. ${w.text}`, w.good ? 'good' : 'bad', 2, { icon: `w-${now.id}`, detail: w.tip });
  }
  /** What a storm costs in repairs: houses below level 7, a little each, never more than a fifth of what a day brings. */
  #repairs(w) {
    const e = EFFECTS[w.id];
    if (!e?.repair || !w.k) return 0;
    const houses = this.figures.filter(f => f.type === 'House' && f.level < 7).length;
    return Math.min(Math.round(houses * e.repair * w.k * this.shield), Math.max(20, 0.2 * this.moneyProduction), Math.floor(this.money));
  }
  /** Whether a far voyage that comes home now met a storm. With weather it is no luck: a storm over the sea in its days, harder than what the ship rides out. */
  #stormed(v) {
    if (!this.hasWeather) return this.random() < (this.count('Lighthouse') ? 0.1 : 0.3);
    const guard = (this.count('Lighthouse') ? 1 : 0) + (this.drilled ? 1 : 0);
    for (let d = v.until - VOYAGES.far.days + 1; d <= v.until; d++) { const w = this.weatherOn(d); if (w.id === 'storm' && w.severity > guard) return true; }
    return false;
  }
  /** What runs out or begins with the new day: festivals, visitors and their gifts, wishes. */
  #endings(say) {
    if (this.festival && this.day >= this.festival.until) { const { games, ball, feast } = this.festival; this.festival = null; if (!feast) say('festival', ball ? 'The winter ball is over. What a time that was!' : games ? 'The games are over. What a time that was!' : 'The festival is over. What a time that was!', 'plain', 2); }
    else if (this.festival?.income && queensDays(this.festival) && this.day >= this.festival.until - queensDays(this.festival)) { this.festival = { ...this.festival, income: 0 }; say('festival', 'Work goes on as usual, but the Storm Queen dances on.', 'plain', 2); }
    for (const b of this.boosts.filter(b => this.day >= b.until)) {
      this.boosts.splice(this.boosts.indexOf(b), 1);
      if (b.money) { this.earn(b.money); say('visitor', tx`The sailors kept their word: ${cash(b.money)}.`, 'good', 2, { money: b.money }); }
      else if (b.good) say('visitor', tx`The merchant's ${b.good.toLowerCase()} is used up.`, 'plain', 1);
    }
    if (this.wish && this.day >= this.wish.until) {
      if (this.money < 0) say('wish', 'Your people take their wish back until the treasury has recovered.', 'plain', 1); // nobody could pay for it
      else {
        this.emit({ kind: 'expired', wish: this.wish });
        say('wish', 'A wish was forgotten.', 'bad', 2, { love: -4 });
        this.addLove(-4);
      }
      this.wish = null; this.nextWishDay = this.day + 2;
    } else if (!this.wish && this.money >= 0 && this.day >= this.nextWishDay && !this.over && !this.taught) {
      this.recount(); // the wish looks at the income of an ordinary day
      this.wish = this.#newWish();
      this.emit({ kind: 'wish', wish: this.wish });
    }
    if (this.old && !this.over && this.year > 1 && this.yearDay === GIFT_DAY) {
      this.recount();
      const money = giftOf(this), who = this.old.name || 'Old Kingdom';
      this.earn(money); this.addLove(GIFT_LOVE);
      say('friends', tx`A ship from ${who} brought ${cash(money)} and love from old friends.`, 'good', 2, { money, love: GIFT_LOVE, land: 'Old Kingdom' });
    }
    if (this.guest && this.day >= this.guest.until) this.#guestLeaves(); // quietly
    else if (!this.guest && this.rank > 0 && this.day >= this.nextVisitDay && !this.over) {
      this.recount(); this.#newGuest();
      const { visitor } = this;
      this.emit({ kind: 'visitor', visitor: visitor.id, text: visitor.name }); say('visitor', tx`${visitor.name} came to see you.`, 'plain', 2);
    }
    this.recount();
  }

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
