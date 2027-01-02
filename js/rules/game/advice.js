// A part of the player's kingdom, see game.js: the seven wonders, saving up for something, and ideas for what to do next.
import { tr, tx } from '../../language/lang.js';
import { cash, some } from './shared.js';
import { Worries } from './worries.js';
import { LANDS, RANKS, TYPES, WORTH, glance, labelOf, landAt } from '../kingdom.js';
import { HELPS, WEATHER } from '../weather.js';
import { titleOf, wondersOf } from '../wonders.js';

// Everything that can go wrong, the worst first. See troubleOf and troubles.
const CLOSER = 12; // how many promising ideas are looked at tile by tile, see glance()
const AT_ONCE = 5; // places tried in one step of the search: in a large town short of hands each takes about a millisecond

export class Advice extends Worries {
  // ---- the goal after the last crown, see wonders.js
  /** The name of the rank, or a greater one once all wonders stand. */
  get title() { return titleOf(this, RANKS[this.rank].name); }
  get wonders() { return this.batch(() => wondersOf(this)); }
  /** The board tells about this wonder from now on, or with null about none. */
  followWonder(type) { this.wonder = type ?? undefined; }

  // ---- saving up for something, and ideas for what to do next
  /** Saves up for the next level of a figure, for something of a type (land: the name of an island of the open sea, where it has a price of its own), or with null for nothing any more. */
  saveFor(what) {
    const f = what?.figure, type = f?.type ?? what?.type;
    this.goal = f ? { kind: 'upgrade', type, x: f.x, y: f.y, level: f.level } : type ? { kind: 'build', type, owned: this.count(type), ...(what.land && { land: what.land }) } : null;
  }
  /** A goal ends when it is reached, or when there is nothing left to save for. */
  _checkGoal() {
    const { goal } = this;
    if (!goal) return;
    if (goal.land && !this.lands.includes(goal.land)) return this.goal = null;
    const f = goal.kind === 'upgrade' && this.figureAt(goal.x, goal.y), n = this.count(goal.type);
    if (goal.kind === 'upgrade' ? f?.type !== goal.type || f.level !== goal.level : n > goal.owned) this.goal = null;
    else if (goal.kind === 'build' && n < goal.owned) this.goal = { ...goal, owned: n };
  }
  /** How the saving goes: null or { text, type, figure?, cost, have, days, ready, reason }. days: at the income of today, or null. */
  get saving() {
    const { goal } = this;
    if (!goal) return null;
    const figure = goal.kind === 'upgrade' ? this.figureAt(goal.x, goal.y) : undefined, info = figure && this.upgradeInfo(figure), name = labelOf(goal.type);
    const cost = figure ? info.cost : goal.land ? this.priceOn(goal.type, LANDS.find(l => l.name === goal.land)) : this.price(goal.type), left = cost - this.money, reason = info && !info.poor ? info.reason : '';
    return {
      text: figure ? tx`${name} to level ${goal.level + 1}` : goal.land ? `${tr(name)}, ${tr(goal.land)}` : name, type: goal.type, figure, cost, have: Math.max(0, Math.min(cost, Math.floor(this.money))),
      days: left <= 0 ? 0 : this.comingIn > 0 ? Math.ceil(left / this.comingIn) : null, ready: left <= 0 && !reason, reason,
    };
  }
  /**
   * The best things to do next, at most three: [{ kind: 'upgrade' | 'build' | 'choose', type, figure? or x, y, cost, short, reason }].
   * short: money still missing. Only what a few days of income can pay is worth telling.
   */
  get advice() {
    const search = this.#ideas();
    return this.over ? [] : this.batch(() => { for (;;) { const step = search.next(); if (step.done) return step.value; } });
  }
  /** The same as a search in steps, see inSteps(): in a large kingdom it takes a while. */
  adviceInSteps() { return this.inSteps(this.#ideas()); }
  /** What spots() tells about these places, a few in each step. */
  *#tried(type, places) {
    const all = [];
    for (let i = 0; i < places.length; i += AT_ONCE) { all.push(...this.spots(type, places.slice(i, i + AT_ONCE))); yield; }
    return all;
  }
  *#ideas() {
    if (this.over) return [];
    const income = Math.max(10, this.moneyProduction), budget = this.money + 5 * income, tonight = this.loveDrift, falling = tonight < 0 && this.love / -tonight < 25;
    const perLove = falling ? WORTH.love : this.love < Math.min(75, this.ceiling - 1) && this.day > 10 ? WORTH.love / 2 : WORTH.love / 8; // love is worth most while it is short
    const people = (type, level) => (TYPES[type].cap?.[level - 1] ?? 0) - (TYPES[type].cap?.[level - 2] ?? 0);
    // What the weather to come asks for is worth a little more: a well before a dry spell, a wall before a storm.
    const coming = new Map(); for (const d of this.outlook(this.lookahead)) for (const type of HELPS[d.id] ?? []) if (!coming.has(type) && d.id !== 'rain' && d.id !== 'wind') coming.set(type, d.id);
    // What the bars lack: the first unit of a good that is missing altogether counts twice. Truffles come from pigs and trees, not from one more farm; but wool and milk need one.
    const lacks = new Map();
    for (const b of this.bars) if (b.state !== 'soon') for (const p of b.parts) if (p.have < p.need && p.good !== 'Truffles') {
      lacks.set(p.maker, { good: p.good, worth: (b.id === 'food' ? 0.1 * income + 40 : 0.04 * income + 20) / (p.need * b.parts.length) * (p.have ? 1 : 2) });
      if ((p.good === 'Cheese' || p.good === 'Cloth') && !this.count('Farm')) lacks.set('Farm', lacks.get(p.maker));
    }
    const tried = (type, places) => this.#tried(type, places), ideas = [], add = (idea, cost, money, love, guests, saves = 0) => {
      const lack = lacks.get(idea.type), worth = (money + love * perLove + guests * WORTH.person + saves * 8 + (lack?.worth ?? 0)) * (coming.has(idea.type) ? 1.3 : 1), days = cost / worth;
      if (cost > budget || !(days > 0 && days < 60)) return;
      const back = money > 0 ? Math.round(cost / money) : 0, words = [];
      if (lack) words.push(tx`Your people lack ${lack.good.toLowerCase()}.`);
      if (saves) words.push(tx`Saves ${saves === 1 ? 'a plant' : tx`${saves} plants`} from drying out.`);
      if (coming.has(idea.type)) words.push(tx`${WEATHER[coming.get(idea.type)].name} is coming: this helps.`);
      if (money >= 1) words.push(tx`Brings ${cash(money)} a day${back > 0 && back < 100 ? tx` and pays for itself in ${some(Math.max(1, back), 'day')}` : ''}.`);
      if (love >= 0.1) words.push(tx`${falling ? 'Love is falling: this gives' : 'Gives'} ${Math.round(love * 10) / 10}% love a day.`);
      if (guests > 0) words.push(tx`Room for ${guests === 1 ? 'one more person' : tx`${guests} more people`}.`);
      if (words.length) ideas.push({ ...idea, cost, short: Math.max(0, Math.ceil(cost - this.money)), reason: words.join(' '), rank: days * (1 + 0.04 * income / worth) }); // small change is not worth a rich kingdom's time
    };
    for (const { figure, upgrade: u } of this._rows()) {
      if (u && (!u.reason || u.poor)) add({ kind: 'upgrade', type: figure.type, figure }, u.cost, u.money, u.love, people(figure.type, figure.level + 1));
      yield;
    }
    const dry = this.figures.filter(f => ['dry', 'dying'].includes(this.troubleOf(f)?.kind) && !this.watered(f));
    for (const type of this.buildable) {
      const t = TYPES[type], prices = this.prices(type), cost = Math.min(...prices.map(p => p.price));
      if (t.military || t.size || t.via && t.noLevels || !this.unlocked(type) || cost > budget || t.love < 0 && this.love + t.love < 25) continue;
      const wide = type === 'Well' || type === 'Sprinkler' ? t.reach({ level: 1 }) : -1, saved = s => dry.filter(p => Math.max(Math.abs(p.x - s.x), Math.abs(p.y - s.y)) <= wide).length;
      const look = spots => { const best = new Map(); for (const s of spots) { const n = saved(s), v = s.money + s.love * perLove + n * 8, l = landAt(s.x, s.y), land = l.shape ? l : null; if (v > (best.get(land)?.v ?? -Infinity)) best.set(land, { ...s, saves: n, v }); } return best; }; // the best place for each price
      const offer = (best, closer) => { for (const [land, s] of best) add({ kind: 'build', type, x: s.x, y: s.y, ...(closer && { closer }) }, this.priceOn(type, land), s.money, s.love, people(type, 1), s.saves); };
      const places = this.places(type), some = glance(places);
      offer(look(yield* tried(type, some)), some !== places && function* (at) { const here = landAt(at.x, at.y); offer(look(yield* tried(type, places.filter(([x, y]) => landAt(x, y) === here)))); });
    }
    // Where there was only a glance, the promising lands are searched tile by tile.
    for (const i of ideas.sort((a, b) => a.rank - b.rank).filter(i => i.closer).slice(0, CLOSER)) { ideas.splice(ideas.indexOf(i), 1); yield* i.closer(i); }
    ideas.sort((a, b) => a.rank - b.rank);
    // Three different things, and not only upgrades or only new buildings.
    const sort = i => TYPES[i.type].category === 'Plant' ? 'plant' : i.type; // one plant is enough
    const out = [], undecided = this.choosing && this.figures.find(f => f.level > 3 && !f.path && TYPES[f.type].paths), room = undecided ? 2 : 3;
    for (const i of ideas) if (out.length < room && !out.some(o => sort(o) === sort(i)) && (out.length < room - 1 || out.some(o => o.kind !== i.kind) || !ideas.some(o => o.kind !== i.kind))) out.push(i);
    if (undecided) out.push({ kind: 'choose', type: undecided.type, figure: undecided, cost: 0, short: 0, reason: 'It can become one of two things. You decide.' });
    return out;
  }
}
