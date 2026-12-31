// A part of every kingdom, see kingdom.js: islands, people, their work and the goods they make.
import { COMFORTS } from './balance.js';
import { Base } from './base.js';
import { ALL_GOODS, GOODS, SEA_GOODS, roomIn } from './kinds.js';
import { TYPES, byPlace } from './types.js';
import { ISLANDS, landAt } from '../land/lands.js';

export class Work extends Base {
  // ---- islands, work and goods
  isSettled(land) { return Boolean(land.landing) && this.figureAt(land.landing.x, land.landing.y)?.type === 'Landing'; }
  get settled() { return ISLANDS.filter(l => this.isSettled(l)); }
  peopleOn(land) { return this.figures.reduce((n, f) => landAt(f.x, f.y) === land ? n + this.capacity(f) : n, 0); }
  jobsOf(f) {
    const n = TYPES[f.type].jobs?.[f.level - 1] ?? 0;
    return n && this.landmark('Guildhall', f)?.level > 2 ? n - 1 : n;
  }
  get jobs() { return this.once('jobs', () => this.figures.reduce((n, f) => n + this.jobsOf(f), 0)); }
  /** Share of the jobs that have someone to do them, 0..1. Soldiers do not work. */
  get staffing() { return this.once('staffing', () => Math.max(0, Math.min(1, (this.population - this.soldiers) / Math.max(this.jobs, 1)))); }
  /** Who works where while there are too few people: Map of workplace -> how many come. null when every job is filled, or when hands are shared evenly. */
  get crews() { return this.once('crews', () => this._shortOfHands ? this.#shareOut() : null); }
  get _shortOfHands() { return this.hasCrews && this.population - this.soldiers < this.jobs; }
  /**
   * First what the player marked, then what earns nothing itself: it keeps a town going with few hands. Then food for the homes and timber for their stoves, then the best paid work.
   * What a place would bring is asked as if everybody were at work, so that no crew depends on another one.
   */
  #shareOut() {
    const offers = this._fresh(() => this.figures.filter(f => this.jobsOf(f) > 0).map(f => {
      const jobs = this.jobsOf(f), { money } = this._work(f), { good } = TYPES[f.type];
      return { f, jobs, good, units: good ? this.unitsOf(f, money) : 0, pay: money * this._busy(f, 1) / jobs, turn: f.first ? 0 : money > 0 ? 3 : 1 };
    }), [['crews', null]]);
    offers.sort((a, b) => b.pay - a.pay || byPlace(a.f, b.f));
    const { need, promised } = this._fresh(() => ({ need: this.comforts.find(c => c.id === 'food')?.need ?? 0, promised: this.flows.out }), [['crews', null]]), food = COMFORTS[0].goods, kinds = this.counted(food);
    // Where every kind counts for itself, each is made until there is enough of it; otherwise any will do.
    const parts = kinds?.length ? kinds.map(g => ({ goods: [g], n: Math.ceil(need / kinds.length) + (promised[g] ?? 0) })) : [{ goods: food, n: need + food.reduce((n, g) => n + (promised[g] ?? 0), 0) }];
    let cold = this.winterHomes.length > 0;
    for (const o of [...offers.filter(o => o.turn === 0), ...offers.filter(o => o.turn === 3)]) {
      const hungry = parts.find(p => p.n > 0 && p.goods.includes(o.good)), feeds = Boolean(hungry), heats = o.good === 'Timber' && cold;
      if (o.turn && (feeds || heats)) o.turn = 2;
      if (feeds) hungry.n -= o.units;
      if (heats) cold = false;
    }
    const crews = new Map(); let hands = Math.max(0, this.population - this.soldiers);
    for (const { f, jobs } of offers.sort((a, b) => a.turn - b.turn)) { const n = Math.min(jobs, hands); crews.set(f, n); hands -= n; }
    return crews;
  }
  /** Asks something as if every job had somebody to do it. */
  asIfStaffed(ask) { return this._fresh(ask, [['crews', null]]); }
  /** How many people work in a figure today. */
  crewOf(f) { const jobs = this.jobsOf(f); return this.hasCrews ? this.crews?.get(f) ?? jobs : Math.round(jobs * this.staffing); }
  /** Share of the jobs in a figure that somebody does, 0..1. */
  filled(f) { const jobs = this.jobsOf(f); return !jobs ? 1 : this.hasCrews ? this.crewOf(f) / jobs : this.staffing; }
  /** Whether nobody works there: it stands still, makes no goods and is of no use to others. */
  deserted(f) { return this.crews?.get(f) === 0; }
  /** People with neither a job nor a uniform. */
  get idle() { return Math.max(0, this.population - this.jobs - this.soldiers); }
  /** Kinds of goods the kingdom makes or buys at the moment. */
  get goods() {
    return this.once('goods', () => {
      const have = new Set(this.bought);
      for (const f of this.figures) { const { good } = TYPES[f.type]; if (good && !have.has(good) && this.makes(f)) have.add(good); }
      return [...GOODS, ...SEA_GOODS].filter(g => have.has(g));
    });
  }

  /** Whether a figure makes its goods now. A farm has truffles only while a pig digs. */
  makes(f) { return this.deserted(f) ? false : f.type === 'Farm' ? this.digs(f).length > 0 : Boolean(TYPES[f.type].good) && this._work(f).money > 0; }
  /** Units of its goods a figure makes a day: one for every level while it works, and one truffle for every pig that digs. money: what it earns, when that is known. */
  unitsOf(f, money) {
    if (this.deserted(f)) return 0;
    const all = f.type === 'Farm' ? this.digs(f).length : TYPES[f.type].good && (money === undefined ? this.makes(f) : money > 0) ? f.level : 0;
    const pace = this.paceOf(f), n = all && (this.crews || pace < 1) ? Math.max(1, Math.round(all * (this.crews ? this.filled(f) : 1) * pace)) : all; // as many as hands can make
    // Bad weather makes less of it, but never the last unit of a small building: the early game is spared.
    const less = n > 1 && !this.sheltered ? this.weatherFactor(f.type, f) : 1;
    return less < 1 ? Math.max(1, Math.round(n * less)) : n;
  }
  /** How well people work in this figure. Those who make food never slow down, or a hungry town could not help itself. */
  paceOf(f) { const t = TYPES[f.type]; return t.jobs && !COMFORTS[0].goods.includes(t.good) ? this.pace : 1; }
  /** Whether goods are kept from the weather, such as during the Great Wedding. */
  get sheltered() { return false; }
  /** What the kingdom makes itself a day: { good: units }. */
  get made() {
    return this.once('made', () => {
      const made = {};
      for (const f of this.figures) { const { good } = TYPES[f.type], n = good ? this.unitsOf(f) : 0; if (n) made[good] = (made[good] ?? 0) + n; }
      return made;
    });
  }
  /**
   * What homes want and have, for each group they know: [{ id, name, need, have, supplied, share, goods: { good: units }, stored?, counts }]. supplied: 0 to 1, of the people who get some, whatever it is.
   * share: how full the bar is, where every good that counts has a part of its own; without bars the same as supplied. counts: how many goods have one. stored: how many units come out of the ice cellar.
   * Deals come first. Then homes take their part of every good that counts, and what is still missing from what there is most of, unit by unit.
   */
  get comforts() { return this.once('comforts', () => this.comfortsFor(this.mouths)); }
  /** The same if this many people wanted them. */
  comfortsFor(mouths) {
    return this.batch(() => {
      const { made, flows, tier } = this;
      return COMFORTS.filter(c => tier >= c.rank).map(({ id, name, goods, each }) => {
        const left = goods.map(g => Math.max(0, (made[g] ?? 0) + (flows.in[g] ?? 0) - (flows.out[g] ?? 0))), need = Math.ceil(mouths / each), used = {}, kinds = this.counted(goods), part = kinds?.length ? Math.ceil(need / kinds.length) : 0;
        let have = 0, fair = 0;
        for (const good of kinds ?? []) {
          const i = goods.indexOf(good), n = Math.min(part, Math.floor(left[i]), need - have);
          fair = Math.min(need, fair + Math.min(part, Math.floor(left[i])));
          if (n > 0) { left[i] -= n; used[good] = n; have += n; }
        }
        for (; have < need; have++) {
          const i = left.indexOf(Math.max(...left));
          if (left[i] < 1) break;
          left[i]--; used[goods[i]] = (used[goods[i]] ?? 0) + 1;
        }
        const stored = id === 'food' ? Math.min(need - have, this.larder) : 0; have += stored;
        const shareOf = n => need ? Math.min(1, n * each / mouths) : 1, supplied = shareOf(have);
        return { id, name, need, have, supplied, share: !kinds ? supplied : kinds.length ? shareOf(fair + stored) : 1, counts: kinds?.length ?? 0, goods: used, ...(stored && { stored }) };
      });
    });
  }
  /** Units a day of everything: [{ good, made, got, promised, used, building, spare }]. building: what sites take, of what homes leave. Only what a kingdom makes itself can be spare: nothing is sold on. */
  get stock() {
    return this.once('stock', () => this.batch(() => {
      const { made: own, flows, comforts, sites } = this;
      return [...ALL_GOODS, ...SEA_GOODS.filter(good => own[good])].map(good => {
        const made = own[good] ?? 0, got = flows.in[good] ?? 0, promised = flows.out[good] ?? 0, used = comforts.reduce((n, c) => n + (c.goods[good] ?? 0), 0), building = sites.reduce((n, s) => s.works ? n + (s.goods[good] ?? 0) : n, 0);
        return { good, made, got, promised, used, building, spare: Math.max(0, Math.min(made - promised, made + got - promised - used - building)) };
      });
    }));
  }

  capacity(f) { return roomIn(f); }
  maxLife(f) { return TYPES[f.type].maxLife?.(f) ?? 0; }
}
