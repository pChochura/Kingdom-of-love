// The first part of the player's kingdom, see game.js: its rules, what is unlocked, and what there is to tell.
import { FORGED, MOST_ABROAD } from './shared.js';
import { BUILDABLE, DIFFICULTIES, Kingdom, RANKS, TYPES, isSea, landAt, suits } from '../kingdom.js';
import { seaIsOpen } from '../mega.js';
import { hear } from '../reign.js';

export class Basics extends Kingdom {
  _events = [];

  /** For everything that wants to tell the player something; see takeEvents. */
  emit(event) { this._events.push(event); this.reign = hear(this.reign, event.kind, event); }
  /**
   * Everything since last asked: { kind: 'rank' | 'won' | 'wonders' | 'lost' | 'wish' | 'granted' | 'expired' | 'deed' | 'settled' | 'cruise' | 'storm' | 'season' | 'visitor' | 'left' | 'journey' | 'keepsake',
   * rank?, reward?, wish?, deed?, land?, voyage?, season?, visitor?, text? }, and what the rivals emit.
   */
  takeEvents() { return this._events.splice(0); }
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
}
