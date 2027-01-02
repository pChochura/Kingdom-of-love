// Stormwatch: the island of the Storm Queen, the only land that has to be won. Three steps bring it, one part each: with soldiers, or in a peaceful kingdom with gifts.
// Pure rules, no rendering. The Game holds one of these from the day the island is seen; what the land looks like is in storm-map.js.
import { LANDS, TYPES, COMFORTS, landAt, tilesOf } from './kingdom.js';
import { strength, oddsOf, lossesOf } from './rivals.js';
import { STORMWATCH, PARTS, partAt, isCastle } from './land/storm-map.js';
import { tx, tr } from '../language/lang.js';

/** Strength that holds each part, and once more after she took it back: her people had no time to mend everything. */
const HELD_BY = [50, 90, 140], MENDED = 0.7;
const CROSSING = 3, ABOARD = 25; // days to sail there; soldiers on one of the large ships that go so far. A siege tower takes the room of those it stands for
export const TOWER = { Stone: 20, Iron: 10, Timber: 20 }, TOWER_WORTH = 10, MOST_TOWERS = 5;
const LEAST_SHIPS = 2, LEAST_TOWERS = 1; // for the fort; for the wall
export const LONG = 10; // days of the siege, and of the talks
const PATIENCE = 3; // days in a row without food until everybody goes home
const EATERS = 10; // soldiers fed with one unit of food a day
const CART = 8; // units of each kind of goods that can be set aside in one night
export const LOGS = 3; // units of timber a day kept back for siege towers, before homes get theirs: large towns use up all they have
export const ISLES_FIRST = 3; // islands of the open sea before ships find the way
/** How the Storm Queen strikes back while she still has her castle. first, again: days until she comes, and how many more by chance. */
const BACK = { first: 14, again: 24, spread: 9, warning: 5, soldiers: [0, 24, 40] };
const FAVOUR = { first: 12, again: 30, spread: 16, stays: 8, love: 6, calm: 20, units: 8 };
const LOVED = 70; // love that the talks need

/** What can be set aside: which goods of the kingdom count, all of a group alike. */
export const WARES = {
  Food: { name: 'Food', goods: COMFORTS[0].goods }, Treats: { name: 'Honey, wine and pearls', goods: COMFORTS[2].goods }, Cloth: { name: 'Cloth and furniture', goods: ['Cloth', 'Furniture'] },
  Stone: { name: 'Stone', goods: ['Stone'] }, Iron: { name: 'Iron', goods: ['Iron'] }, Timber: { name: 'Timber', goods: ['Timber'] }, Spices: { name: 'Spices', goods: ['Spices'] },
};
/** The way of peace: what goes on board. money: in days of income. Then ten days of talks, each with what `day` says. */
const GIFTS = [
  { store: { Food: 80, Treats: 40 }, money: 1 },
  { store: { Stone: 60, Cloth: 60, Spices: 30 }, money: 1.5 },
  { store: { Food: 80, Treats: 40 }, day: { Food: 10, Treats: 4 }, money: 1 },
];
const NAMES = {
  war: [['The harbour fort', 'The shore around the landing.'], ['The wall', 'The middle of the island, with old fields and ruins.'], ['The castle', 'All the rest, and the friendship of the Storm Queen.']],
  peace: [['A feast', 'She lets you settle around the landing.'], ['A great gift', 'She opens the wall: the middle of the island, with old fields and ruins.'], ['A treaty', 'All the rest, and her friendship.']],
};
const FAVOURS = [
  { id: 'lamp', text: f => tx`The Storm Queen asks for $${f.money} to mend her great lamp.`, money: 1 },
  { id: 'guests', text: f => tx`The Storm Queen has guests and asks for ${f.n} units of food you have left over.`, ware: 'Food' },
  { id: 'treats', text: f => tx`The Storm Queen misses something sweet and asks for ${f.n} units of honey, wine or pearls you have left over.`, ware: 'Treats' },
];
/** Sentences behind each other, each in the language of the player. */
const told = (...parts) => parts.filter(Boolean).map(tr).join('');
const soldiersText = n => n === 1 ? '1 soldier' : tx`${n} soldiers`;

/** The land itself, or undefined before it has been seen. */
export const stormLand = () => LANDS.find(l => l.kind === 'storm');
/** Which part of Stormwatch a tile belongs to, 0 anywhere else. */
export function stormPart(x, y) { const l = landAt(x, y); return l?.kind === 'storm' ? partAt(x - l.x, y - l.y) : 0; }

export class Storm {
  #game;
  constructor(game, saved) {
    this.#game = game;
    this.step = 0;        // parts won
    this.taken = false;   // whether the next part was the player's before
    this.held = [];       // the player's figures on a part that was taken back: they rest until it is won again
    this.saving = false;  // whether goods left over are set aside
    this.store = {};      // what has been, in units of WARES
    this.towers = 0;
    this.trip = null;     // null | { soldiers, towers, leave, until, back, days, hungry }: until: when they arrive; back: 0, or when they are home; days: of the siege or the talks, hungry: those in a row without food
    this.attack = null;   // null | { soldiers, until }
    this.nextAttack = 0;
    this.favour = null;   // null | { id, until, n, money }
    this.nextFavour = 0; this.calm = 0; // days
    this.seed = game.seed % 2147483646 + 1; // dice of its own, so that the rest of the kingdom goes on as it would have
    if (saved !== undefined) this.#load(saved);
  }
  #random() { this.seed = this.seed * 48271 % 2147483647; return this.seed / 2147483647; }
  #later({ again, spread }, days = again) { return this.#game.day + days + Math.floor(this.#random() * spread); }

  // ---- what there is
  get land() { return stormLand(); }
  /** 'war', or 'peace' where nobody fights. */
  get way() { return this.#game.rules.raids ? 'war' : 'peace'; }
  get won() { return this.step === PARTS; }
  get soldiersAway() { return this.trip?.soldiers ?? 0; }
  get shipsAway() { return this.trip ? this.#shipsFor(this.trip.soldiers, this.trip.towers) : 0; }
  /** Siege towers at home and with the army: together never more than are of use. */
  get allTowers() { return this.towers + (this.trip?.towers ?? 0); }
  /** Whether ships find the way. */
  get open() { return this.step > 0 || this.#game.openIslands >= ISLES_FIRST; }
  /** Whether the sea is calm by her favour: no storm takes any cargo. */
  get calms() { return this.calm > this.#game.day; }
  /** Whether she may take a part back: not where nobody loses land. */
  get strikesBack() { return this.way === 'war' && this.#game.rules.invasions; }
  /** Why nobody can build on a tile of the island, or ''. */
  shut(x, y) {
    const l = landAt(x, y), i = x - l.x, j = y - l.y;
    return isCastle(i, j) ? 'The castle stands here.' : partAt(i, j) > this.step ? 'The Storm Queen still holds this part of the island.' : '';
  }
  #shipsFor(soldiers, towers) { return Math.max(LEAST_SHIPS, Math.ceil((soldiers + towers * TOWER_WORTH) / ABOARD)); }
  #strengthOf(step) { return Math.round(HELD_BY[step] * (this.taken ? MENDED : 1)); }
  #gift(step = this.step) { const { store, money, day = null } = GIFTS[step], g = this.#game; return { store, day, money: Math.max(500, Math.round(g.moneyProduction / g.extras.income * money / 10) * 10) }; }

  // ---- goods set aside
  /** Units of a ware that nobody needs today: homes, deals and building sites come first. */
  leftOver(ware) {
    const sites = this.#game.sites.filter(s => s.works), taken = WARES[ware].goods.reduce((n, good) => sites.reduce((m, s) => m + (s.goods[good] ?? 0), n), 0);
    return Math.max(0, this.#game.stock.reduce((n, s) => WARES[ware].goods.includes(s.good) ? n + Math.max(0, s.made + s.got - s.promised - s.used) : n, 0) - taken);
  }
  /** What is worth setting aside for the next step: { ware: units }. */
  get wanted() {
    if (this.won || !this.open) return {};
    if (this.way === 'peace') return { ...GIFTS[this.step].store };
    const room = Math.min(3, Math.max(0, MOST_TOWERS - this.allTowers)), towers = this.step ? Object.fromEntries(Object.entries(TOWER).map(([w, n]) => [w, n * room])) : {};
    return this.step === PARTS - 1 ? { Food: 100, ...towers } : towers;
  }
  setSaving(on) { this.saving = Boolean(on); this.#game.settle(); }
  /** Timber kept back today, of what there is after the deals ({ in, out }). It counts as promised, see flows in game/supplies.js. */
  kept(deals) {
    const lack = this.saving && this.way === 'war' ? (this.wanted.Timber ?? 0) - (this.store.Timber ?? 0) : 0;
    return lack > 0 ? Math.max(0, Math.min(LOGS, lack, (this.#game.made.Timber ?? 0) + (deals.in.Timber ?? 0) - (deals.out.Timber ?? 0))) : 0;
  }
  #setAside() {
    if (!this.saving) return;
    const g = this.#game, kept = (g.flows.out.Timber ?? 0) - (g.rivals.flows.out.Timber ?? 0);
    for (const [ware, most] of Object.entries(this.wanted)) {
      const n = Math.min(CART, this.leftOver(ware) + (ware === 'Timber' ? kept : 0), most - (this.store[ware] ?? 0));
      if (n > 0) this.store[ware] = (this.store[ware] ?? 0) + n;
    }
  }
  #lack(needs) { return Object.keys(needs).find(w => (this.store[w] ?? 0) < needs[w]); }
  #spend(needs) { for (const w in needs) this.store[w] -= needs[w]; }
  get towerOffer() {
    const lack = this.#lack(TOWER);
    return { needs: TOWER, reason: this.allTowers >= MOST_TOWERS ? 'You have as many as can be of use.' : lack ? tx`Too little set aside: ${WARES[lack].name}.` : '' };
  }
  buildTower() {
    if (this.way !== 'war' || !this.step || this.won || this.towerOffer.reason) return false;
    this.#spend(TOWER); this.towers++; this.#game.settle();
    return true;
  }

  // ---- setting out
  /** What an expedition would be like if it left now: { ok, reason, days, ships, attack, defence, odds, loveCost, food, money, store }. */
  offer(soldiers = 0, towers = 0) {
    const g = this.#game, war = this.way === 'war', { step } = this;
    if (this.won) return { ok: false, reason: 'Stormwatch is yours.' };
    const n = war ? Math.floor(soldiers) || 0 : 0, t = war && step ? Math.floor(towers) || 0 : 0, ships = this.#shipsFor(n, t), idle = g.soldiers - g.away, gift = war ? null : this.#gift(), lack = gift && this.#lack(gift.store);
    const attack = war ? strength(g, n + t * TOWER_WORTH) : 0, defence = this.#strengthOf(step);
    const reason = !this.open ? tx`Nobody knows the way yet. Settle ${ISLES_FIRST} islands of the open sea first: you have ${g.openIslands}.` : this.trip ? this.trip.back ? 'Your ships are on the way home.' : 'Your ships are under way already.'
      : war && (n < 1 || n > idle) ? !idle ? 'You have no soldiers at home.' : n < 1 ? 'Send at least one soldier.' : tx`Only ${soldiersText(idle)} can go.`
      : war && step === 1 && t < LEAST_TOWERS ? 'Without a siege tower nobody gets over the wall.' : t < 0 || t > this.towers ? 'You do not have that many siege towers.'
      : lack ? tx`Too little set aside: ${WARES[lack].name}.` : gift && g.money < gift.money ? tx`You need $${Math.ceil(gift.money - g.money)} more.`
      : g.freeShips < ships ? tx`You need ${ships} free ${ships === 1 ? 'ship' : 'ships'}.` : '';
    return { ok: !reason, reason, days: CROSSING, ships, attack, defence, odds: war ? oddsOf(attack, defence) : 1, loveCost: war ? 3 : 0, food: step === PARTS - 1 ? this.#foodFor(n) : 0, money: gift?.money ?? 0, store: gift?.store ?? {} };
  }
  /** What a day of the siege or the talks takes. */
  #foodFor(soldiers) { return this.way === 'war' ? Math.ceil(soldiers / EATERS) : GIFTS[PARTS - 1].day.Food; }
  get daily() { return this.way === 'war' ? { Food: this.#foodFor(this.trip?.soldiers ?? 0) } : GIFTS[PARTS - 1].day; }
  send(soldiers, towers) {
    const o = this.offer(soldiers, towers), g = this.#game, war = this.way === 'war';
    if (!o.ok) return false;
    if (war) g.rivals.grieve(o.loveCost); else { this.#spend(o.store); g.money -= o.money; }
    this.trip = { soldiers: war ? Math.floor(soldiers) : 0, towers: war && this.step ? Math.floor(towers) : 0, leave: g.day, until: g.day + CROSSING, back: 0, days: 0, hungry: 0 };
    this.towers -= this.trip.towers;
    g.rivals.hold(); g.settle();
    return true;
  }
  /** Calls everybody home, as long as nothing is decided. Gifts on board come back too. */
  recall() {
    const { trip } = this, g = this.#game;
    if (!trip || trip.back) return false;
    if (this.way === 'peace' && !trip.days) for (const [w, n] of Object.entries(GIFTS[this.step].store)) this.store[w] = (this.store[w] ?? 0) + n;
    this.#turnBack(g.day < trip.until ? Math.max(1, g.day - trip.leave) : CROSSING);
    g.settle();
    return true;
  }
  #turnBack(days = CROSSING) { this.trip.back = this.#game.day + days; }

  // ---- a night
  /** Lines for the morning's report. */
  nextDay(say) {
    const g = this.#game, { trip } = this;
    this.#setAside();
    if (trip) {
      if (trip.back) { if (trip.back <= g.day) { this.towers = Math.min(MOST_TOWERS, this.towers + trip.towers); this.trip = null; } }
      else if (trip.until <= g.day) {
        if (this.step < PARTS - 1) { if (this.way === 'war') this.#battle(say); else this.#win(say); }
        else if (trip.until === g.day) say('stormwatch', this.way === 'war' ? 'Your army stands before the castle of Stormwatch. The siege begins.' : 'Your envoys sit at the table of the Storm Queen. The talks begin.', 'plain', 3, { land: STORMWATCH });
        else this.#siegeDay(say);
      }
    }
    if (this.attack && this.attack.until <= g.day) this.#defend(say);
    else if (this.strikesBack && this.step && !this.won && !this.attack && !this.trip && g.day >= this.nextAttack) this.#threaten(say);
    if (this.won) this.#favours(say);
    g.rivals.hold();
  }
  /** One day before the castle or at the table: it counts when there is enough of everything, from what is left over today and then from the store. */
  #siegeDay(say) {
    const { trip, daily } = this, g = this.#game, war = this.way === 'war', short = Object.keys(daily).find(w => this.leftOver(w) + (this.store[w] ?? 0) < daily[w]), sad = !war && g.love < LOVED;
    if (short || sad) {
      trip.hungry++;
      if (trip.hungry < PATIENCE) return say('stormwatch', war ? tx`There was too little food for the army before the castle. The day does not count. After ${PATIENCE} such days in a row it goes home.`
        : sad ? tx`The Storm Queen hears that your people are unhappy: love is below ${LOVED}%. The day does not count.` : tx`There was too little for the table of the Storm Queen: ${WARES[short].name}. The day does not count.`, 'bad', 3, { land: STORMWATCH });
      this.#turnBack();
      return say('stormwatch', war ? 'The hungry army has left the castle and sails home. The siege has failed.' : 'Your envoys come home without a treaty. They can try again.', 'bad', 3, { land: STORMWATCH });
    }
    for (const w in daily) this.store[w] = (this.store[w] ?? 0) - Math.max(0, daily[w] - this.leftOver(w));
    trip.hungry = 0; trip.days++;
    if (trip.days < LONG) return say('stormwatch', war ? tx`Day ${trip.days} of ${LONG} of the siege.` : tx`Day ${trip.days} of ${LONG} of the talks.`, 'plain', 1);
    if (war) this.#battle(say); else this.#win(say);
  }
  #battle(say) {
    const g = this.#game, { trip, step } = this, attack = strength(g, trip.soldiers + trip.towers * TOWER_WORTH), defence = this.#strengthOf(step), odds = oddsOf(attack, defence), won = this.#random() < odds;
    const lost = lossesOf(trip.soldiers, won, won ? odds : 1 - odds, this.#random()), losses = lost ? tx` You lost ${soldiersText(lost)}.` : ' Everyone came through.';
    g.soldiers -= lost; trip.soldiers -= lost;
    if (lost) g.rivals.grieve(Math.min(4, lost * 0.5));
    if (won) return this.#win(say, losses, lost);
    const burnt = trip.towers; trip.towers = 0; this.#turnBack();
    const text = told(['Your attack on the harbour fort was beaten back.', 'Your attack on the wall was beaten back.', 'The castle held out.'][step], losses, burnt && ' The siege towers are burnt.');
    say('battle', text, 'bad', 3, { land: STORMWATCH }); g.emit({ kind: 'battle', text, won: false, losses: lost, land: STORMWATCH });
  }
  /** The next part is the player's, with whatever stood there before. */
  #win(say, after = '', losses = 0) {
    const g = this.#game, { land, way, step } = this, first = !this.taken, has = f => tilesOf(f).every(([x, y]) => stormPart(x, y) <= step + 1);
    this.step++; this.taken = false;
    g.figures = [...g.figures, ...this.held.filter(has)]; this.held = this.held.filter(f => !has(f));
    if (!g.figureAt(land.landing.x, land.landing.y)) { g.figures = [...g.figures, { type: 'Landing', x: land.landing.x, y: land.landing.y, level: 1 }]; g.addLove(TYPES.Landing.love); }
    if (this.won) { this.nextFavour = this.#later(FAVOUR, FAVOUR.first); this.attack = null; this.store = {}; this.saving = false; } else this.nextAttack = this.#later(BACK, BACK.first);
    this.#turnBack();
    const text = told((way === 'war' ? [first ? 'The harbour fort has fallen. The shore of Stormwatch is yours.' : 'The harbour fort is yours again.', first ? 'You are over the wall. The middle of Stormwatch is yours.' : 'The wall is yours again.', 'The castle has opened its gates. Stormwatch is yours for good, and the Storm Queen is your ally.']
      : ['The Storm Queen enjoyed the feast. You may settle the shore of Stormwatch.', 'The Storm Queen is moved by your gift and opens the wall. The middle of Stormwatch is yours.', 'The treaty is signed. Stormwatch is yours for good, and the Storm Queen is your ally.'])[step], after);
    g.rivals.hold();
    say(way === 'war' ? 'battle' : 'stormwatch', text, 'good', 3, { land: STORMWATCH });
    if (way === 'war') g.emit({ kind: 'battle', text, won: true, losses, land: STORMWATCH });
    if (this.won) say('stormwatch', 'Her treasure is yours too: the Season Clock. Every spring it can hold one season on one island.', 'good', 3);
  }

  // ---- the Storm Queen strikes back
  /** The attack on its way: null or { part, soldiers, until, odds }. */
  get threat() {
    const a = this.attack;
    return a && { part: this.step, soldiers: a.soldiers, until: a.until, odds: oddsOf(a.soldiers, this.#game.rivals.guardOf(STORMWATCH)) };
  }
  #threaten(say) {
    const g = this.#game;
    this.attack = { soldiers: Math.round(BACK.soldiers[this.step] * (0.8 + 0.4 * this.#random())), until: g.day + BACK.warning };
    g.rivals.hold();
    const { odds, soldiers } = this.threat, text = told(this.step === 1 ? 'The Storm Queen wants the harbour fort back.' : 'The Storm Queen wants the wall back.', tx` ${soldiersText(soldiers)} come in ${BACK.warning} days, with a ${Math.round(odds * 100)}% chance to win.`);
    say('threat', text, 'bad', 3, { land: STORMWATCH }); g.emit({ kind: 'threat', text, land: STORMWATCH });
  }
  #defend(say) {
    const g = this.#game, { odds, soldiers } = this.threat, lostIt = this.#random() < odds, lost = Math.min(soldiers, lossesOf(g.soldiers - g.away, !lostIt, lostIt ? 1 - odds : odds, this.#random())), losses = lost ? tx` You lost ${soldiersText(lost)}.` : ' You lost nobody.';
    this.attack = null; g.soldiers -= lost; this.nextAttack = this.#later(BACK);
    if (!lostIt) {
      const text = told(tx`Your people on Stormwatch held out against ${soldiersText(soldiers)} of the Storm Queen.`, losses);
      g.addLove(2); say('battle', text, 'good', 3, { land: STORMWATCH, love: 2 }); return g.emit({ kind: 'defended', text, land: STORMWATCH, losses: lost });
    }
    const gone = f => tilesOf(f).some(([x, y]) => stormPart(x, y) >= this.step), rest = g.figures.filter(gone);
    g.figures = g.figures.filter(f => !gone(f));
    for (const f of rest) delete f.lodgers;
    this.held.push(...rest.filter(f => !TYPES[f.type].keepsake)); // people save their keepsakes: they wait to be placed again
    this.step--; this.taken = true;
    const turned = this.trip && !this.trip.back; if (turned) this.#turnBack();
    const love = g.rivals.grieve(6), text = told(this.step ? 'The Storm Queen took the wall back.' : 'The Storm Queen took the harbour fort back.', losses, rest.length && ' What you built there rests until you win it again.', turned && ' Your army is on its way home.');
    g.rivals.hold();
    say('battle', text, 'bad', 3, { land: STORMWATCH, love: -love }); g.emit({ kind: 'invaded', text, land: STORMWATCH, losses: lost });
  }

  // ---- favours of an ally
  /** null or { id, text, until, love, days, reason }. days: how long the sea stays calm. */
  get asks() {
    const f = this.favour, what = f && FAVOURS.find(o => o.id === f.id), g = this.#game;
    if (!f) return null;
    const have = what.ware ? this.leftOver(what.ware) : 0, reason = what.ware ? have < f.n ? tx`You have ${have} left over today.` : '' : g.money < f.money ? tx`You need $${Math.ceil(f.money - g.money)} more.` : '';
    return { id: f.id, text: what.text(f), until: f.until, love: FAVOUR.love, days: FAVOUR.calm, reason };
  }
  /** Does her the favour, or with false declines it: she does not mind. */
  answer(yes) {
    const { asks, favour } = this, g = this.#game;
    if (!asks || yes && asks.reason) return false;
    if (yes) { g.money -= favour.money; g.addLove(FAVOUR.love); this.calm = g.day + FAVOUR.calm; }
    this.favour = null; this.nextFavour = this.#later(FAVOUR); g.settle();
    return true;
  }
  #favours(say) {
    const g = this.#game;
    if (this.favour) { if (this.favour.until <= g.day) { this.favour = null; this.nextFavour = this.#later(FAVOUR); } return; }
    if (g.day < this.nextFavour) return;
    const what = FAVOURS[Math.floor(this.#random() * FAVOURS.length)];
    this.favour = { id: what.id, until: g.day + FAVOUR.stays, n: what.ware ? FAVOUR.units : 0, money: what.money ? Math.max(100, Math.round(g.moneyProduction / g.extras.income * what.money / 10) * 10) : 0 };
    say('stormwatch', `${this.asks.text} ${tx`She can wait for ${FAVOUR.stays} days, and does not mind a no.`}`, 'plain', 2, { land: STORMWATCH });
  }

  // ---- for the page and the world
  /** The three steps: [{ name, text, defence, state: 'won' | 'next' | 'later', taken }]. */
  get steps() { return NAMES[this.way].map(([name, text], i) => ({ name, text, defence: this.way === 'war' ? i === this.step ? this.#strengthOf(i) : HELD_BY[i] : 0, state: i < this.step ? 'won' : i === this.step ? 'next' : 'later', taken: i === this.step && this.taken })); }
  /** What there is to see: her fort and her wall as long as they are hers, an army before the castle, and whose friend she is. */
  get stands() { return { fort: this.step < 1, wall: this.step < 2, siege: this.way === 'war' && this.step === PARTS - 1 && Boolean(this.trip) && !this.trip.back && this.trip.until <= this.#game.day, won: this.won }; }
  get traffic() {
    const t = this.trip;
    return t ? [{ id: 'stormwatch', kind: this.way === 'war' ? 'army' : 'visitor', from: t.back ? STORMWATCH : 'Home', to: t.back ? 'Home' : STORMWATCH, color: '#e0607e', leave: t.back ? Math.max(t.leave, t.back - CROSSING) : t.leave, until: t.back || t.until }] : [];
  }

  toJSON() {
    const { step, taken, held, saving, store, towers, trip, attack, nextAttack, favour, nextFavour, calm, seed } = this;
    return { step, taken, held, saving, store, towers, trip, attack, nextAttack, favour, nextFavour, calm, seed };
  }
  /** Whether a figure may stand where it does: 'here' for the player's own, 'held' for those that rest. */
  fits(f, held) {
    const parts = tilesOf(f).map(([x, y]) => stormPart(x, y)), l = landAt(f.x, f.y);
    return tilesOf(f).every(([x, y]) => !isCastle(x - l.x, y - l.y) && (f.type === 'Landing' || x !== l.landing.x || y !== l.landing.y)) && (held ? this.taken && parts.every(Boolean) && Math.max(...parts) > this.step && Math.max(...parts) <= PARTS - 1 && !TYPES[f.type].keepsake : Math.max(...parts) <= this.step);
  }
  // Nothing in a save is trusted. The figures are checked with those of the kingdom, see Game.
  #load(s) {
    const ok = test => { if (!test) throw new Error('Unreadable save'); }, int = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi, { day, soldiers } = this.#game, war = this.way === 'war';
    ok(s && typeof s === 'object' && int(s.step, 0, PARTS) && typeof s.taken === 'boolean' && typeof s.saving === 'boolean' && Array.isArray(s.held) && int(s.towers, 0, MOST_TOWERS) && int(s.seed, 1, 2147483646));
    ok(!s.taken || s.step < PARTS - 1 && this.strikesBack); ok(s.taken || !s.held.length);
    ok([s.nextAttack, s.nextFavour, s.calm].every(n => int(n, 0, day + 100)) && (s.step === PARTS || !s.calm && !s.nextFavour && !s.favour));
    ok(s.store && typeof s.store === 'object' && Object.entries(s.store).every(([w, n]) => Object.hasOwn(WARES, w) && int(n, 0, 1000)));
    ok(war || !s.towers); ok(s.step || s.taken || !s.towers);
    const t = s.trip, a = s.attack, f = s.favour;
    ok(t === null || t && int(t.leave, 1, day) && int(t.until, t.leave + 1, t.leave + CROSSING) && int(t.back, 0, day + CROSSING) && (t.back ? t.back > day : s.step < PARTS && (s.step === PARTS - 1 || t.until > day)) && int(t.days, 0, t.back ? LONG : LONG - 1) && int(t.hungry, 0, PATIENCE)
      && int(t.towers, 0, MOST_TOWERS) && // up to 1.8.0 more could be built while some were away
      (war ? int(t.soldiers, t.back ? 0 : 1, soldiers) : t.soldiers === 0 && !t.towers) && (s.step === PARTS - 1 || t.back || !t.days && !t.hungry));
    ok(a === null || a && this.strikesBack && int(s.step, 1, PARTS - 1) && int(a.soldiers, 1, 200) && int(a.until, day + 1, day + BACK.warning));
    ok(f === null || f && FAVOURS.some(o => o.id === f.id && (o.ware ? f.n === FAVOUR.units && f.money === 0 : f.n === 0 && int(f.money, 100, 1e9))) && int(f.until, day + 1, day + FAVOUR.stays));
    const { step, taken, saving, towers, nextAttack, nextFavour, calm, seed } = s;
    Object.assign(this, { step, taken, saving, towers, nextAttack, nextFavour, calm, seed, store: { ...s.store } });
    this.trip = t && { soldiers: t.soldiers, towers: t.towers, leave: t.leave, until: t.until, back: t.back, days: t.days, hungry: t.hungry };
    this.attack = a && { soldiers: a.soldiers, until: a.until };
    this.favour = f && { id: f.id, until: f.until, n: f.n, money: f.money };
  }
}
