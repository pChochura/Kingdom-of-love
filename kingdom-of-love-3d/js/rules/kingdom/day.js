// A part of every kingdom, see kingdom.js: what a day brings and costs, in money and love.
import { tx } from '../../language/lang.js';
import { COLD, CROWD, DRAIN, MOST_EACH, ROOMY, SOLDIER_UPKEEP, WORTH, fading } from './balance.js';
import { WATER, laid, soilAt } from './kinds.js';
import { amounts } from './numbers.js';
import { Reach } from './reach.js';
import { TYPES, at, guildMoney, isGreen, isPlant, isWorkplace, took } from './types.js';
import { ALWAYS, LANDS, landAt } from '../land/lands.js';
import { calmOf } from '../mega.js';
import { EFFECTS } from '../weather.js';

export class Day extends Reach {
  // ---- what a day brings
  _work(f) {
    let money = 0, love = 0;
    TYPES[f.type].work?.(this, f, (o, m, l) => { money += m; love += l; });
    return { money, love };
  }
  /** What the money of a figure is multiplied by: hands, season, guild. */
  _busy(f, hands = this.filled(f)) {
    const t = TYPES[f.type], guild = isWorkplace(f) && this.landmark('Guildhall', f);
    return (t.jobs ? hands * this.paceOf(f) : 1) * this._inSeason(f) * this.weatherFactor(f.type, f) * (guild ? 1 + at(guildMoney, guild) : 1);
  }
  /** Whether too few people make it earn or plant less. What brings only love, such as a church, does so with fewer hands too. */
  slowed(f) { return this.filled(f) < 1 && Boolean(TYPES[f.type].sows || this.batch(() => this._work(f).money)); }
  /** What one figure makes per day, before the mood of the people. */
  production(f) {
    return this.batch(() => { const p = this._work(f); return { money: p.money && p.money * this._busy(f), love: p.love }; });
  }
  /**
   * What a figure reaches, also when it is not built yet or has another level: { via, tiles, targets: [{ figure, text, good, money, love, path?, truffles? }], own }.
   * path: how it came by road, see deliveries. truffles: pigs of the one dig under the other.
   * moved: the figure that would leave its place for this one. text is what the two mean to each other. money and love are the target's part in production(); own is what the figure makes by itself.
   */
  coverage({ type: asked, x, y, level: wanted = 1, path, moved, turned }) {
    const met = this._allUnder({ type: asked, x, y, turned }), [there] = met, { type, level: least } = laid(asked, wanted), built = there?.type === type && there.x === x && there.y === y && !(TYPES[asked].lays && there.level < least), { figures } = this;
    const over = !built && (TYPES[asked].lays && there?.type === 'Road' || there && TYPES[asked].on === there.type), level = built && TYPES[asked].lays ? there.level : least;
    const f = built ? there : { type, x, y, level, path, ...(turned && { turned }), ...(TYPES[type].maxLife && { life: TYPES[type].maxLife({ level }) }) }, was = f.level;
    const others = figures.filter(o => !met.includes(o) && o !== moved), staffing = [];
    const state = list => list.map(o => ({ ...this.production(o), dry: isPlant(o) && !this.watered(o) }));
    const earns = this.incomeFactor; // what the player gets of it
    try {
      f.level = level; this.figures = [...others, f];
      const own = { money: 0, love: 0 }, parts = new Map(), add = (o, money, love, defence = 0) => {
        const p = o === f ? own : parts.get(o) ?? parts.set(o, { money: 0, love: 0, defence: 0 }).get(o);
        p.money += money; p.love += love; if (o !== f) p.defence += defence;
      };
      const paths = new Map(), dug = new Set();
      const [area, reached, after] = this._fresh(() => {
        const area = this.area(f), busy = this._busy(f), reached = [];
        TYPES[type].work?.(this, f, (o, m, l) => add(o, m * busy, l));
        TYPES[type].defence?.(this, f, (o, d) => add(o, 0, 0, d));
        for (const [x, y] of area.tiles) { const o = this.figureAt(x, y); if (o && o !== f && !(TYPES[o.type].size && reached.includes(o))) reached.push(o); }
        for (const o of parts.keys()) if (!reached.includes(o)) reached.push(o); // a giant tree helps from further away
        for (const o of this._usersOf(f)) if (!reached.includes(o)) reached.push(o);
        for (const d of this._hauls().get(f) ?? []) { paths.set(d.figure, d.path); if (!reached.includes(d.figure)) reached.push(d.figure); }
        for (const o of reached) {
          const d = this._hauls().get(o)?.find(d => d.figure === f || type === 'Road' && d.path.some(([a, b]) => a === x && b === y));
          if (d) paths.set(o, d.path);
          if (type === 'Farm' ? this.digs(f).includes(o) : type === 'Walnut' && o.type === 'Farm' && this.digs(o).includes(f)) dug.add(o);
        }
        staffing.push(['staffing', this.staffing], ['crews', this.crews]); // otherwise a new workplace seems to take from every other one
        return [area, reached, state(reached)];
      });
      this.figures = over ? [...others, there] : others;
      const before = this._fresh(() => state(reached), staffing);
      const targets = reached.flatMap((o, i) => {
        const p = parts.get(o) ?? { money: 0, love: 0, defence: 0 }, money = after[i].money - before[i].money, love = after[i].love - before[i].love;
        // Two of a kind take from each other: show what the other one loses.
        // A better road over an old one: only what is new.
        const m = o.type === type || over ? money : p.money + money, l = o.type === type || over ? love : p.love + love, way = paths.get(o), pigs = dug.has(o);
        const sum = amounts(m * earns, l), text = [pigs ? sum ? tx`${sum} truffles` : 'pigs dig here' : sum, p.defence && tx`+${p.defence} defence`, before[i].dry && !after[i].dry && (WATER.includes(type) ? 'watered' : 'cared for')].filter(Boolean).join(', ');
        return text || !over && (p.money || p.love) || way ? [{ figure: o, text: text || amounts(p.money * earns, p.love) || 'counts here', good: m + l * WORTH.love >= 0, money: p.money, love: p.love, ...(way && { path: way }), ...(pigs && { truffles: true }) }] : [];
      });
      return { ...area, targets, own };
    } finally { f.level = was; this.figures = figures; }
  }
  // A road network pays once, not once per tile.
  payers() {
    const paid = new Set();
    return this.figures.filter(f => {
      if (f.type !== 'Road') return true;
      if (paid.has(f)) return false;
      this.connected(f).forEach(r => paid.add(r));
      return true;
    });
  }
  /** Homes a cold snap leaves alone: the ones a full granary keeps warm. */
  #snug() { return this.once('snug', () => { const warm = new Set(); for (const f of this.figures) if (f.type === 'Granary' && f.level > 7) for (const o of this.connected(f)) warm.add(o); return warm; }); }
  /** Homes with green around them: a heat wave is kinder there. */
  #shade() { return this.once('shade', () => new Set(this.figures.filter(f => this.capacity(f) && this.around(f, 2).some(o => isGreen(o, f))))); }
  /** Love the people cost a day. */
  get drain() { return this.burden * (1 - this.relief); }
  /** Homes where it is winter. */
  get winterHomes() { return this.once('winter homes', () => this.season.id !== 'winter' && !LANDS.some(l => this.ownSeason(l) === 'winter') ? [] : this.figures.filter(f => this.capacity(f) && this.seasonOf(f).id === 'winter')); }
  /** How much of the cold a winter ball keeps away: 0 without one, to 1. */
  get warmth() { return 0; }
  /** Homes without a warm stove: in winter those without timber, unless a full granary cares for them. Where winter never ends, that is so all year. */
  get coldHomes() { return this.once('cold', () => this.#coldHomes()); }
  #coldHomes() {
    const cold = new Set(), homes = this.winterHomes;
    if (!homes.length || this.warmth === 1 || this.goods.includes('Timber')) return cold;
    for (const f of homes) cold.add(f);
    for (const f of this.figures) if (f.type === 'Granary' && f.level > 7) for (const o of this.connected(f)) cold.delete(o);
    return cold;
  }
  /** Whether a home is cosy: where winter never ends, a warm stove is worth as much as a tree beside the house. */
  isCosy(f) { return ALWAYS[soilAt(f.x, f.y)?.kind] === 'winter' && !this.coldHomes.has(f); }
  /** What they would cost without any comforts. Winter is hard on homes without timber. Around a great treehouse nobody feels crowded: calm counts them, by its strength. */
  get burden() {
    // The town of a rival that joined stays a town of its own: its people do not crowd the player's.
    const calm = calmOf(this), towns = new Map(), add = (f, n) => { const land = landAt(f.x, f.y), key = land?.rival ? land : null, t = towns.get(key) ?? towns.set(key, { people: 0, cold: 0, calm: 0 }).get(key); t.people += this.capacity(f); t.cold += n; if (calm.size) t.calm += (this.capacity(f) + n) * (calm.get(land) ?? 0); };
    const cold = this.coldHomes, { chill, swelter } = EFFECTS[this.weather.id] ?? {}, shield = this.shield, snug = chill ? this.#snug() : null, shade = swelter ? this.#shade() : null;
    for (const f of this.figures) add(f, (cold.has(f) ? this.capacity(f) * (COLD - 1) * (1 - this.warmth) : 0) + (chill && !snug.has(f) ? this.capacity(f) * chill * this.weatherHere(f).k * shield : 0) + (swelter && !shade.has(f) ? this.capacity(f) * swelter * this.weatherHere(f).k * shield : 0));
    let sum = 0;
    for (const { people, cold, calm } of towns.values()) { const each = Math.min(MOST_EACH, DRAIN + CROWD * Math.max(0, people - ROOMY)); sum += (people + cold) * each - calm * (each - DRAIN); }
    return sum * this.rates.drain;
  }
  /** What the next night does to love. */
  get loveChange() { return fading(this.loveProduction, this.drain); }
  /** The same for each of them, on average. */
  get drainEach() { return this.population ? this.drain / this.population : DRAIN * this.rates.drain; }
  get upkeep() { return this.soldiers * SOLDIER_UPKEEP * (this.figures.some(f => f.type === 'Barracks' && took(f, 'kitchen')) ? 0.5 : 1); }
  /** What figures earn is multiplied by this: mood, difficulty, festivals. */
  get incomeFactor() { return this.mood.income * this.rates.income * this.extras.income; }
  _sum() {
    return this.batch(() => {
      let money = 0, love = this.extras.love - this.drain;
      const made = this.payers().map(f => ({ f, ...this.production(f) }));
      for (const p of made) { money += p.money; love += p.love; }
      return { made, money: money * this.incomeFactor - this.upkeep, love };
    });
  }
  /** Works out what a day brings, and returns it figure by figure. */
  recount() {
    const { made, money, love } = this._sum();
    this.moneyProduction = Math.round(money);
    this.loveProduction = love;
    return made;
  }
  addLove(n) { this.love = Math.min(100, Math.max(0, this.love + n)); }
  random() { this.seed = this.seed * 48271 % 2147483647; return this.seed / 2147483647; }
}
