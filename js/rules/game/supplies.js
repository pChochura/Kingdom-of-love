// A part of the player's kingdom, see game.js: food, comfort and luxury, the ice cellars and where all goods go.
import { tx } from '../../language/lang.js';
import { Basics } from './basics.js';
import { COMFORTS, DIFFICULTIES, FOREIGN, GOODS, LANDS, RANKS, TYPES, WEDDING, lack, landAt } from '../kingdom.js';
import { ballWarmth, sitesOf } from '../mega.js';
import { FEAST, HOUSE_LEVELS, HUNGER, NEW_DAYS, SLOWEST, announce, groupOf, heldBack, maker } from '../needs.js';

const CARTLOAD = 8; // units a day of what a merchant sold
/** What the town of a rival gives a day of its own goods once it is the player's: always enough for the wedding, and more when it is large. */
const tribute = people => Math.max(3, Math.round(people / 20));

export class Supplies extends Basics {
  // ---- food, comfort and luxury, see needs.js
  get hasBars() { return true; }
  /** Whether the player could make a good: its maker is open, and so is an island for it. */
  #canMake(good) { const type = maker(good); return this.buildable.includes(type) && this.unlocked(type); }
  _announced(wait) { return announce(this.needs, { rank: this.rank, day: this.day, open: good => this.#canMake(good) }, wait); }
  counted(goods) { return this.hasBars ? goods.filter(good => this.needs[good] <= this.day) : null; }
  get pace() { return 1 - SLOWEST * (1 - this.fed); }
  /** How high love can go: hungry people do not love everything. */
  get ceiling() { return this.batch(() => 100 - HUNGER * (1 - (this.hasBars ? this.comforts.find(c => c.id === 'food')?.share ?? 1 : 1))); }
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
  _announce() {
    if (!this.hasBars) return;
    const { needs, fresh } = this._announced(NEW_DAYS); this.needs = needs;
    if (fresh.length) this.emit({ kind: 'needs', text: tx`In ${NEW_DAYS} days your people will also want: ${fresh.map(g => g.toLowerCase()).join(', ')}.` });
  }
  /** After a night with these comforts: how people work tomorrow, what begins to count, and whether there is a feast. */
  _afterSupper(comforts, say) {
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
  _useLarder(guests, say) {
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
}
