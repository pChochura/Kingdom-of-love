// A part of the player's kingdom, see game.js: ships and voyages, also those that sail in real time.
import { tx } from '../../language/lang.js';
import { cash, some } from './shared.js';
import { Undo } from './undo.js';
import { ISLANDS, SETTLE_COST, TYPES, VARIETY, VOYAGES, labelOf, signedCash } from '../kingdom.js';
import { FRIENDLY, FRIENDLY_LOVE } from '../old.js';
import { JOURNEY_TIME, give, treasure } from '../reign.js';

export class Ships extends Undo {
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
    this._openYear();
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
  _dock(tips, say) {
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
      if (v.kind === 'far' && this._stormed(v) && !this.storm?.calms) {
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
}
