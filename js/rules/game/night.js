// A part of the player's kingdom, see game.js: the night, and what is told in the morning.
import { tx } from '../../language/lang.js';
import { Advice } from './advice.js';
import { cash, cheerOf, helpOf, some } from './shared.js';
import { VOYAGES, WEDDING, labelOf, signedCash, signedLove } from '../kingdom.js';
import { buildOn, queensDays } from '../mega.js';
import { GIFT_DAY, GIFT_LOVE, giftOf } from '../old.js';
import { beforeNight } from '../reign.js';
import { EFFECTS, SEVERITY_NAMES, WEATHER } from '../weather.js';
import { allStand } from '../wonders.js';

export class Night extends Advice {
  /** How the kingdom stands: with this the end of the year compares it. */
  _mark() {
    return { day: this.day, people: this.population, money: Math.round(this.money), love: Math.round(this.love * 10) / 10, rank: this.rank, done: this.done.length, islands: this.settled.map(l => l.name), won: this.rivals.list.filter(r => r.status !== 'free').map(r => r.id) };
  }
  /** Nothing lifts love above the ceiling, neither a new tree nor a feast. What is above it already fades at night. */
  addLove(n) { if (n <= 0) super.addLove(n); else this.love = Math.max(this.love, Math.min(this.ceiling, this.love + n)); }

  /** Returns { report, tips: [{figure, kind, amount, text}], died: [figure], grown: [figure], over }. */
  nextDay() {
    const before = { money: this.money, love: this.love, people: this.population }, lines = [], tips = [], chores = this.plannedChores(), { wedding, sites, comforts, ceiling } = this, eve = this.batch(() => beforeNight(this));
    const say = (kind, text, tone = 'plain', weight = 1, more = {}) => lines.push({ kind, text, tone, weight, ...more });
    this._steps = []; this.lowest = Math.min(0, this.money);
    if (wedding?.today) this.money -= wedding.price;
    const played = this.weather; // the weather of the day that ends now
    this.day++;
    const newSeason = this.seasonDay === 1;
    if (newSeason) { this.emit({ kind: 'season', season: this.season.id, text: this.season.text }); say('season', tx`${this.season.name} is here. ${this.season.text}`, 'plain', 3); }
    this.#weatherNews(played, say);
    this.passing = played;
    let grown;
    try { grown = this.growPlants(helpOf(chores)); } finally { this.passing = null; }
    this._dock(tips, say); this._landfall(say); this._riseGround(say); this._dig(say);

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
    super.addLove(this._held(this._loveWith(wedding) + cheer, ceiling)); // as it was foretold
    this._useLarder(wedding?.today ? wedding.guests : 0, say);
    const died = this.clearDead();
    const back = this.replant ? this._putBack(died) : { n: 0 }, withered = died.length === 1 ? tx`A ${labelOf(died[0].type).toLowerCase()} withered` : tx`${died.length} plants withered`;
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
    this._afterSupper(comforts, say);
    this._fillSea();
    if (this.sea && !this.sea.told) say('sea', 'Your ships now find new islands in the open sea. You can buy them on the page of your ships.', 'good', 3);
    if (!this.over && this.reign.year) { eve.died = died.length > 0; this._royalNight(eve, say); }
    this._payLoan(say);
    this._payTaxes(say);
    if (this.staffing < 1 && !this.over) say('jobs', tx`Too few people for the work. Empty jobs: ${this.jobs + this.soldiers - this.population}.`, 'bad', 1);
    if (newSeason && this.season.id === 'winter' && !this.goods.includes('Timber')) say('cold', 'There is no timber for the stoves. Build a sawmill beside trees, or buy some.', 'bad', 3);
    const tonight = this.loveDrift;
    if (this.love > 0 && tonight < 0 && this.love < -6 * tonight) say('love', tx`${this.loveChange > this.loveProduction ? tx`Your people miss ${Math.round(-this.loveProduction)}% love a day. It fades by ${Math.round(-tonight * 10) / 10}% a night and` : 'Love'} runs out in ${some(Math.ceil(this.love / -tonight), 'day')}. Plant trees, or hold off on houses.`, 'bad', 3);
    if (this.over) { this.emit({ kind: 'lost', reason: this.homeLost ? 'home' : 'love', text: this.homeLost ? 'Your home has fallen.' : 'There is no love left.' }); say('lost', this.homeLost ? 'Your home has fallen.' : 'There is no love left.', 'bad', 4); }

    lines.sort((a, b) => b.weight - a.weight);
    for (const l of lines) l.weight = Math.min(3, l.weight);
    const report = { day: this.day, season: this.season.id, newSeason, money: Math.round(this.money - before.money), love: this.love - before.love, population: this.population - before.people, lines: lines.slice(0, 6) };
    if (report.lines.some(l => l.kind === 'sea')) this.sea = { ...this.sea, told: true };
    if (this.yearDay === 1) { report.past = this.since; this.since = this._mark(); } // how it was a year ago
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
  _stormed(v) {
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
      this.wish = this._newWish();
      this.emit({ kind: 'wish', wish: this.wish });
    }
    if (this.old && !this.over && this.year > 1 && this.yearDay === GIFT_DAY) {
      this.recount();
      const money = giftOf(this), who = this.old.name || 'Old Kingdom';
      this.earn(money); this.addLove(GIFT_LOVE);
      say('friends', tx`A ship from ${who} brought ${cash(money)} and love from old friends.`, 'good', 2, { money, love: GIFT_LOVE, land: 'Old Kingdom' });
    }
    if (this.guest && this.day >= this.guest.until) this._guestLeaves(); // quietly
    else if (!this.guest && this.rank > 0 && this.day >= this.nextVisitDay && !this.over) {
      this.recount(); this._newGuest();
      const { visitor } = this;
      this.emit({ kind: 'visitor', visitor: visitor.id, text: visitor.name }); say('visitor', tx`${visitor.name} came to see you.`, 'plain', 2);
    }
    this.recount();
  }
}
