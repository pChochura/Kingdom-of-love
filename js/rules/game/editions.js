// A part of the player's kingdom, see game.js: how kingdoms from older editions come to the rules of today.
import { tx } from '../../language/lang.js';
import { Night } from './night.js';
import { TYPES, granaryGives, landAt, oldRoom, signed } from '../kingdom.js';
import { OLD_DAYS } from '../needs.js';

export class Editions extends Night {
  /**
   * Brings a kingdom from before edition 2 to the rules of today: its granaries lived on sawmills and mills, now they store grain. What love they lose
   * comes for ten more days, so there is time to connect mills and farms, and a granary may choose its way again, because both ways mean something else now.
   * The help is an ordinary boost, and the version stays the same: a copy of the game that does not know editions can still read the save.
   */
  _refit() {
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
  _rehouse(third) {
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
  _hireCrews() {
    const { crews } = this;
    if (!crews) return;
    const empty = [...crews.values()].filter(n => !n).length, lost = Math.min(10, Math.round((this.drain - this.asIfStaffed(() => this.drain)) * 10) / 10);
    if (lost >= 0.1 && this.boosts.length < 50) this.boosts.push({ from: 'gardener', until: this.day + 10, love: lost });
    this.emit({ kind: 'stores', text: tx`Every workplace now has workers of its own, and makes nothing without them.${empty ? tx` Workplaces without anybody: ${empty}. Build homes, or say on the page of a building that it gets workers first.` : ''}` });
  }

  /** Before edition 6 any food, comfort or luxury would do, and nobody worked less without it. Now every good has its part. Nothing counts for the first ten days. */
  _beginBars() {
    if (!this.hasBars) return;
    this.needs = this._announced(OLD_DAYS).needs;
    if (Object.keys(this.needs).length) this.emit({ kind: 'needs', text: tx`Your people now want some of every good: food to work well, comfort for larger houses, luxury for what is grand. Nothing counts for the next ${OLD_DAYS} days.` });
  }
}
