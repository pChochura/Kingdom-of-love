// A part of the player's kingdom, see game.js: looking at the kingdom after every change, the first days with the matchmaker, and what the people wish for.
import { pick } from './shared.js';
import { Ships } from './ships.js';
import { OVER, STEPS } from '../guide.js';
import { BUILDABLE, DEEDS, RANKS, TYPES, WEDDING } from '../kingdom.js';
import { GIFT_DAY } from '../old.js';

export class Wishes extends Ships {
  // Every change to the kingdom ends here, so ranks and wishes can never be missed.
  settle() {
    if (!this._acting) this._steps = []; // anything else than building: there is no way back past it
    this.billet(); this.cellar = Math.min(this.cellar, this.larderRoom); this.recount(); this._checkGoal();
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
    this._announce(); this._openYear(); this._grantRoyal(); this._sightStormwatch();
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
  _newWish() {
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
}
