// The Town of the Day: a small town for a few minutes, the same for everybody on the same date. Pure rules, no interface: see pages/daily.js. Which towns there are stands in
// towns.js, which sim/towns.mjs writes; where the page is and what the browser keeps of it, in town.js.
import { Game } from '../game.js';

/** Days a town lasts, how much love it needs on the last morning for more than one heart, and the rank it begins with: Town. */
export const DAYS = 10, WARMTH = 60, RANK = 2;
const YEAR = 2; // the first year has the same weather for everybody
const SEASON_IDS = ['spring', 'summer', 'autumn', 'winter'], NEVER = 1e9;

/** What is special about a town. bans: what cannot be built. money: to begin with. boost: as in Game.boosts, for all days. */
export const TWISTS = {
  open: { name: 'An open field', text: 'Nothing special today: you may build whatever a town can.' },
  dry: { name: 'The dried-up pond', text: 'No ponds, canals or sprinklers. Only wells give water.', bans: ['Pond', 'Canal', 'Sprinkler'] },
  saws: { name: 'The silent sawmill', text: 'Nobody wants the noise: no sawmills.', bans: ['Sawmill'] },
  bread: { name: 'No bread today', text: 'The miller is on holiday: no mills and no wheat.', bans: ['Mill', 'Wheat'] },
  bare: { name: 'Not a single tree', text: 'No trees, conifers or cherries. Love has to come from somewhere else.', bans: ['Tree', 'Conifer', 'Cherry', 'Nursery'] },
  land: { name: 'Feet on the ground', text: 'No harbours and no fisheries: live off the land.', bans: ['Harbour', 'Fishery'] },
  poor: { name: 'Two coins in the pocket', text: 'You begin with very little money.', money: 250 },
  rich: { name: 'A generous aunt', text: 'You begin with plenty of money.', money: 1500 },
  masters: { name: 'Master builders', text: 'Upgrades cost 40% less, on all ten days.', boost: { upgrades: 0.4 } },
  golden: { name: 'Golden days', text: 'Everything earns 30% more, on all ten days.', boost: { income: 0.3 } },
  sweet: { name: 'Love is in the air', text: 'The town gets 3% more love a day.', boost: { love: 3 } },
};
const MONEY = 600;

/** What counts in the end. of(game): how much of it there is now. */
export const GOALS = {
  people: { text: 'Give a home to as many people as you can.', of: g => g.population },
  income: { text: 'Earn as much money a day as you can.', of: g => Math.max(0, Math.round(g.moneyProduction)) },
  purse: { text: 'Have as much money as you can.', of: g => Math.max(0, Math.floor(g.money)) },
};

/** A town as the player builds it. t: from townOn() in town.js. saved: how it stood, not trusted; throws when it cannot be read. */
export class Town extends Game {
  constructor(t, saved) {
    super(saved ?? null, t.seed, 'peaceful', t.start);
    this.town = t;
    const { money = MONEY, boost } = this.plan;
    this.first = this.climate.startOf(YEAR, SEASON_IDS.indexOf(t.season));
    if (!saved) {
      // Nobody comes by and nobody wishes for anything: there luck would decide.
      Object.assign(this, { rank: RANK, money, day: this.first, nextVisitDay: NEVER, nextWishDay: NEVER });
      if (boost) this.boosts.push({ from: 'architect', until: this.first + DAYS + 1, ...boost });
      this.furnish();
    } else if (this.day < this.first || this.day > this.first + DAYS) throw new Error('Unreadable save');
    this.recount();
  }
  /** What it begins with: { money, boost }. */
  get plan() { return TWISTS[this.town.twist]; }
  /** What stands there on the first morning: nothing but the monument. A rescue has more, see rescue.js. */
  furnish() {}
  /** Whether nothing was done yet: everything costs money. */
  get untouched() { return this.day === this.first && this.money === (this.plan.money ?? MONEY); }
  /** Ten days are too short for bars as well. */
  get hasBars() { return false; }
  get bans() { return TWISTS[this.town?.twist]?.bans ?? []; } // none yet while Game is being made
  unlocked(type) { return !this.bans.includes(type) && super.unlocked(type); }
  get buildable() { return super.buildable.filter(t => !this.bans.includes(t)); }
  /** Ten days are too short for a reign. */
  get won() { return false; }
  /** 1 on the first day, DAYS on the last one. */
  get townDay() { return Math.min(DAYS, this.day - this.first + 1); }
  get finished() { return !this.over && this.day >= this.first + DAYS; }
  /** How it stands: { value, love, warm, hearts }. hearts: what it would be if this were the last morning. */
  get standing() {
    const value = GOALS[this.town.goal].of(this), warm = this.love >= WARMTH;
    return { value, love: Math.floor(this.love), warm, hearts: heartsFor(this.town, value, warm) };
  }
  nextDay() {
    if (this.finished) return { report: { day: this.day, lines: [] }, tips: [], died: [], grown: [], over: this.over };
    const night = super.nextDay();
    delete night.report.past; // a town that stands over New Year has no year to look back on
    return night;
  }
}
/** One heart for a finished town, and the others only when love is high enough too. */
export const heartsFor = ({ hearts: [two, three] }, value, warm) => !warm || value < two ? 1 : value < three ? 2 : 3;
