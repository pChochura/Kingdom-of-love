// The two kingdoms across the sea: how they build, trade, love and fight. Pure state, no rendering.
import { variety, goodRoom, oldRoom, LANDS, TYPES, RANKS, GOODS, ALL_GOODS, FOREIGN, COMFORTS, DIFFICULTIES, COLD, landAt, shoreSides, Kingdom } from './kingdom.js';
import { tx } from './lang.js';

// brings: goods their merchants bring from far away once they have a market or a harbour.
export const RIVALS = [
  { id: 'rosmere', name: 'Rosmere', ruler: 'Queen Odile', character: 'trader', color: '#2f9c95', land: 'Rosmere', brings: ['Timber', 'Honey', 'Pearls'], text: 'A town of merchants. Queen Odile loves a good bargain and a good party.' },
  { id: 'ironholt', name: 'Ironholt', ruler: 'Lord Garrick', character: 'warlord', color: '#8c3b3b', land: 'Ironholt', brings: ['Stone'], text: 'A town of soldiers. Lord Garrick respects strength, and does not like to be ignored.' },
];

// How each ruler thinks. taste: what they like to build. soldiers: share of their people under arms. warm: where relation drifts to by itself when
// neglected, and how fast. angry: the relation at which they go to war.
const CHARACTERS = {
  trader: {
    taste: { Market: 2, Inn: 1.8, Fishery: 1.6, Harbour: 1.5, Apiary: 1.3, Plaza: 1.4, Sawmill: 0.6, Mill: 0.8 },
    soldiers: 0.12, towers: 35, relation: 10, neglect: 0.4, floor: -30, angry: -70, streets: [2, 6],
    start: ['House', 'House', 'Well', 'Fishery', 'House', 'Tree', 'House', 'Market', 'Pond', 'House', 'House', 'Fishery', 'Tree', 'House', 'Harbour', 'House', 'Conifer', 'House', 'Inn', 'House', 'House', 'Tree'],
  },
  warlord: {
    taste: { Sawmill: 1.6, Mill: 1.8, Granary: 1.2, Library: 0.6, Inn: 0.7, Apiary: 0.7 },
    soldiers: 0.16, towers: 40, relation: -5, neglect: 0.8, floor: -65, angry: -50, streets: [3, 7],
    start: ['House', 'House', 'Sawmill', 'Tree', 'Tree', 'House', 'Fishery', 'House', 'Barracks', 'House', 'Mill', 'Wheat', 'Well', 'Wheat', 'House', 'House', 'Watchtower', 'Market', 'House', 'Conifer', 'House', 'Fishery', 'House', 'House', 'Tree'],
  },
};
// What a tile is worth to a figure, by its neighbours. Keeps homes in the green and noise away from them.
const LIKES = {
  House: { Tree: 2, Conifer: 2, Pond: 2, Plaza: 2, House: 0.4, Sawmill: -4, Mill: -4, Quarry: -4, Barracks: -1 },
  Sawmill: { Tree: 2, Conifer: 2, Nursery: 2, House: -2.5, Mill: 1 },
  Mill: { Wheat: 2, Well: 3, Pond: 3, House: -2.5, Sawmill: 1 },
  Tree: { House: 1, Sawmill: 1.5, Well: 1, Pond: 1, Tree: 0.3 },
  Conifer: { House: 1, Sawmill: 1.5, Well: 1, Pond: 1, Tree: 0.3 },
  Wheat: { Mill: 3, Farm: 2, Well: 1, Pond: 1.5, House: -0.5 },
  Well: { Mill: 2, Wheat: 1, Tree: 1, Conifer: 1 },
  Pond: { Road: -3, House: 1, Wheat: 1, Mill: 1.5, Tree: 0.5 },
  Farm: { Wheat: 1.5, Mill: 1, House: -0.3 },
  Apiary: { Tree: 1, Conifer: 1, Wheat: 1 },
  Nursery: { Tree: 1, Conifer: 1, Sawmill: 1.5 },
  Barracks: { House: -1, Barracks: 1, Watchtower: 1 },
  Watchtower: { Watchtower: -4, Wall: 1, Landing: 2 },
};
/** Only who rules the Isles of Love is great enough for a whole kingdom to join. */
const ISLES = RANKS.findIndex(r => r.name === 'Isles of Love');
/** Admiration stops here before that. */
export const CHARMED = 60;
const CROWDS = ['Fishery', 'Apiary', 'Watchtower', 'Nursery', 'Farm']; // share something with their own kind nearby
// Dollars a day the first copy is expected to be worth once what it needs stands beside it.
const HOPE = { Well: 6, Wheat: 3, Tree: 2, Conifer: 3, Pond: 6, Nursery: 8, Farm: 8, Harbour: 30, Mill: 12, Sawmill: 6 };
const STAPLE = { Timber: 15, Flour: 20, Fish: 20, Honey: 25, Wine: 40, Stone: 45, Pearls: 60, Furniture: 40, Cloth: 35, Cheese: 30, Truffles: 50, Spices: 60, Iron: 50 }; // what a kingdom gives for one unit of goods it has none of

const DEALS_EACH = 3, CREW = 10; // soldiers aboard one ship
// TRADE. An offer is always seen from the player's side, per day: { out, in, money, days }. out: what the player gives, in: what they get, both { good, n } or null.
// money above 0 is paid to the player, below 0 by them. Prices of a good are sums over its units, counted from what the same two already trade, so many
// small deals never pay better than one big one. A good goes one way only, in or out, or the two rivals could be played against each other.
const TERMS = [5, 10, 20], REST = 3; // days a deal can run; days a refused good is not talked about, and a counter offer stands
const MERCHANTS = 4; // units of each good their merchants bring a day
const STEEP = 8; // how fast the chance falls when the price gets worse
const LIKELY = 0.75, SURE = 0.9; // the chance a proposed price starts with, and what a counter offer is worth to them
const LAUGH = -5; // below this nobody even thinks about an offer
const HEARTY = new Set(['Stone', 'Flour', 'Fish', 'Cheese']); // what soldiers need
const GRACE = 15; // days after waking without any attack
const MARCH = { raid: 2, invade: 3 };
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const key = (x, y) => (y + 512) * 1024 + x + 512;
const needs = (have, cost) => have < cost ? tx`You need $${Math.ceil(cost - have)} more.` : '';
const people = n => n === 1 ? '1 soldier' : tx`${n} soldiers`;
const list = names => names.length < 2 ? names.join('') : tx`${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
const CITY = RANKS.find(r => r.name === 'City').population;
/** What only the player's people know how to make. */
const SECRETS = new Set(['PavedRoad', 'CartRoad', 'Stable', 'Cherry', 'Walnut', 'Clover', 'Wildflowers', 'Heather', 'Pasture', 'Carpenter', 'Weaver', 'ShepherdHut']);
const whole = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;
const goods = (g, n) => ({ good: g, n });
/** One side of an offer: null, { good, n }, or undefined when it is neither. */
const sideOf = s => s === null || s === undefined ? null : ALL_GOODS.includes(s.good) && whole(s.n, 1, 999) ? goods(s.good, s.n) : undefined;
/** An offer with nothing else in it, or null when it makes no sense. Who only gives never pays on top, who only gets is never paid. */
function offerOf(o) {
  const out = sideOf(o?.out), into = sideOf(o?.in), money = o?.money, days = o?.days;
  if (out === undefined || into === undefined || !out && !into || !whole(money, -1e9, 1e9) || !TERMS.includes(days) || !into && money < 0 || !out && money > 0) return null;
  return { out, in: into, money: money || 0, days };
}
const landNamed = name => LANDS.find(l => l.name === name);

/** The chance that an attack succeeds. One formula for every battle, shown to the player exactly as it is used. */
export const oddsOf = (attack, defence) => attack <= 0 ? 0 : attack ** 2 / (attack ** 2 + defence ** 2);
/** What soldiers are worth in an attack: happy people fight better, from 80% to 120%. */
const strength = (kingdom, soldiers) => soldiers * (0.8 + kingdom.love / 250);

const ATTITUDES = [{ from: 60, name: 'Devoted' }, { from: 20, name: 'Friendly' }, { from: -10, name: 'Neutral' }, { from: -40, name: 'Cold' }, { from: -100, name: 'Hostile' }];

export class Rival extends Kingdom {
  constructor(info, seed) {
    super([info.land], seed);
    Object.assign(this, {
      id: info.id, info, relation: CHARACTERS[info.character].relation, admiration: 0, status: 'free', atWar: false, soldiers: 0, away: 0, love: 60,
      deals: [],        // with the player, see Rivals.deals
      trust: 0,         // -10 to 10: deals the player saw through or broke
      lastKind: 1, lastGift: -99, lastFeast: -99, // days
      request: null,    // null | { money, until }: they asked for help
      nextRequest: 0, warSince: 0, nextAttack: 0, truce: 0, wins: 0,
    });
  }
  get mind() { return CHARACTERS[this.info.character]; }
  /** How they feel about the player, in a word. */
  get attitude() { return this.atWar ? 'At war' : ATTITUDES.find(a => this.relation >= a.from).name; }
  /** Still a kingdom of its own. */
  get independent() { return this.status === 'free' || this.status === 'ally'; }
  /** The same ranks as the player's, and a City from the start. */
  unlocked(type) { return Boolean(TYPES[type].land) || RANKS.some(r => r.unlocks.includes(type) && r.population <= Math.max(CITY, this.population)); }
  /** Their towns grow outwards: they only build beside what they have. */
  obstacle(type, x, y) { return super.obstacle(type, x, y) || (this.isAvailable(x, y) ? '' : 'Too far from the town.'); }
  /** They still make room for more people with every level of a church, granary, sawmill or mill: without it they would build more churches and grow much richer. */
  capacity(f) { return oldRoom(f) ?? super.capacity(f); }
  /** What their merchants bring. */
  get brought() { return this.figures.some(f => f.type === 'Market' || f.type === 'Harbour') ? this.info.brings : []; }
  /** Kinds the player sells them, and what their merchants bring. */
  get bought() { return [...this.deals.flatMap(d => d.out?.good ?? []), ...this.brought]; }
  get wants() { return GOODS.filter(g => !this.goods.includes(g)); }
  /** The bigger the town, the more of what only they have. */
  get made() {
    return this.once('all made', () => {
      const own = Object.keys(FOREIGN).find(g => FOREIGN[g] === this.id), { population } = this;
      return population ? { ...super.made, [own]: 1 + Math.floor(population / 20) } : super.made;
    });
  }
  /** Everything they can use or sell: what they make and what their merchants bring. */
  get supply() { const all = { ...this.made }; for (const g of this.brought) all[g] = (all[g] ?? 0) + MERCHANTS; return all; }
  /** Deals with the player, see Rivals.flowsOf, and the merchants. */
  get flows() {
    const { in: into, out } = this.dealFlows?.() ?? { in: {}, out: {} };
    for (const g of this.brought) into[g] = (into[g] ?? 0) + MERCHANTS;
    return { in: into, out };
  }
  /** A ruler sells up to half of everything, also what merchants bring, before the people get the rest. */
  get stock() {
    return this.once('all stock', () => {
      const { supply } = this;
      return super.stock.map(s => ({ ...s, spare: Math.max(s.spare, Math.ceil((supply[s.good] ?? 0) / 2) - s.promised) }));
    });
  }

  // ---- the planner
  /** Tiles kept free for streets: a high street inland from the landing, and lanes across it. In building order. */
  streets(land) {
    const { landing } = land, [sx, sy] = shoreSides(landing.x, landing.y)[0], on = (x, y) => landAt(x, y) === land, out = [];
    // A tile on the edge is worth more to a fishery than to a street.
    const inner = (x, y) => on(x - 1, y) && on(x + 1, y) && on(x, y - 1) && on(x, y + 1);
    for (let i = 1; i < land.size - 1; i++) {
      const x = landing.x - sx * i, y = landing.y - sy * i;
      if (!inner(x, y)) break;
      out.push([x, y]);
      if (this.mind.streets.includes(i)) for (let j = 1; j < land.size; j++) for (const s of [1, -1])
        if (inner(x + sy * j * s, y + sx * j * s)) out.push([x + sy * j * s, y + sx * j * s]);
    }
    return out;
  }
  /** What the planner knows about the town, worked out once per decision. */
  survey() {
    const at = new Map(this.figures.map(f => [key(f.x, f.y), f])), tiles = [], roads = [];
    for (const land of this.lands.map(landNamed)) {
      const kept = new Set();
      for (const [x, y] of this.streets(land)) { kept.add(key(x, y)); if (!at.has(key(x, y)) && this.canPlace(x, y, 'Road')) roads.push([x, y]); }
      const paved = (x, y) => at.get(key(x, y))?.type === 'Road';
      for (let i = 0; i < land.size ** 2; i++) {
        const x = land.x + i % land.size, y = land.y + Math.floor(i / land.size), there = at.get(key(x, y));
        if (there && !there.grown || kept.has(key(x, y)) || !this.canPlace(x, y)) continue;
        const near = [];
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const f = at.get(key(x + dx, y + dy)); if (f && (dx || dy)) near.push(f.type); }
        tiles.push({ x, y, near, front: paved(x - 1, y) || paved(x + 1, y) || paved(x, y - 1) || paved(x, y + 1), shore: shoreSides(x, y).length > 0, far: Math.hypot(x - land.landing.x, y - land.landing.y) });
      }
    }
    return { tiles, roads };
  }
  /** The best tile for a type, or null. Buildings stand along the streets, plants behind them. */
  site(type, { tiles }) {
    const t = TYPES[type], likes = LIKES[type] ?? {}, edge = t.military && type !== 'Barracks', building = t.road && !t.shore && !edge;
    let best = null, top = -Infinity;
    for (const s of tiles) {
      if (building && !s.front || t.shore && !s.shore || edge && !s.shore) continue;
      let v = -(edge ? 0.6 : 0.12) * s.far;
      for (const n of s.near) v += likes[n] ?? 0;
      if (!building && s.front) v -= t.shore ? -0.5 : 1.5;
      if (building && s.shore) v -= 0.5;
      if (CROWDS.includes(type)) for (const f of this.figures) if (f.type === type && Math.abs(f.x - s.x) <= 2 && Math.abs(f.y - s.y) <= 2) v -= 3;
      if (v > top && this.canPlace(s.x, s.y, type)) { top = v; best = s; }
    }
    return best;
  }
  /** What the town makes a day, in dollars. Love counts for a lot until there is enough to get through a winter, and for little beyond that. */
  worth() {
    this.recount();
    const { love, loveProduction, moneyProduction, population } = this, cold = this.season.id === 'winter' || this.goods.includes('Timber') ? 0 : this.drain * (COLD - 1);
    const spare = loveProduction - cold - (2 + population * 0.05 + Math.max(0, 70 - love) / 5);
    const dear = (10 + Math.max(0, moneyProduction) / 40) * (love < 40 ? 2 : 1);
    return moneyProduction + (spare < 0 ? spare * dear : Math.min(spare, 20) * dear / 12) + population * (1.5 + moneyProduction / 300);
  }
  /** One evening of planning: tries a handful of changes on the town itself, takes them back, and does the best few of them, or saves up. */
  think(most) {
    const town = this.survey(), { taste } = this.mind, now = this.worth(), purse = this.money + 3 * this.moneyProduction;
    // Streets first when there is nowhere left to build along them.
    if (town.roads.length && town.tiles.filter(s => s.front).length < 5) { for (const at of town.roads.slice(0, most)) this.place('Road', ...at); return; }
    const ideas = [];
    const idea = (cost, value, liking, go) => ideas.push({ cost, score: value / Math.max(cost, 1) * liking, go });
    const types = Object.keys(TYPES).filter(t => { const k = TYPES[t]; return !k.fixed && !k.military && t !== 'Road' && t !== 'Canal' && !SECRETS.has(t) && this.unlocked(t) && this.price(t) <= purse; });
    // Look at some of the types each night, favourites more often.
    for (const type of types.map(t => [t, this.random() * (taste[t] ?? 1)]).sort((a, b) => b[1] - a[1]).slice(0, this.loveProduction < 0 ? 6 : 4).map(a => a[0])) {
      const s = this.site(type, town);
      if (!s) continue;
      const t = TYPES[type], f = { type, x: s.x, y: s.y, level: 1, ...(t.maxLife && { life: 9 }) }, there = this.figures.findIndex(o => o.x === s.x && o.y === s.y), old = this.figures[there];
      if (old) this.figures.splice(there, 1);
      this.figures.push(f); // last, so the kingdom sees that its list changed
      const gain = this.worth() - now + (this.count(type) ? 0 : HOPE[type] ?? 0) + (this.love < 50 ? t.love / 4 : 0);
      this.figures.pop();
      if (old) this.figures.splice(there, 0, old);
      idea(this.price(type), gain, taste[type] ?? 1, () => this.place(type, s.x, s.y));
    }
    const able = this.figures.filter(f => { const t = TYPES[f.type]; return !t.noLevels && !t.military && !t.selfGrows && f.level < t.cost.length && t.cost[f.level] <= purse; });
    for (let i = 0; i < 4 && able.length; i++) {
      const f = able.splice(Math.floor(this.random() * able.length), 1)[0], info = this.upgradeInfo(f);
      if (!info.cost || !info.ok && info.cost <= this.money) continue; // something else than money is missing
      f.level++; const gain = this.worth() - now; f.level--;
      idea(info.cost, gain, taste[f.type] ?? 1, () => this.upgrade(f));
    }
    this.recount();
    for (const { cost, go } of ideas.filter(i => i.score > 0.004).sort((a, b) => b.score - a.score).slice(0, most)) if (cost > this.money || !go()) break;
  }
  /** Soldiers, towers and walls, as many as the ruler wants. */
  arm(game) {
    const mind = this.mind, want = Math.min(Math.round(this.population * mind.soldiers), 3 + Math.round(game.population * 0.3));
    if (this.soldiers < want && this.soldiers < this.soldierRoom && this.staffing > 0.5 && !this.trainOffer(1).reason) { this.train(1); return; }
    const type = this.soldiers < want && this.soldiers >= this.soldierRoom ? 'Barracks' : this.count('Watchtower') < Math.floor(this.population / mind.towers) ? 'Watchtower'
      : this.info.character === 'warlord' && this.count('Wall') < Math.min(6, this.population / 8) ? 'Wall' : null;
    if (!type || !this.unlocked(type)) return;
    const purse = this.money * (this.atWar ? 1 : 0.6), f = this.figures.filter(f => f.type === type).sort((a, b) => a.level - b.level)[0];
    // Bigger barracks and towers before more of them, but not so big that nobody could ever take the town.
    if (f && type !== 'Wall' && f.level < 2) { const info = this.upgradeInfo(f); if (info.ok && info.cost <= purse) this.upgrade(f); return; }
    const s = this.price(type) <= purse && this.site(type, this.survey());
    if (s) this.place(type, s.x, s.y);
  }
  settle() { if (!this.founding) super.settle(); }
  /** Puts up the town the player finds when the fog lifts: bought at the usual prices, from what the settlers brought. */
  found(peaceful) {
    const { landing } = landNamed(this.info.land);
    this.figures = [{ type: 'Landing', x: landing.x, y: landing.y, level: 1 }];
    this.money = 20000; this.founding = true; // no need to count the income after every house
    for (const type of this.mind.start) {
      if (peaceful && TYPES[type]?.military) continue;
      let town = this.survey();
      while (town.roads.length && town.tiles.filter(s => s.front).length < 4) { this.place('Road', ...town.roads[0]); town = this.survey(); }
      const s = TYPES[type] && this.site(type, town);
      if (s) this.place(type, s.x, s.y);
    }
    if (!peaceful) this.soldiers = Math.min(this.soldierRoom, this.info.character === 'warlord' ? 3 : 1);
    for (const [i, f] of this.figures.entries()) if (['Fishery', 'Market', 'Inn'].includes(f.type) || f.type === 'House' && i % 2) this.upgrade(f);
    this.founding = false; this.money = 2500; this.love = 80; this.settle();
  }
  /** One night: a day's work and a little building. The player's income sets the pace, so nobody is left behind or runs away. */
  night(game) {
    this.day = game.day;
    this.growPlants(); this.recount();
    // Their harbours trade along the coast just like the player's ships.
    const ships = this.figures.reduce((n, f) => n + (TYPES[f.type].ships?.[f.level - 1] ?? 0), 0);
    this.money = Math.max(0, this.money + this.moneyProduction + ships * (15 + 12 * this.goods.length));
    this.addLove(this.loveChange);
    const feast = 60 + 6 * this.population;
    if (this.love < 45 && this.money >= feast) { this.money -= feast; this.addLove(10); }
    this.clearDead(); this.settle();
    const ahead = this.moneyProduction / (game.moneyProduction * (this.mind === CHARACTERS.trader ? 1 : 0.8) + 60);
    // What they owe the player tomorrow is not spent tonight.
    const due = Math.min(this.money, this.deals.reduce((n, d) => n + Math.max(0, d.money), 0));
    this.money -= due;
    if (DIFFICULTIES[game.difficulty].raids && this.day % 2) this.arm(game);
    if (ahead < 1 || this.random() < 0.25) this.think(ahead < 0.5 ? 4 : ahead < 0.8 ? 3 : 1);
    this.money += due;
    this.money = Math.min(this.money, 1000 + 8 * Math.max(0, this.moneyProduction)); // the rest goes into the ruler's wardrobe
  }

  toJSON() {
    const { id, lands, figures, money, love, day, seed, relation, admiration, status, atWar, soldiers, lastKind, lastGift, lastFeast, request, nextRequest, warSince, nextAttack, truce, wins, trust } = this;
    return { id, lands, figures, money, love, day, seed, relation, admiration, status, atWar, soldiers, lastKind, lastGift, lastFeast, request, nextRequest, warSince, nextAttack, truce, wins, trust };
  }
}

export class Rivals {
  #game;
  #supply = {}; // what each rival has to give, by id; it only changes at night and in battles
  constructor(game, saved) {
    this.#game = game;
    this.awake = false; this.wokeDay = 0;
    this.homeLost = null; // id of the rival who took Home; that ends the game
    this.deals = [];      // { id, rival, out, in, money, since, until, told?, old? }, see offerOf; told: the player knows that it runs short; old: from before goods had amounts
    this.counters = [];   // counter offers: { id, rival, out, in, money, days, until }
    this.rests = [];      // { rival, good, until }: goods nobody wants to talk about after a refusal
    this.armies = [];     // { id, rival, own, kind, land, soldiers, leave, until, back }; back is set once they fought or turned around
    this.visits = [];     // { id, rival, leave, until }
    this.nextId = 1;
    this.list = RIVALS.map((info, i) => new Rival(info, (game.seed + 7919 * (i + 1)) % 2147483646 + 1));
    if (saved !== undefined && saved !== null) this.#load(saved);
    this.#hold();
  }
  get(id) { return this.list.find(r => r.id === id); }
  get figures() { return this.kingdoms.flatMap(r => r.figures); }
  /** Rivals that still have a kingdom of their own, for the world to draw. */
  get kingdoms() { return this.awake ? this.list.filter(r => r.independent) : []; }
  /** Rivals allied, joined or conquered. */
  get won() { return this.list.filter(r => r.status !== 'free').length; }
  /** Kinds of goods that come from rivals. What only they have is no ware for markets and ships. */
  get goods() { const into = this.flows.in; return GOODS.filter(g => into[g]); }
  /** What all deals together bring a day. */
  get tradeMoney() { return this.#carried().reduce((s, c) => s + c.money, 0); }
  /** What all deals move a day, from the player's side: { in: { good: n }, out: { good: n } }. */
  get flows() { return this.#flowsOf(); }
  #flowsOf(r) {
    const all = { in: {}, out: {} };
    for (const { d, out, in: into } of this.#carried()) if (!r || d.rival === r.id) {
      if (out) all.out[d.out.good] = (all.out[d.out.good] ?? 0) + out;
      if (into) all.in[d.in.good] = (all.in[d.in.good] ?? 0) + into;
    }
    return r ? { in: all.out, out: all.in } : all;
  }
  /** Ships of the player that carry soldiers. */
  get shipsAway() { return this.armies.filter(a => a.own).reduce((n, a) => n + Math.ceil(a.soldiers / CREW), 0); }
  get rules() { return DIFFICULTIES[this.#game.difficulty]; }

  /** Whose land is whose, and who is at sea. The player holds everything no rival does. */
  #hold() {
    const g = this.#game, taken = new Set(this.list.flatMap(r => r.lands));
    if (this.homeLost) taken.add('Home');
    g.lands = LANDS.map(l => l.name).filter(n => !taken.has(n));
    const sum = list => list.reduce((n, a) => n + a.soldiers, 0);
    g.away = sum(this.armies.filter(a => a.own));
    for (const r of this.list) {
      r.away = sum(this.armies.filter(a => !a.own && a.rival === r.id));
      r.deals = this.deals.filter(d => d.rival === r.id);
      r.dealFlows = () => this.#flowsOf(r);
      this.#supply[r.id] = r.batch(() => r.supply);
    }
  }
  #say(kind, r, text, more) { this.#game.emit({ kind, rival: r?.id, text, ...more }); }
  #like(r, n) { r.relation = clamp(r.relation + n, -100, 100); if (n > 0) r.lastKind = this.#game.day; }
  #admire(r, n) { r.admiration = clamp(r.admiration + n, 0, Math.max(r.admiration, this.#game.rank >= ISLES ? 100 : CHARMED)); }
  /** War makes people sad, but never so sad that a single battle ends the game. */
  #grieve(n) { const g = this.#game, less = Math.round(Math.min(n, Math.max(0, g.love - 15)) * 10) / 10; g.addLove(-less); return less; }
  /** Why nothing can be arranged with this rival at all. */
  #closed(r) { return !this.awake ? 'You have not met them yet.' : r.status === 'joined' ? tx`${r.info.name} is part of your kingdom.` : r.status === 'conquered' ? tx`You conquered ${r.info.name}.` : ''; }

  wake() {
    if (this.awake) return;
    const g = this.#game;
    this.awake = true; this.wokeDay = g.day;
    for (const r of this.list) {
      r.day = g.day; r.found(!this.rules.raids);
      r.lastKind = g.day; r.nextRequest = g.day + 8 + Math.floor(r.random() * 8); r.nextAttack = g.day + GRACE;
      if (!this.rules.raids) r.relation = Math.max(r.relation, 5);
    }
    this.#hold();
    this.#say('rivalsAwake', this.list[0], tx`The fog has lifted. Two kingdoms lie across the sea: ${list(this.list.map(r => tx`${r.info.name} of ${r.info.ruler}`))}.`);
  }

  // ---- trade
  /** What the player's markets earn more with this kind of goods than without. */
  #marketGain(good) {
    const g = this.#game, others = g.goods.filter(k => k !== good).length, now = g.figures.reduce((s, f) => f.type === 'Market' ? s + g.production(f).money : s, 0);
    return others ? now * (variety(others + 1) - variety(others)) / variety(g.goods.length) : 0;
  }
  /** Units of a good that run between the player and a rival. side: 'in' or 'out'. */
  #running(r, side, good) { return r.deals.reduce((n, d) => d[side]?.good === good ? n + d[side].n : n, 0); }
  /** How many units of a good a rival would like to have from the player, deals and all: those without any want some, a town whose people miss something wants more. */
  #wish(r, good) {
    const has = this.#supply[r.id], c = COMFORTS.find(c => c.goods.includes(good)), need = c && r.comforts.find(o => o.id === c.id)?.need || 0;
    const gap = Math.max(0, need - (c?.goods.reduce((n, g) => n + (has[g] ?? 0), 0) ?? 0)), lacks = !has[good];
    return { lacks, n: !lacks ? Math.min(gap, Math.ceil(need / 3)) : c ? Math.max(2, Math.ceil(gap / 2)) : FOREIGN[good] ? 0 : 1 + Math.floor(r.population / 25) };
  }
  /** What a rival gives for n more units a day. The richer they are the more, and less for every further unit. */
  #worthTo(r, { good, n }) {
    const had = this.#running(r, 'out', good), wish = this.#wish(r, good).n, first = STAPLE[good] * (1 + Math.max(0, r.moneyProduction) / 500);
    let sum = 0;
    for (let k = had + 1; k <= had + n; k++) sum += first * (k <= wish ? 1 - (k - 1) / wish / 2 : 0.6 ** (k - wish) / 2);
    return sum;
  }
  /** What a rival wants for n more units a day. Two are cheap; more of it, and what nobody else has, costs what a rich kingdom can pay. A new kind for the player's markets has its price too. */
  #costOf(r, { good, n }, days) {
    const g = this.#game, had = this.#running(r, 'in', good), has = Math.max(1, this.#supply[r.id][good] ?? 0), rich = 1 + Math.max(0, g.moneyProduction) / 1000;
    let sum = 0;
    for (let k = had + 1; k <= had + n; k++) sum += 0.3 * STAPLE[good] * (k <= 2 && !FOREIGN[good] ? 1 : rich * (1 + k / has / 2));
    const fresh = !FOREIGN[good] && !g.made[good] && !this.deals.some(d => d.in?.good === good && d.until >= g.day + days);
    return sum + (fresh ? 0.55 * this.#marketGain(good) : 0);
  }
  /** Friends get better prices for what stands ready. */
  #kind(r) { return r.status === 'ally' ? 0.8 : 1 - r.relation / 500; }
  /** What a rival can still pay the player a day, besides the deals that run. */
  #purse(r) { return Math.floor(120 + Math.max(0, r.moneyProduction) / 4 + r.money / 100 - r.deals.reduce((n, d) => n + Math.max(0, d.money), 0)); }

  /** Why this offer cannot become a deal, or ''. counter: it is their own answer, so nothing has to rest. */
  #refusal(r, o, counter = false) {
    const g = this.#game, name = r.info.name, low = side => side.good.toLowerCase();
    const no = this.#closed(r) || (r.atWar ? 'You are at war.' : r.relation < -40 ? tx`${r.info.ruler} does not trade with you.` : r.deals.length >= DEALS_EACH ? 'All their ships are busy with your deals.' : '');
    if (no) return no;
    if (!o) return 'Choose what you give and what you get.';
    if (o.out && o.out.good === o.in?.good) return 'Choose two different goods.';
    const spare = (k, side) => k.stock.find(s => s.good === side.good).spare;
    for (const side of counter ? [] : [o.out, o.in]) { const wait = side && this.resting(r.id, side.good); if (wait) return tx`They do not want to talk about ${low(side)} for ${wait} more ${wait === 1 ? 'day' : 'days'}.`; }
    if (o.out) {
      const n = spare(g, o.out);
      if (n < o.out.n) return n ? tx`You can spare only ${n} ${low(o.out)} a day.` : tx`You have no ${low(o.out)} to spare.`;
      if (this.deals.some(d => d.in?.good === o.out.good)) return tx`You buy ${low(o.out)} yourself, so you cannot sell it.`;
    }
    if (o.in) {
      const n = spare(r, o.in);
      if (n < o.in.n) return n ? tx`${name} can spare only ${n} ${low(o.in)} a day.` : tx`${name} has no ${low(o.in)} to spare.`;
      if (this.deals.some(d => d.out?.good === o.in.good)) return tx`You sell ${low(o.in)} already, so you cannot buy it.`;
    }
    if (o.money < 0) return needs(g.money, -o.money);
    const most = Math.min(this.#purse(r), Math.floor(r.money));
    return o.money > most ? most > 0 ? tx`${name} can pay at most $${most} a day.` : tx`${name} cannot pay at the moment.` : '';
  }
  /**
   * How a rival looks at an offer: a function from its money to what speaks for and against it, as [{ by, text }]. The sum of all `by` decides, see chanceOf;
   * it never grows when the player asks for more.
   */
  #judge(r, { out, in: into, days }) {
    const value = out ? this.#worthTo(r, out) : 0, cost = into ? this.#costOf(r, into, days) : 0, size = Math.max(value, cost, 5), rest = [];
    const add = (by, text) => { if (Math.abs(by) >= 0.05) rest.push({ by, text }); };
    if (out) {
      const good = out.good.toLowerCase(), wish = this.#wish(r, out.good), open = Math.max(0, wish.n - this.#running(r, 'out', out.good));
      if (open >= out.n) add(wish.lacks ? 0.5 : 0.3, wish.lacks ? tx`They have no ${good} of their own.` : tx`They need more ${good}.`);
      else add(-0.6 * (1 - open / out.n), tx`They do not need that much ${good}.`);
    }
    if (into) {
      const good = into.good.toLowerCase(), part = into.n / Math.max(1, r.stock.find(s => s.good === into.good).spare);
      if (part <= 0.35) add(0.2, tx`They have plenty of ${good}.`); else if (part > 0.7) add(-0.3, tx`They would have little ${good} left.`);
    }
    add(r.status === 'ally' ? 1.2 : r.relation / 100 * 1.2, r.status === 'ally' ? 'You are allies.' : r.relation > 0 ? tx`${r.info.ruler} likes you.` : tx`${r.info.ruler} does not like you much.`);
    add(r.trust * 0.06, r.trust > 0 ? 'You kept your word in earlier deals.' : 'You broke a deal before.');
    if (r.info.character === 'trader') add(days === 20 ? 0.4 : days === 5 ? -0.2 : 0, days === 20 ? tx`${r.info.ruler} loves long deals.` : tx`${r.info.ruler} finds short deals a bother.`);
    else {
      if (days === 20) add(-0.2, tx`${r.info.ruler} does not like to be bound for long.`);
      if (out && HEARTY.has(out.good)) add(0.4, tx`${r.info.ruler} always needs ${out.good.toLowerCase()} for the soldiers.`);
    }
    const owed = r.deals.reduce((n, d) => n + Math.max(0, d.money), 0), purse = Math.max(1, this.#purse(r) + owed);
    const at = money => {
      const good = (value - cost - money) / size, by = 0.8 + STEEP * good, all = [...rest]; // how much better than fair the price is for them
      all.push({ by, text: good >= 0.15 ? 'The price is very good for them.' : by >= 0 ? 'The price is fair.' : good > -0.35 ? out ? 'You want a little too much.' : 'You offer a little too little.' : out ? 'You want far too much.' : 'You offer far too little.' });
      if (money > 0) { const heavy = -0.9 * Math.min(1, (money + owed) / purse) ** 2; if (heavy <= -0.05) all.push({ by: heavy, text: 'That is a lot of money for them.' }); }
      return all;
    };
    return { at, fair: value - cost, size };
  }
  /** The most money the player can ask for (or the least they have to pay) with at least this chance. */
  #moneyFor(r, o, chance) {
    const { at, fair, size } = this.#judge(r, o), goal = Math.log(chance / (1 - chance)), enough = m => at(m).reduce((n, w) => n + w.by, 0) >= goal;
    let lo = Math.floor(fair - 2 * size), hi = Math.ceil(fair + 2 * size); // lo is always enough
    while (hi - lo > 1) { const mid = Math.floor((lo + hi) / 2); if (enough(mid)) lo = mid; else hi = mid; }
    return clamp(lo, o.out ? o.in ? -1e9 : 0 : -1e9, o.out ? Math.max(0, this.#purse(r)) : 0) || 0;
  }
  /** Works something out about the player and a rival, everything only once. */
  #ask(r, work) { return this.#game.batch(() => r.batch(work)); }

  /** What a rival would say to an offer: { ok, reason, chance, why: [{ good, text }] }, the strongest reason first. Asking changes nothing. */
  quote(id, offer) {
    const r = this.get(id), o = offerOf(offer), never = reason => ({ ok: false, reason, chance: 0, why: [] });
    if (!r) return never('You have not met them yet.');
    return this.#ask(r, () => {
      const reason = this.#refusal(r, o);
      if (reason) return never(reason);
      const all = this.#judge(r, o).at(o.money).sort((a, b) => Math.abs(b.by) - Math.abs(a.by)), sum = all.reduce((n, w) => n + w.by, 0), why = all.slice(0, 4).map(w => ({ good: w.by > 0, text: w.text }));
      return sum < LAUGH ? { ...never(tx`${r.info.ruler} would only laugh at that.`), why } : { ok: true, reason: '', chance: clamp(1 / (1 + Math.exp(-sum)), 0.03, 0.97), why };
    });
  }
  /** A price they will probably take, to start from. The money in the offer does not count. */
  fairMoney(id, offer) {
    const r = this.get(id), o = offerOf({ ...offer, money: 0 });
    return !r || !o || this.#closed(r) ? 0 : this.#ask(r, () => this.#moneyFor(r, o, LIKELY));
  }
  /** Makes an offer: { accepted, counter, text }. The answer comes from the saved random numbers, with exactly the chance that quote() names. */
  propose(id, offer) {
    const q = this.quote(id, offer), r = this.get(id), o = offerOf(offer), g = this.#game;
    if (!q.ok) return { accepted: false, counter: null, text: q.reason };
    const roll = r.random(), mood = r.random();
    if (roll < q.chance) return { accepted: true, counter: null, text: this.#seal(r, o) };
    for (const side of [o.out, o.in]) if (side) this.rests.push({ rival: id, good: side.good, until: g.day + REST });
    const rude = q.chance < 0.1;
    let counter = null;
    if (rude) this.#like(r, -2);
    else if (mood < 0.6) {
      const c = { ...o, money: this.#ask(r, () => this.#moneyFor(r, o, SURE)) };
      if (c.money < o.money) { counter = { id: this.nextId++, rival: id, ...c, until: g.day + REST }; this.counters.push(counter); }
    }
    g.settle();
    return { accepted: false, counter: counter && this.dealOffers(id).find(c => c.id === `counter-${counter.id}`), text: rude ? tx`${r.info.ruler} is insulted by your offer.` : counter ? tx`${r.info.ruler} says no, but makes you another offer.` : tx`${r.info.ruler} says no.` };
  }
  /** Days until a rival talks about a good again, 0 when they do now. */
  resting(id, good) { return Math.max(0, (this.rests.find(t => t.rival === id && t.good === good)?.until ?? 0) - this.#game.day); }

  #tell(r, { out, in: into, money, days }) {
    const name = r.info.name, sum = Math.abs(money);
    return !out ? tx`${name} brings you ${into.n} ${into.good.toLowerCase()} a day for ${days} days. You pay $${sum} a day.`
      : !into ? tx`${name} buys ${out.n} ${out.good.toLowerCase()} a day from you for ${days} days. You get $${sum} a day.`
      : tx`You give ${name} ${out.n} ${out.good.toLowerCase()} a day and get ${into.n} ${into.good.toLowerCase()}, for ${days} days.${money > 0 ? tx` You also get $${sum} a day.` : money < 0 ? tx` You also pay $${sum} a day.` : ''}`;
  }
  /** What can be agreed on at once: simple deals at a fair price, and counter offers. */
  dealOffers(id) {
    const r = this.get(id), g = this.#game;
    if (!r || this.#closed(r)) return [];
    return this.#ask(r, () => {
      const out = [], kind = this.#kind(r), has = g.goods, mine = g.stock, theirs = r.stock;
      const add = (id, o, counter) => { const reason = this.#refusal(r, o, counter); out.push({ id, ...o, ok: !reason, reason, text: this.#tell(r, o), ...(counter && { counter: true }) }); };
      for (const c of this.counters) if (c.rival === id) add(`counter-${c.id}`, offerOf(c), true);
      for (const { good, spare } of theirs) if (spare && !has.includes(good) && !this.#running(r, 'in', good)) {
        const into = goods(good, Math.min(2, spare));
        add('sell-' + good, { out: null, in: into, money: -Math.max(5, Math.round(this.#costOf(r, into, 10) * kind)), days: 10 });
      }
      for (const { good, spare } of mine) if (spare && r.wants.includes(good) && !this.deals.some(d => d.in?.good === good))
        add('buy-' + good, { out: goods(good, 1), in: null, money: Math.round(this.#worthTo(r, goods(good, 1)) * (2 - kind)), days: 10 });
      return out;
    });
  }
  acceptDeal(id, offerId) {
    const o = this.dealOffers(id).find(o => o.id === offerId), r = this.get(id);
    if (!o?.ok) return false;
    if (o.counter) this.counters = this.counters.filter(c => `counter-${c.id}` !== offerId);
    this.#seal(r, offerOf(o));
    return true;
  }
  /** A deal begins. */
  #seal(r, { out, in: into, money, days }) {
    const g = this.#game, text = this.#tell(r, { out, in: into, money, days });
    this.deals.push({ id: this.nextId++, rival: r.id, out, in: into, money, since: g.day, until: g.day + days });
    this.#like(r, days > 5 ? 2 : 1); this.#hold();
    this.#say('deal', r, text); g.settle();
    return text;
  }
  /** Both sides of a trade at a glance: [{ good, mine, theirs, needs, rests }]. needs: units they would still like. */
  market(id) {
    const r = this.get(id), g = this.#game;
    if (!r || this.#closed(r)) return [];
    return this.#ask(r, () => ALL_GOODS.map((good, i) => ({ good, mine: g.stock[i], theirs: r.stock[i], needs: Math.max(0, this.#wish(r, good).n - this.#running(r, 'out', good)), rests: this.resting(id, good) }))
      .filter(m => m.mine.made || m.mine.got || m.theirs.made || m.theirs.got || m.needs));
  }

  #endDeals(r) {
    for (const list of ['deals', 'counters', 'rests']) this[list] = this[list].filter(d => d.rival !== r.id);
    this.#hold();
  }
  /**
   * What really changes hands a day: [{ d, out, in, money }]. When one side has less than it promised, the whole deal shrinks to that share, money and all:
   * nobody pays for what does not come. Older deals are served first. Those from before goods had amounts run on as they did: whole, while the player makes any of it.
   */
  #carried() {
    const mine = this.deals.some(d => d.out) ? { ...this.#game.made } : {}, theirs = Object.fromEntries(Object.entries(this.#supply).map(([id, has]) => [id, { ...has }]));
    return this.deals.map(d => {
      const has = theirs[d.rival];
      if (d.old) {
        if (d.out && !this.#game.made[d.out.good]) return { d, out: 0, in: 0, money: 0 };
        for (const [side, all] of [[d.out, mine], [d.in, has]]) if (side) all[side.good] = Math.max(0, (all[side.good] ?? 0) - side.n);
        return { d, out: d.out?.n ?? 0, in: d.in?.n ?? 0, money: d.money };
      }
      const share = Math.min(d.out ? (mine[d.out.good] ?? 0) / d.out.n : 1, d.in ? (has[d.in.good] ?? 0) / d.in.n : 1, 1);
      const part = side => side ? Math.floor(side.n * share + 1e-9) : 0, out = part(d.out), into = part(d.in);
      if (d.out && !out || d.in && !into) return { d, out: 0, in: 0, money: 0 };
      if (out) mine[d.out.good] -= out;
      if (into) has[d.in.good] -= into;
      return { d, out, in: into, money: share < 1 ? Math.floor(d.money * share) : d.money };
    });
  }
  /** The day's payments. */
  #trade(lines) {
    const g = this.#game, over = [], broke = [];
    let sum = 0;
    for (const { d, out, in: into, money } of this.#carried().sort((a, b) => b.money - a.money)) { // what comes in can pay for the rest
      const r = this.get(d.rival), less = out < (d.out?.n ?? 0) || into < (d.in?.n ?? 0), pay = money > 0 ? Math.min(money, Math.floor(r.money)) : money;
      if (g.money < -pay) { broke.push(d); continue; }
      g.money += pay; r.money -= pay; sum += pay;
      if ((less || pay < money) && !d.told) {
        const good = (d.out && out < d.out.n ? d.out : d.in ?? d.out).good.toLowerCase();
        d.told = true;
        this.#say('dealShort', r, less ? tx`There is too little ${good} for the deal with ${r.info.name}. Only what comes is paid for.` : tx`${r.info.name} is short of money and pays you less for now.`);
      }
      if (out || into) this.#admire(r, 0.1);
      if (d.until <= g.day) over.push({ d, r, kept: out || into });
    }
    if (sum) lines.push({ kind: 'trade', text: sum > 0 ? 'Rivals paid for your goods' : 'You paid for goods from abroad', tone: 'plain', weight: 1, money: sum });
    this.deals = this.deals.filter(d => !over.some(o => o.d === d) && !broke.includes(d));
    const nameOf = d => (d.out ?? d.in).good.toLowerCase();
    for (const { d, r, kept } of over) {
      if (kept) { this.#like(r, 4 * (d.until - d.since) / 10); r.trust = Math.min(10, r.trust + 1); }
      this.#say('dealEnded', r, d.out && d.in ? tx`The swap of ${nameOf(d)} for ${d.in.good.toLowerCase()} with ${r.info.name} is done.` : kept ? tx`The ${nameOf(d)} deal with ${r.info.name} is done. ${r.info.ruler} is pleased.` : tx`The ${nameOf(d)} deal with ${r.info.name} is over.`, { good: (d.out ?? d.in).good });
    }
    for (const d of broke) { const r = this.get(d.rival); this.#like(r, -8); r.trust = Math.max(-10, r.trust - 3); this.#say('dealEnded', r, tx`You could not pay for the ${(d.in ?? d.out).good.toLowerCase()} from ${r.info.name}. ${r.info.ruler} is annoyed.`, { good: (d.in ?? d.out).good, broken: true }); }
    if (over.length || broke.length) this.#hold();
  }

  // ---- kindness
  giftOffer(id) {
    const r = this.get(id), g = this.#game, wait = r.lastGift + 5 - g.day;
    const cost = r.request?.money ?? Math.max(80, Math.round(g.moneyProduction / 10) * 10), relation = r.request ? 16 : 10;
    const reason = this.#closed(r) || (r.atWar ? 'Make peace first.' : !r.request && wait > 0 ? tx`They still enjoy your last gift. Try again in ${wait} ${wait === 1 ? 'day' : 'days'}.` : needs(g.money, cost));
    return { ok: !reason, reason, cost, relation, admiration: 3, text: r.request ? tx`Send $${cost} to help ${r.info.name}.` : tx`Send ${r.info.ruler} a gift.` };
  }
  gift(id) {
    const o = this.giftOffer(id), r = this.get(id), g = this.#game;
    if (!o.ok) return false;
    g.money -= o.cost; r.money += o.cost; r.lastGift = g.day;
    this.#like(r, o.relation); this.#admire(r, o.admiration);
    this.#say('relation', r, r.request ? tx`${r.info.ruler} will not forget that you helped.` : tx`${r.info.ruler} loves your gift.`);
    r.request = null; g.settle();
    return true;
  }
  feastOffer(id) {
    const r = this.get(id), g = this.#game, wait = r.lastFeast + 10 - g.day, cost = 100 + 5 * r.population + Math.round(Math.max(0, g.moneyProduction) * 2 / 10) * 10;
    const reason = this.#closed(r) || (r.atWar ? 'Make peace first.' : r.relation < -40 ? 'They would not come.' : g.love < 50 ? 'Your own people are not in the mood. Reach 50% love.'
      : wait > 0 ? tx`Everyone is still tired from the last one. Try again in ${wait} ${wait === 1 ? 'day' : 'days'}.` : needs(g.money, cost));
    return { ok: !reason, reason, cost, relation: 5, admiration: 10, love: 3, text: tx`Invite the people of ${r.info.name} to a feast.` };
  }
  feast(id) {
    const o = this.feastOffer(id), r = this.get(id), g = this.#game;
    if (!o.ok) return false;
    g.money -= o.cost; g.addLove(o.love); r.lastFeast = g.day;
    this.#like(r, o.relation); this.#admire(r, o.admiration); this.#visit(r);
    this.#say('relation', r, tx`The people of ${r.info.name} danced in your streets until morning.`);
    g.settle();
    return true;
  }
  #visit(r) { const { day } = this.#game; this.visits.push({ id: this.nextId++, rival: r.id, leave: day, until: day + 2 }); }
  allyOffer(id) {
    const r = this.get(id), g = this.#game, cost = Math.max(500, Math.round(g.moneyProduction * 3 / 10) * 10);
    const reason = this.#closed(r) || (r.status === 'ally' ? 'You are allies.' : r.atWar ? 'Make peace first.' : r.relation < 70 ? tx`Relation has to reach 70. It is ${Math.floor(r.relation)}.` : needs(g.money, cost));
    return { ok: !reason, reason, cost, relation: 70, text: tx`Allies never attack, trade at better prices and help defend you.` };
  }
  ally(id) {
    const o = this.allyOffer(id), r = this.get(id), g = this.#game;
    if (!o.ok) return false;
    g.money -= o.cost; r.status = 'ally'; r.request = null; this.#like(r, 10); this.#recall(r);
    this.#say('allied', r, tx`${r.info.name} is now your ally.`); g.settle();
    return true;
  }

  // ---- war and peace
  warOffer(id) {
    const r = this.get(id), reason = this.#closed(r) || (!this.rules.raids ? 'Nobody fights in this kingdom.' : r.atWar ? 'You are at war already.' : r.truce > this.#game.day ? tx`You agreed on a truce until day ${r.truce}.` : '');
    return { ok: !reason, reason, loveCost: r.status === 'ally' ? 12 : 6, text: 'War ends all deals. Other rulers will not like it either.' };
  }
  declareWar(id) {
    const o = this.warOffer(id), r = this.get(id);
    if (!o.ok) return false;
    this.#grieve(o.loveCost);
    for (const other of this.kingdoms) if (other !== r) this.#like(other, r.status === 'ally' ? -20 : -8);
    const deals = r.deals.length;
    this.#war(r, tx`You declared war on ${r.info.name}.${deals ? ' All deals with them are off.' : ''}`, -60 - 5 * deals);
    this.#game.settle();
    return true;
  }
  #war(r, text, relation) {
    const { day } = this.#game;
    r.atWar = true; r.status = 'free'; r.request = null; r.wins = 0; r.warSince = day; r.relation = Math.min(r.relation, clamp(relation, -100, 0));
    r.nextAttack = Math.max(r.nextAttack, day + 4, this.wokeDay + GRACE);
    this.#endDeals(r); this.#say('warDeclared', r, text);
  }
  #might(k) { return 5 + k.soldiers + k.population / 10; }
  peaceOffer(id) {
    const r = this.get(id), g = this.#game, wait = r.warSince + 3 - g.day;
    const cost = Math.round(clamp(this.#might(r) / this.#might(g), 0.4, 2) * Math.max(150, g.moneyProduction) / 10) * 10;
    const reason = this.#closed(r) || (!r.atWar ? 'You are not at war.' : wait > 0 ? tx`They are too angry to talk for ${wait} more ${wait === 1 ? 'day' : 'days'}.` : needs(g.money, cost));
    return { ok: !reason, reason, cost, text: tx`Pay $${cost} and end the war. Neither side attacks for 15 days.` };
  }
  makePeace(id) {
    const o = this.peaceOffer(id), r = this.get(id), g = this.#game;
    if (!o.ok) return false;
    g.money -= o.cost; r.money += o.cost;
    this.#peace(r, tx`You made peace with ${r.info.name}.`); g.settle();
    return true;
  }
  #peace(r, text) {
    r.atWar = false; r.truce = this.#game.day + 15; r.relation = Math.max(r.relation, -20); r.lastKind = this.#game.day;
    this.#recall(r); this.#say('peace', r, text);
  }
  /** Every army between the player and this rival turns around. */
  #recall(r) { for (const a of this.armies) if (a.rival === r.id && !a.back) a.back = this.#game.day + MARCH[a.kind]; this.#hold(); }
  /** What protects a land of the player: its own defence, the people on it, and help from allies. */
  #guard(name) {
    const g = this.#game, land = landNamed(name), help = this.kingdoms.reduce((n, r) => r.status === 'ally' ? n + Math.floor((r.soldiers - r.away) / 3) : n, 0);
    return 2 + g.defenceOf(name) + g.peopleOn(land) / 15 + help;
  }
  /** What protects a land of a rival. */
  #wallOf(r, name) { return 2 + r.defenceOf(name) + r.peopleOn(landNamed(name)) / 15; }

  attackOffer(id, kind, landName, soldiers) {
    const r = this.get(id), g = this.#game, n = Math.floor(soldiers), valid = Object.hasOwn(MARCH, kind), days = MARCH[kind] ?? 0, ships = Math.max(1, Math.ceil(n / CREW) || 1), idle = g.soldiers - (g.away ?? 0);
    const holds = r.lands.includes(landName), attack = strength(g, Math.max(0, n || 0)), defence = holds ? this.#wallOf(r, landName) : 0;
    const reason = this.#closed(r) || (!this.rules.raids ? 'Nobody fights in this kingdom.' : !valid ? 'Choose a raid or an invasion.' : kind === 'invade' && !this.rules.invasions ? 'Nobody takes land in this kingdom. You can raid.'
      : r.status === 'ally' ? 'You are allies.' : !r.atWar ? 'Declare war first.' : !holds ? tx`${r.info.name} does not hold ${landName}.`
      : !(n >= 1) ? 'Send at least one soldier.' : n > idle ? idle ? tx`Only ${people(idle)} can go.` : 'You have no soldiers at home.'
      : g.freeShips < ships ? tx`You need ${ships} free ${ships === 1 ? 'ship' : 'ships'}.` : this.armies.some(a => a.own && a.rival === id && !a.back) ? 'An army is already on its way there.' : '');
    return { ok: !reason, reason, days, ships, attack, defence, odds: holds ? oddsOf(attack, defence) : 0, loot: kind === 'raid' && holds ? this.#loot(r, n) : 0, loveCost: kind === 'raid' ? 3 : 6 };
  }
  #loot(k, soldiers) { return Math.max(0, Math.round(Math.min(k.money * 0.25 + Math.max(0, k.moneyProduction) * 1.5, soldiers * 60 + 100) || 0)); }
  attack(id, kind, landName, soldiers) {
    const o = this.attackOffer(id, kind, landName, soldiers), g = this.#game;
    if (!o.ok) return false;
    this.#grieve(o.loveCost);
    this.armies.push({ id: this.nextId++, rival: id, own: true, kind, land: landName, soldiers: Math.floor(soldiers), leave: g.day, until: g.day + o.days, back: 0 });
    this.#hold(); g.settle();
    return true;
  }

  /** Attacks on the way to the player. odds: the chance that they succeed, as things stand now. */
  get threats() {
    return this.armies.filter(a => !a.own && !a.back).map(a => ({ rival: a.rival, kind: a.kind, land: a.land, soldiers: a.soldiers, until: a.until, odds: oddsOf(strength(this.get(a.rival), a.soldiers), this.#guard(a.land)) }));
  }
  /** A hostile ruler looks for a land worth attacking. Armies grow with the player's wealth and with every attack before. */
  #plot(r, lines) {
    const g = this.#game, { invasions, homeAtRisk } = this.rules;
    if (!this.rules.raids || r.status !== 'free' || g.day < this.wokeDay + GRACE || r.truce > g.day) return;
    if (!r.atWar) {
      if (r.relation <= r.mind.angry && g.day >= r.nextAttack) this.#war(r, tx`${r.info.ruler} has had enough and declares war on you. Make peace, or get ready.`, r.relation);
      return;
    }
    if (g.day < r.nextAttack || this.armies.some(a => !a.own && a.rival === r.id)) return;
    const most = Math.floor(2 + g.population / 12 + Math.sqrt(Math.max(0, g.moneyProduction)) / 6 + g.soldiers / 4), n = Math.min(Math.floor((r.soldiers - r.away) * 0.7), most);
    r.nextAttack = g.day + 3;
    if (n < 1) return;
    // Every land worth the trip, with the chance to win there. Homes are only invaded once a war is old, so nobody loses a kingdom out of the blue.
    const plans = [];
    for (const name of g.lands) {
      const land = landNamed(name), home = name === 'Home';
      if (!g.figures.some(f => landAt(f.x, f.y) === land)) continue;
      const odds = oddsOf(strength(r, n), this.#guard(name));
      if (odds < 0.2) continue;
      plans.push({ name, kind: 'raid', weight: odds * (home ? 1.5 : 1) });
      if (invasions && (!home || homeAtRisk && g.day > r.warSince + 20)) plans.push({ name, kind: 'invade', weight: odds * (home ? 0.4 : 0.8) });
    }
    let roll = r.random() * plans.reduce((s, p) => s + p.weight, 0);
    const p = plans.find(p => (roll -= p.weight) <= 0) ?? plans[0];
    if (!p) return;
    const days = p.kind === 'raid' ? 3 : p.name === 'Home' ? 6 : 4;
    this.armies.push({ id: this.nextId++, rival: r.id, own: false, kind: p.kind, land: p.name, soldiers: n, leave: g.day, until: g.day + days, back: 0 });
    r.nextAttack = g.day + days + 8 + Math.floor(r.random() * 6); this.#hold();
    const t = this.threats.at(-1), text = tx`${r.info.name} sends ${people(n)} to ${p.kind === 'raid' ? 'raid' : 'take'} ${p.name}. They arrive in ${days} days, with a ${Math.round(t.odds * 100)}% chance to win.`;
    this.#say('threat', r, text, { threat: t });
    lines.push({ kind: 'threat', text, tone: 'bad', weight: 3, land: p.name });
  }
  /** Soldiers lost by the winner and the loser of a battle, of those who fought. The closer it was, the more. */
  #losses(r, n, won, odds) { return Math.min(n, Math.round(n * clamp((won ? 0.1 + 0.4 * (1 - odds) : 0.3 + 0.3 * (1 - odds)) * (0.8 + 0.4 * r.random()), 0, 1))); }
  /** Some buildings on a land lose a level. */
  #damage(r, k, name, most) {
    const hit = [], land = landNamed(name);
    for (let i = 0; i < most; i++) {
      const able = k.figures.filter(f => f.level > 1 && !TYPES[f.type].noLevels && !TYPES[f.type].fixed && !TYPES[f.type].maxLife && landAt(f.x, f.y) === land && !hit.includes(f));
      if (!able.length) break;
      const f = able[Math.floor(r.random() * able.length)];
      f.level--; hit.push(f);
    }
    return hit;
  }
  /** A land changes hands, with everything on it. */
  #hand(from, to, name) {
    const land = landNamed(name), there = f => landAt(f.x, f.y) === land, r = from === this.#game ? to : from;
    if (to === this.#game) for (const f of from.figures) if (there(f) && f.level > 1 && oldRoom(f) > to.capacity({ type: f.type, level: 1 })) f.room = oldRoom(f); // who lives there stays
    to.figures.push(...from.figures.filter(there)); from.figures = from.figures.filter(f => !there(f));
    if (to === this.#game) r.lands = r.lands.filter(n => n !== name); else r.lands.push(name);
    // Without a bed a soldier goes home, except for those at sea.
    from.soldiers = Math.min(from.soldiers, Math.max(from.soldierRoom, from.away ?? 0));
    this.#hold();
  }
  /** Everything of a rival becomes the player's. */
  #merge(r, status) {
    const g = this.#game;
    this.#endDeals(r);
    this.armies = this.armies.filter(a => a.own || a.rival !== r.id);
    this.visits = this.visits.filter(v => v.rival !== r.id);
    if (status === 'conquered') r.soldiers = 0;
    const joining = r.soldiers;
    for (const name of [...r.lands]) this.#hand(r, g, name);
    r.status = status; r.atWar = false; r.request = null; r.soldiers = 0; r.moneyProduction = 0; r.loveProduction = 0;
    g.soldiers = Math.max(g.soldiers, Math.min(g.soldiers + joining, g.soldierRoom));
    this.#recall(r);
  }
  #battle(a, lines) {
    const g = this.#game, r = this.get(a.rival), raid = a.kind === 'raid';
    const attack = strength(a.own ? g : r, a.soldiers), defence = a.own ? this.#wallOf(r, a.land) : this.#guard(a.land), odds = oddsOf(attack, defence), won = r.random() < odds;
    const defender = a.own ? r : g, home = defender.soldiers - (defender.away ?? 0);
    const lost = this.#losses(r, a.soldiers, won, won ? odds : 1 - odds), theirs = this.#losses(r, home, !won, won ? 1 - odds : odds);
    const attacker = a.own ? g : r;
    attacker.soldiers = Math.max(0, attacker.soldiers - lost); a.soldiers -= lost; defender.soldiers = Math.max(0, defender.soldiers - theirs);
    a.back = g.day + MARCH[a.kind];
    let loot = 0;
    const line = (text, tone, more) => lines.push({ kind: 'battle', text, tone, weight: 3, land: a.land, ...more });
    if (a.own) {
      let text = '';
      if (won && raid) {
        loot = this.#loot(r, a.soldiers + lost); g.money += loot; r.money = Math.max(0, r.money - loot);
        const hit = this.#damage(r, r, a.land, 2);
        text = tx`Your raid on ${a.land} won $${loot}.${hit.length ? ' Some of their buildings were damaged.' : ''}`;
      } else text = won ? tx`Your soldiers took ${a.land}.` : tx`Your attack on ${a.land} was beaten back.`;
      text += lost ? tx` You lost ${people(lost)}.` : ' Everyone came through.';
      this.#like(r, -8); if (lost) this.#grieve(Math.min(4, lost * 0.5));
      this.#say('battle', r, text, { won, losses: lost, loot, land: a.land });
      line(text, won ? 'good' : 'bad', loot ? { money: loot } : {});
      if (won && !raid) {
        if (a.land === r.info.land) { this.#merge(r, 'conquered'); this.#say('conquered', r, tx`${r.info.name} is yours. ${r.info.ruler} sailed away.`, { land: a.land }); }
        else this.#hand(r, g, a.land);
      }
    } else if (!won) {
      const text = tx`${a.land} held out against ${r.info.name}.${theirs ? tx` You lost ${people(theirs)}.` : ' You lost nobody.'}`;
      r.nextAttack += 5; g.addLove(2);
      this.#say('defended', r, text, { land: a.land, losses: theirs }); line(text, 'good');
    } else if (raid) {
      loot = Math.round(Math.min(Math.max(0, g.money) * 0.25, Math.max(80, 1.5 * g.moneyProduction)));
      g.money -= loot; r.money += loot;
      const hit = this.rules.invasions ? this.#damage(r, g, a.land, 1 + Math.floor(r.random() * 2)) : []; // on easy they only want money
      const love = this.#grieve(4), text = tx`${r.info.name} raided ${a.land} and took $${loot}.${hit.length ? tx` ${hit.length === 1 ? 'One building' : hit.length + ' buildings'} lost a level.` : ''}`;
      this.#say('raided', r, text, { land: a.land, money: -loot, losses: theirs, figures: hit }); line(text, 'bad', { money: -loot, love: -love });
      r.wins++;
    } else {
      const love = this.#grieve(8);
      if (a.land === 'Home') { this.homeLost = r.id; this.#hold(); } else this.#hand(g, r, a.land);
      const text = a.land === 'Home' ? tx`${r.info.name} has taken your home. The kingdom is lost.` : tx`${r.info.name} took ${a.land}, with everything on it. An army can win it back.`;
      this.#say('invaded', r, text, { land: a.land, losses: theirs }); line(text, 'bad', { love: -love });
      r.wins += 2;
    }
    // They have what they came for: a lost war ends instead of grinding the player down.
    if (!a.own && r.wins >= 2 && r.atWar && !this.homeLost) { this.#peace(r, tx`${r.info.ruler} is satisfied and offers peace.`); r.wins = 0; }
  }
  #march(lines) {
    const g = this.#game;
    for (const a of [...this.armies]) {
      if (!this.armies.includes(a) || a.back || a.until > g.day || this.homeLost) continue;
      const holder = a.own ? this.get(a.rival) : g;
      if (holder.lands.includes(a.land)) this.#battle(a, lines); else a.back = g.day + MARCH[a.kind];
    }
    this.armies = this.armies.filter(a => a.soldiers > 0 && !(a.back && a.back <= g.day));
    this.#hold();
  }

  /** Feelings change a little every day: they follow what the player does, and how happy the player's people are. */
  #feel(r, lines) {
    const g = this.#game, before = r.attitude, quiet = g.day - r.lastKind;
    if (r.atWar) this.#admire(r, -0.5);
    else {
      this.#admire(r, clamp((g.love - 60) / 60, -0.5, 0.7) + clamp(r.relation, -50, 100) / 400 + (g.festival ? 0.5 : 0));
      if (g.love >= 75 && r.relation < 50) r.relation += 0.2;
      if (r.status === 'free' && quiet > 12 && r.relation > r.mind.floor && this.rules.raids) r.relation = Math.max(r.mind.floor, r.relation - r.mind.neglect);
      if (r.relation >= -10 && r.random() < 0.05 + g.love / 1500) {
        const spent = 10 + Math.round(g.love * 0.4);
        this.#visit(r); this.#admire(r, 2); g.money += spent;
        lines.push({ kind: 'guests', text: tx`Guests from ${r.info.name} enjoyed your town`, tone: 'good', weight: 1, money: spent });
      }
    }
    if (r.request && r.request.until <= g.day) {
      r.request = null; r.relation = clamp(r.relation - 10, -100, 100);
      this.#say('relation', r, tx`${r.info.ruler} asked for help and got none. That will be remembered.`);
    } else if (!r.request && !r.atWar && g.day >= r.nextRequest) {
      r.nextRequest = g.day + 18 + Math.floor(r.random() * 10);
      const money = Math.max(60, Math.round(g.moneyProduction * 0.35 / 10) * 10);
      r.request = { money, until: g.day + 6 };
      this.#say('relation', r, r.info.character === 'warlord' ? tx`${r.info.ruler} asks for $${money} to feed his soldiers. Send a gift within 6 days.` : tx`${r.info.ruler} asks for $${money} to mend her storm damage. Send a gift within 6 days.`, { request: true });
    }
    if (!r.atWar && before !== r.attitude && before !== 'At war') {
      const worse = r.relation < (ATTITUDES.find(a => a.name === before)?.from ?? 0);
      this.#say('relation', r, worse ? r.attitude === 'Hostile' ? tx`${r.info.ruler} has turned hostile. A gift could still calm things down.` : tx`${r.info.ruler} feels ignored and grows cooler. A gift or a deal would help.` : tx`${r.info.ruler} thinks better of you now.`);
    }
    if (r.atWar && g.day > r.warSince + 25 && !this.armies.some(a => a.rival === r.id && !a.back)) this.#peace(r, tx`The war with ${r.info.name} has died down. Both sides are tired.`);
    if (r.admiration >= 100 && g.rank >= ISLES && !r.atWar && r.relation >= 0 && g.love >= 75) {
      const text = tx`The people of ${r.info.name} love your kingdom so much that they join it.`;
      this.#merge(r, 'joined'); this.#say('joined', r, text);
      lines.push({ kind: 'joined', text, tone: 'good', weight: 3, land: r.info.land });
    }
  }

  /** A night for both rivals and everything between them and the player. Returns lines for the morning's report. */
  nextDay(game = this.#game) {
    const lines = [];
    if (!this.awake) {
      if (game.rank >= RANKS.findIndex(r => r.name === 'City')) this.wake();
      return lines;
    }
    if (this.homeLost) return lines;
    this.visits = this.visits.filter(v => v.until > game.day);
    this.rests = this.rests.filter(t => t.until > game.day); this.counters = this.counters.filter(c => c.until > game.day);
    this.#trade(lines);
    for (const r of this.kingdoms) r.night(game);
    this.#march(lines);
    if (this.homeLost) return lines;
    for (const r of this.kingdoms) { this.#feel(r, lines); if (r.independent) this.#plot(r, lines); }
    this.#hold();
    return lines;
  }

  /** Ships for the world to draw. */
  get traffic() {
    const { day } = this.#game, out = [], color = id => this.get(id).info.color, land = id => this.get(id).info.land;
    for (const d of this.deals) {
      // Back and forth, two days each way.
      const trip = Math.floor((day - d.since) / 2), leave = d.since + trip * 2, there = trip % 2 === 0;
      out.push({ id: `deal-${d.id}`, kind: 'trade', from: there ? land(d.rival) : 'Home', to: there ? 'Home' : land(d.rival), color: color(d.rival), leave, until: leave + 2 });
    }
    for (const a of this.armies) {
      const base = a.own ? 'Home' : land(a.rival);
      out.push({ id: `army-${a.id}`, kind: 'army', from: a.back ? a.land : base, to: a.back ? base : a.land, color: a.own ? '#e0607e' : color(a.rival), leave: a.back ? a.back - MARCH[a.kind] : a.leave, until: a.back || a.until });
    }
    for (const v of this.visits) out.push({ id: `visit-${v.id}`, kind: 'visitor', from: land(v.rival), to: 'Home', color: color(v.rival), leave: v.leave, until: v.until });
    return out;
  }

  toJSON() {
    const { awake, wokeDay, homeLost, deals, counters, rests, armies, visits, nextId, list } = this;
    return { awake, wokeDay, homeLost, deals, counters, rests, armies, visits, nextId, list };
  }
  // Nothing in a save is trusted: whatever does not fit together makes it unreadable.
  #load(s) {
    const bad = () => { throw new Error('Unreadable save'); };
    const int = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi, day = n => int(n, -99, 1e9), num = (n, lo, hi) => Number.isFinite(n) && n >= lo && n <= hi;
    const known = id => RIVALS.some(r => r.id === id), named = n => LANDS.some(l => l.name === n), flag = b => typeof b === 'boolean';
    const all = (a, ok) => Array.isArray(a) && a.length < 1000 && a.every(v => v && typeof v === 'object' && ok(v));
    // Before goods had amounts a deal was { kind, good, money }: 'sell' brought the player two units, 'buy' took one.
    const old = d => d.kind !== undefined, { counters = [], rests = [] } = s ?? {}, today = this.#game.day;
    const terms = o => { const c = offerOf(o); return c && (!c.out || !FOREIGN[c.out.good]) && (!c.in || (FOREIGN[c.in.good] ?? o.rival) === o.rival) && c.out?.good !== c.in?.good; };
    const single = (a, id) => new Set(a.map(id)).size === a.length;
    if (!s || typeof s !== 'object' || !flag(s.awake) || !int(s.wokeDay, 0, 1e9) || !(s.homeLost === null || known(s.homeLost)) || !int(s.nextId, 1, 1e9) || !Array.isArray(s.list) || s.list.length !== RIVALS.length) bad();
    if (!all(s.deals, d => known(d.rival) && int(d.since, 1, today) && int(d.until, today + 1, d.since + 20) && (old(d) ? ['sell', 'buy'].includes(d.kind) && GOODS.includes(d.good) && num(d.money, 0, 1e9)
        : terms({ ...d, days: TERMS[0] }) && int(d.id, 1, 1e9) && [d.told, d.old].every(b => b === undefined || b === true))) ||
      !single(s.deals.filter(d => !old(d)), d => d.id) || RIVALS.some(r => s.deals.filter(d => d.rival === r.id).length > DEALS_EACH) ||
      !all(counters, c => known(c.rival) && terms(c) && int(c.id, 1, 1e9) && int(c.until, today + 1, today + REST)) || !single(counters, c => c.id) ||
      !all(rests, t => known(t.rival) && ALL_GOODS.includes(t.good) && int(t.until, today + 1, today + REST)) || !single(rests, t => t.rival + t.good) ||
      !all(s.armies, a => known(a.rival) && flag(a.own) && Object.hasOwn(MARCH, a.kind) && named(a.land) && int(a.soldiers, 1, 1e4) && int(a.id, 1, 1e9) && day(a.leave) && day(a.until) && int(a.back, 0, 1e9)) ||
      !all(s.visits, v => known(v.rival) && int(v.id, 1, 1e9) && day(v.leave) && day(v.until))) bad();
    const taken = new Set(this.#game.figures.map(f => key(f.x, f.y))), held = new Set();
    this.list = RIVALS.map((info, i) => {
      const v = s.list[i], r = new Rival(info, 1);
      const free = ['free', 'ally'].includes(v?.status);
      if (!v || v.id !== info.id || !(free || ['joined', 'conquered'].includes(v.status)) || !Array.isArray(v.lands) || !Array.isArray(v.figures) || v.figures.length > 1000) bad();
      // A kingdom of its own holds at least its homeland; Home itself never changes hands, losing it ends the game.
      if (free !== v.lands.includes(info.land) || !free && v.lands.length || v.lands.some(n => !named(n) || n === 'Home' || held.has(n) || RIVALS.some(o => o !== info && o.land === n))) bad();
      for (const n of v.lands) { if (held.has(n)) bad(); held.add(n); }
      if (!num(v.money, 0, 1e12) || !num(v.love, 0, 100) || !int(v.day, 1, 1e9) || !int(v.seed, 1, 2147483646) || !num(v.relation, -100, 100) || !num(v.admiration, 0, 100) || !flag(v.atWar) || !int(v.soldiers, 0, 1e4) ||
        ![v.lastKind, v.lastGift, v.lastFeast, v.nextRequest, v.warSince, v.nextAttack, v.truce].every(day) || !int(v.wins, 0, 1e6) || !num(v.trust ?? 0, -10, 10) || !(v.request === null || v.request && num(v.request.money, 0, 1e9) && day(v.request.until))) bad();
      for (const f of v.figures) {
        const t = f && Object.hasOwn(TYPES, f.type) && TYPES[f.type], l = t && int(f.x, -500, 500) && int(f.y, -500, 500) && landAt(f.x, f.y);
        if (!l || !v.lands.includes(l.name) || taken.has(key(f.x, f.y)) || t.shore && !shoreSides(f.x, f.y).length || t.land && t.land !== l.name || t.lays || !goodRoom(f) || !int(f.level, 1, f.type === 'Road' ? 3 : t.cost.length) || t.maxLife && !num(f.life, 0, 1e3)) bad();
        taken.add(key(f.x, f.y));
      }
      if (s.awake && !v.lands.every(n => { const { x, y } = landNamed(n).landing; return v.figures.some(f => f.type === 'Landing' && f.x === x && f.y === y); })) bad();
      const { money, love, seed, relation, admiration, status, atWar, soldiers, lastKind, lastGift, lastFeast, nextRequest, warSince, nextAttack, truce, wins, trust = 0 } = v;
      Object.assign(r, { money, love, day: v.day, seed, relation, admiration, status, atWar, soldiers, lastKind, lastGift, lastFeast, nextRequest, warSince, nextAttack, truce, wins, trust, lands: [...v.lands] });
      r.figures = v.figures.map(f => ({ type: f.type, x: f.x, y: f.y, level: f.level, ...(TYPES[f.type].maxLife && { life: f.life }), ...(f.grown === true && { grown: true }), ...(Number.isFinite(f.paid) && f.paid >= 0 && { paid: f.paid }) }));
      r.request = v.request && { money: v.request.money, until: v.request.until };
      return r;
    });
    this.awake = s.awake; this.wokeDay = s.wokeDay; this.homeLost = s.homeLost; this.nextId = s.nextId;
    const alive = id => this.awake && this.get(id).independent;
    this.deals = s.deals.filter(d => alive(d.rival)).map(d => {
      const { rival, since, until } = d;
      if (old(d)) return { id: this.nextId++, rival, ...(d.kind === 'sell' ? { out: null, in: goods(d.good, 2), money: 0 - Math.round(d.money) } : { out: goods(d.good, 1), in: null, money: Math.round(d.money) }), since, until, old: true };
      return { id: d.id, rival, out: sideOf(d.out), in: sideOf(d.in), money: d.money, since, until, ...(d.told && { told: true }), ...(d.old && { old: true }) };
    });
    this.counters = counters.filter(c => alive(c.rival)).map(c => ({ id: c.id, rival: c.rival, ...offerOf(c), until: c.until }));
    this.rests = rests.filter(t => alive(t.rival)).map(({ rival, good, until }) => ({ rival, good, until }));
    this.armies = s.armies.filter(a => a.own || alive(a.rival)).map(({ id, rival, own, kind, land, soldiers, leave, until, back }) => ({ id, rival, own, kind, land, soldiers, leave, until, back }));
    this.visits = s.visits.filter(v => alive(v.rival)).map(({ id, rival, leave, until }) => ({ id, rival, leave, until }));
    this.#hold();
    if (this.#game.figures.some(f => !this.#game.lands.includes(landAt(f.x, f.y)?.name) && !(this.homeLost && landAt(f.x, f.y)?.name === 'Home'))) bad();
    for (const k of [this.#game, ...this.list]) if ((k.away ?? 0) > k.soldiers) bad(); // nobody can be at sea who does not exist
    for (const r of this.list) r.recount();
  }
}
