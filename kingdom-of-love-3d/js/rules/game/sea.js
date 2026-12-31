// A part of the player's kingdom, see game.js: the open sea, land made out of it, Stormwatch and the Season Clock.
import { tr, tx } from '../../language/lang.js';
import { clockOffer, lastingOf, setClock } from '../clock.js';
import { cash, lower, pick } from './shared.js';
import { Supplies } from './supplies.js';
import { LANDS, RANKS, TYPES, WEDDING, landAt } from '../kingdom.js';
import { borderedLands, planGround, readyGround, tilePrice, whyNoGround } from '../land/filling.js';
import { FINDS } from '../land/finds.js';
import { STANDS, groundNow, islandsNow, massOf, moreGround, placeIsland, placeStormwatch, useStart } from '../land/lands.js';
import { SEA_MOST, fillOffers, fitsOn, priceOf } from '../land/offers.js';
import { Storm } from '../storm.js';

export class Sea extends Supplies {
  // ---- the open sea
  /**
   * Gives the player one more island, settled at once: { kind, name, shape }, as designIsland() in lands.js makes it, with x, y when it has a place of its own. Returns its land, or null when
   * there is no room for it; then nothing has changed. Money is up to the caller. The scene follows with the next sync() in page/sync.js.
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
  _fillSea() {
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
    this._fillSea(); this.settle();
    return true;
  }
  /** The night brings the islands that were bought. */
  _landfall(say) {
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
  /** The islands whose border can be seen: from the day land can be made. */
  get bordered() { return this.canMakeGround ? borderedLands(this) : []; }
  planGround(tiles) { return planGround(this, tiles); }
  whyNoGround(x, y, before = []) { return this.canMakeGround ? whyNoGround(this, x, y, before) : 'This begins with the open sea.'; }
  /** Orders new ground: paid at once, there in the morning. Returns what planGround() says. */
  makeGround(tiles) {
    const none = { tiles: [], count: 0, cost: 0, reason: '' };
    if (!this.canMakeGround) return none;
    return this._step([], () => {
      const plan = planGround(this, tiles);
      if (plan.count) { this.money -= plan.cost; this.works = [...this.works, ...plan.tiles.filter(t => t.ok).map(({ x, y, land, price }) => ({ x, y, land, paid: price }))]; this.settle(); }
      return plan;
    }, p => p.count && tx`Ordered ${p.count} ${p.count === 1 ? 'tile' : 'tiles'} of new land`);
  }
  /** The night brings the ground that was ordered. */
  _riseGround(say) {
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
  _dig(say) {
    for (const f of this.figures.filter(f => f.type === 'DigSite')) {
      const left = FINDS.filter(o => !this.finds.includes(o.id));
      if (!left.length) return;
      if (this.random() >= this.findChance(f) * this.filled(f)) continue;
      const find = pick(this, left); this.finds = [...this.finds, find.id];
      say('find', tx`Your diggers found something: ${lower(tr(find.name))}. ${find.text}`, 'good', 3, { figure: f });
    }
  }
  /** Whether what stands on an island from the start is where it was when the island came: nothing that never was, and all of it but what can be dug out. A treehouse stands for its tree. */
  _standsWell() {
    const all = [...this.figures, ...this.rivals.figures], typeOf = f => TYPES[f.type].on ?? f.type, at = new Map(all.filter(f => Object.values(STANDS).includes(typeOf(f))).map(f => [`${f.x},${f.y}`, typeOf(f)]));
    for (const l of LANDS) for (const [i, j] of l.stands ?? []) { const key = `${l.x + i},${l.y + j}`, type = STANDS[l.kind]; if (at.get(key) === type) at.delete(key); else if (!TYPES[type].digs) return false; }
    return !at.size;
  }

  /** How many islands of the open sea are the player's. Stormwatch is none of them. */
  get openIslands() { return this.islands.filter(l => l.kind !== 'storm').length; }
  /** From the first day of the open sea Stormwatch lies on the horizon. */
  _sightStormwatch() {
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
}
