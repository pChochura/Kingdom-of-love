// A part of the player's kingdom, see game.js: what goes wrong, the signs over the town, and what tonight will bring.
import { tr, tx } from '../../language/lang.js';
import { Chores } from './chores.js';
import { helpOf, lower, some, soon, upper } from './shared.js';
import { TYPES, countOf, labelOf, landAt, near } from '../kingdom.js';

const WORRIES = ['love', 'dying', 'raid', 'money', 'wish', 'goal', 'hunger', 'workers', 'cold', 'dry', 'worn', 'idle', 'visitor', 'ship'];

export class Worries extends Chores {
  // ---- what goes wrong
  /** How every plant comes through the coming night, chores and all: Map of plant -> { left: its life then, loss, by, healed }, see age(). */
  #morning() {
    return this.once('morning', () => {
      const plants = this.figures.filter(f => TYPES[f.type].maxLife), was = plants.map(f => [f.level, f.life]), help = helpOf(this.plannedChores()), told = new Map();
      this.day++;
      try { this.age(help, told); return new Map(plants.map(f => [f, { loss: 0, by: [], ...told.get(f), left: f.life }])); }
      finally { this.day--; plants.forEach((f, i) => { [f.level, f.life] = was[i]; }); }
    });
  }
  /** What mills and sawmills take from a plant, water or not: null, or { loss: lives a night, days: nights until it withers, by: who takes it, healed }. */
  wearOf(f) {
    if (!TYPES[f.type].maxLife) return null;
    const { left, loss, by, healed } = this.#morning().get(f);
    return by.length && loss > 0.01 ? { loss, days: left <= 0 ? 1 : Math.ceil(f.life / loss - 1e-6), by, healed } : null;
  }
  /** What saves a plant from those who wear it down: { help, chosen: the player chose that they go on for good }. */
  #rescue(f, { by, healed }) {
    const wheat = f.type === 'Wheat', young = by.filter(o => o.level < 4), one = young.find(o => near(o, f)) ?? young[0], name = wheat ? 'mill' : 'sawmill', way = wheat ? 'sowers' : 'careful foresters';
    if (!one) return { chosen: true, help: `${tr(by.some(o => near(o, f)) ? wheat ? 'The heavy millstones beside it never stop.' : 'The big saws beside it never stop.' : wheat ? 'The heavy millstones further away never stop.' : 'The big saws further away never stop.')} ${healed || by.length > 1 ? tr(wheat ? 'Move the wheat out of reach.' : 'Move the tree out of reach.') : tr(wheat ? 'A level 4 well makes up for it, or move the wheat.' : 'A level 4 well makes up for it, or move the tree.')}` };
    if (near(one, f)) return { help: this.choosing ? tx`Raise the ${name} beside it to level 4 and choose ${way}.` : tx`Raise the ${name} beside it to level 4.` };
    return { help: this.choosing ? tx`Raise the ${name} further away to level 4 and choose ${way}.` : tx`Raise the ${name} further away to level 4.` };
  }
  /** Whether gardeners can pay tonight for everything that withers, so that it stands there again in the morning. */
  get #gardenersPay() {
    return this.replant && this.once('gardeners pay', () => {
      const night = this.#morning(), cost = this.figures.reduce((n, f) => n + (!f.grown && night.get(f)?.left <= 0 ? this.price(f.type, f.x, f.y) : 0), 0);
      return cost <= this.money - (this.wedding?.today ? this.wedding.price : 0) + Math.min(0, this.moneyProduction);
    });
  }
  /** What is wrong with a figure: null or { kind: 'dying' | 'dry' | 'worn' | 'idle' | 'workers', text, short, urgent, help, also, calm, passing }. passing: it still earns something, or will again by itself. calm: gardeners see to it, so it is no reason to call the player. dying: gone tomorrow; worn: harvested faster than it grows. help: what to do about it; also: who wears it down from further away. */
  troubleOf(f) {
    return this.batch(() => {
      const t = TYPES[f.type], say = (kind, short, text, urgent = false) => ({ kind, text, short, urgent });
      if (t.maxLife) {
        // What came by itself comes again. So does what gardeners plant: a small plant and wheat, which grows by itself, lose nothing. A raised tree starts small again.
        const calm = this.#gardenersPay;
        if (f.grown || calm && (f.level === 1 || t.selfGrows)) return null;
        const { left, loss } = this.#morning().get(f), wear = this.wearOf(f), days = Math.ceil(f.life / loss - 1e-6);
        const { help, chosen = false } = wear ? this.#rescue(f, wear) : { help: 'Bring water: a well, a sprinkler, or people without a job.' };
        const also = wear?.by.filter(o => !near(o, f)), told = (...list) => ({ ...say(...list), help, also, calm });
        // Who chose big saws knows that they cut: that is no alarm.
        if (left <= 0) return told(chosen ? 'worn' : 'dying', 'Withers tonight', tx`It withers tonight. ${help}`, !chosen && !calm);
        if (loss <= 0 || days > 4) return null;
        return told(wear ? 'worn' : 'dry', wear ? 'Worn down' : 'Dry', tx`${wear ? tx`The ${f.type === 'Wheat' ? 'mill' : 'sawmill'} wears it down` : 'It is dry'}: it withers in ${days} days. ${help}`);
      }
      if (this.slowed(f)) { const n = this.jobsOf(f) - this.crewOf(f); return say('workers', tx`Needs ${n === 1 ? '1 person' : tx`${n} people`}`, this.deserted(f) ? 'Nobody works here, so it makes nothing. Build or raise houses, or let it have workers first.' : tx`Workers here: ${this.crewOf(f)} of ${this.jobsOf(f)}. It makes that much less. Build or raise houses, or let it have workers first.`); }
      const idle = (short, text) => say('idle', short, tx`It earns nothing. ${text}`), beside = test => this.around(f, t.reach(f)).some(test);
      if (f.type === 'Mill' && !this.waterAt(f)) return idle('No water', 'Bring water with a well, a pond, a canal or a sprinkler.');
      if (t.harvests && !this.production(f).money) return f.type === 'Mill' ? idle('No wheat', 'Sow wheat beside it.') : idle('No trees', 'Plant trees or a nursery beside it.');
      if (f.type === 'Apiary' && !beside(p => TYPES[p.type].maxLife && p.life > 0)) return idle('No plants', 'Plant something beside it.');
      if (f.type === 'Apiary' && !this.production(f).money) return { ...idle('Nothing blooms', 'The flowers rest and come back by themselves. Plant something that blooms at another time of the year.'), passing: true };
      if ((f.type === 'Weaver' || f.type === 'ShepherdHut') && !this.production(f).money) return idle('No sheep', 'Build a farm near it, or lead a paved road to one.');
      if (f.type === 'Carpenter') {
        const { mills } = this.workshop(f);
        if (!mills.length) return this.uses(f).some(o => o.type === 'Sawmill') ? idle('No wood', 'The sawmills near it need trees.') : idle('No sawmill nearby', 'Build a sawmill near it, or lead a paved road to one.');
        if (!this.nearMarket(f)) return { ...say('idle', 'No market', 'It sells furniture at the door, for half the price. Lead a road from it to a market.'), passing: true };
      }
      if (f.type === 'Glassworks' && !this.kilnWood(f)) return idle('No timber', this.uses(f).some(o => o.type === 'Sawmill') ? 'The sawmills near it need trees.' : 'Build a sawmill near it, or lead a paved road to one.');
      if (f.type === 'Bathhouse' && !this.production(f).love) return say('idle', 'No homes nearby', 'Nobody comes to bathe. Build homes up to 2 tiles away.');
      if (f.type === 'InstrumentMaker' && !this.production(f).money) return idle('No ancient tree nearby', 'It has to stand up to 2 tiles away from one.');
      if (f.type === 'Museum' && !this.finds.length) return say('idle', 'Nothing to show', 'There is nothing to show yet. A dig site finds old things.');
      if (f.type === 'Sprinkler' && !this.sprays(f)) return say('idle', 'No water', 'No water reaches it. Bring some closer: a well, a pond, a canal or another sprinkler, up to 5 tiles away.');
      if (f.type === 'Stable' && this.area(f).tiles.length < 2) return say('idle', 'No good road', 'Its horses have nowhere to go. Build a paved road or a cart road beside it.');
      if (f.type === 'Market' && !this.production(f).money) return idle('No customers', 'Bring goods to the kingdom, or lead a road to houses.');
      if (f.type === 'Granary' && !this.production(f).love) return say('idle', 'Not connected', 'It does nothing yet. Lead a road from it to a mill or a farm, or sow wheat beside it.');
      return null;
    });
  }
  /** The same trouble close together is one trouble. */
  #herds(figures) {
    const left = new Set(figures), herds = [];
    for (const f of left) {
      left.delete(f);
      const herd = [f], land = landAt(f.x, f.y);
      for (const a of herd) for (const b of left) if (Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) <= 3 && landAt(b.x, b.y) === land) { left.delete(b); herd.push(b); }
      herds.push(herd);
    }
    return herds;
  }
  get #wishWaits() { return this.wish && this.wishProgress() < this.wish.target; }
  get #wishText() { const w = this.wish; return w.kind === 'build' ? tx`for ${countOf(Array(w.count).fill(w))}` : w.kind === 'grow' ? tx`for ${w.target} people` : tx`for ${w.target}% love`; }
  /**
   * What hangs over buildings and plants, the most urgent first: [{ kind, short, text, urgent, keep, figures }]. Neighbours with the same trouble share a sign.
   * keep: too important to come and go: it withers tonight, nobody works there, or it does nothing at all.
   */
  get signs() {
    if (this.over || this.finished) return [];
    return this.batch(() => {
      const out = [], byKind = new Map();
      for (const f of this.figures) {
        const t = this.troubleOf(f);
        if (!t || t.calm) continue;
        const keep = t.urgent || (t.kind === 'workers' ? this.deserted(f) : t.kind === 'idle' && !t.passing), key = `${t.kind} ${keep} ${t.kind === 'workers' ? '' : t.short}`;
        (byKind.get(key) ?? byKind.set(key, new Map()).get(key)).set(f, { ...t, keep });
      }
      for (const left of byKind.values()) for (const [f, t] of left) {
        const figures = [...left.keys()].filter(o => near(o, f)), missing = figures.reduce((n, o) => n + this.jobsOf(o) - this.crewOf(o), 0);
        for (const o of figures) left.delete(o);
        out.push({ kind: t.kind, short: t.kind === 'workers' ? tx`Needs ${some(missing, 'person', 'people')}` : t.short, urgent: t.urgent, keep: t.keep, figures });
      }
      return out.sort((a, b) => b.urgent - a.urgent || b.keep - a.keep || WORRIES.indexOf(a.kind) - WORRIES.indexOf(b.kind));
    });
  }
  /**
   * What the player should look at, the most urgent first: [{ id, kind, text, urgent, figure or figures, also, land, open }]. also: others to show with them. kind: see WORRIES.
   * open: where to see to it when it is not about a figure: 'visitor' | 'wish' | 'army' | 'sea' | 'people'.
   */
  get troubles() {
    if (this.over) return [];
    return this.batch(() => {
      const out = [], byKind = new Map(), add = (kind, id, text, urgent, more) => out.push({ id: id ? `${kind}-${id}` : kind, kind, text, urgent, ...more });
      for (const f of this.figures) {
        const t = this.troubleOf(f);
        if (t && !t.calm && t.kind !== 'workers') { const key = t.kind + t.short + (t.help ?? ''); (byKind.get(key) ?? byKind.set(key, []).get(key)).push([f, t]); }
      }
      for (const list of byKind.values()) {
        const of = new Map(list);
        for (const herd of this.#herds(of.keys())) {
          const [f] = herd, { kind, short, text, urgent } = of.get(f), more = { land: landAt(f.x, f.y).name, ...(herd.length > 1 ? { figures: herd } : { figure: f }), also: [...new Set(herd.flatMap(o => of.get(o).also ?? []))] };
          add(kind, `${f.x},${f.y}`, herd.length > 1 ? `${upper(tr(countOf(herd)))}: ${lower(tr(short))}. ${tr(text.slice(text.indexOf('. ') + 2))}` : `${tr(labelOf(f.type))}: ${lower(tr(text))}`, urgent, more);
        }
      }
      if (this.staffing < 0.95) add('workers', '', tx`Too few people for the work. Empty jobs: ${this.jobs + this.soldiers - this.population}. Build or raise houses.`, false, { open: 'people' });
      const fade = -this.loveDrift, days = Math.ceil(this.love / fade);
      if (fade > 0 && days <= 10) add('love', '', tx`Love runs out in ${some(days, 'day')}. Plant trees, or hold off on houses.`, days <= 3, { open: 'people' });
      const food = this.bars.find(b => b.id === 'food' && b.state === 'on' && b.share < 1);
      if (food) add('hunger', '', tx`Hungry people work slower, and love stops at ${Math.floor(this.ceiling)}%. Missing: ${food.parts.filter(p => p.state === 'on' && p.have < p.need).map(p => p.good.toLowerCase()).join(', ')}.`, food.share < 0.5, { open: 'goods' });
      if (this.soldiers && this.money + this.moneyProduction < Math.min(0, this.money)) add('money', '', 'There is no money to pay your soldiers tonight. Some will go home.', true, { open: 'army' });
      if (this.season.id === 'winter' && !this.goods.includes('Timber') && this.population && this.warmth < 1) add('cold', '', 'There is no timber for the stoves, so people cost more love. Build a sawmill beside trees, or buy some.', false, { open: 'people' });
      const [icy] = this.season.id === 'winter' ? [] : this.coldHomes; // where winter never ends
      if (icy) add('cold', '', tx`The homes on ${landAt(icy.x, icy.y).name} are cold. Timber keeps them warm: from any sawmill of yours, or bought.`, false, { open: 'people' });
      const wait = this.#wishWaits && this.wish.until - this.day;
      if (wait && wait <= 2) add('wish', '', tx`The wish ${this.#wishText} ends ${soon(wait)}.`, wait <= 1, { open: 'wish' });
      const { guest } = this, stay = guest && guest.until - this.day;
      if (guest && stay <= 2) add('visitor', '', tx`${this.visitor.name} is waiting for an answer, until ${stay <= 1 ? 'tonight' : 'tomorrow night'}.`, false, { open: 'visitor' });
      for (const a of this.rivals.threats) {
        const left = a.until - this.day, who = this.rivals.get(a.rival).info.name;
        add('raid', `${a.rival}-${a.land}-${a.until}`, tx`${who} ${a.kind === 'raid' ? 'raids' : 'invades'} ${a.land} ${soon(left)}: ${Math.round(a.odds * 100)}% chance that they win.`, a.odds >= 0.3, { open: 'army', land: a.land });
      }
      const queen = this.storm?.threat;
      if (queen) add('raid', 'stormwatch', tx`The Storm Queen comes to Stormwatch ${soon(queen.until - this.day)}: ${Math.round(queen.odds * 100)}% chance that she wins.`, queen.odds >= 0.3, { open: 'storm', land: 'Stormwatch' });
      const { saving } = this;
      if (saving?.ready) add('goal', '', tx`You have saved enough: ${saving.text}.`, false, { open: 'goal' });
      if (this.freeShips > 0 && !this.voyageOffer('trade').reason) add('ship', '', this.freeShips === 1 ? 'A ship lies idle. Send it trading.' : tx`${this.freeShips} ships lie idle. Send them trading.`, false, { open: 'sea' });
      return out.sort((a, b) => b.urgent - a.urgent || WORRIES.indexOf(a.kind) - WORRIES.indexOf(b.kind) || (b.figures?.length ?? 1) - (a.figures?.length ?? 1));
    });
  }
  /** What is lost when the day ends now: [{ text, figure or figures, open }], most days nothing. */
  get tonight() {
    if (this.over) return [];
    return this.batch(() => {
      const out = [], dying = this.figures.filter(f => { const t = this.troubleOf(f); return t?.kind === 'dying' && !t.calm; }), tomorrow = this.day + 1;
      if (dying.length) out.push({ text: tx`${upper(countOf(dying).replace('buildings', 'plants'))} will wither.`, ...(dying.length > 1 ? { figures: dying } : { figure: dying[0] }) });
      const love = this.love + this.loveTonight;
      if (love <= 0) out.push({ text: 'Love runs out, and the game is over.', open: 'people' });
      if (this.#wishWaits && this.wish.until <= tomorrow && !(this.wish.kind === 'love' && Math.floor(love) >= this.wish.target)) out.push({ text: tx`The wish ${this.#wishText} will be forgotten.`, open: 'wish' });
      if (this.guest?.until <= tomorrow) out.push({ text: tx`${this.visitor.name} will leave without an answer.`, open: 'visitor' });
      for (const a of this.rivals.threats) if (a.until <= tomorrow && a.odds >= 0.3) out.push({ text: tx`${this.rivals.get(a.rival).info.name} attacks ${a.land}: ${Math.round(a.odds * 100)}% chance that they win.`, open: 'army' });
      const queen = this.storm?.threat;
      if (queen?.until <= tomorrow && queen.odds >= 0.3) out.push({ text: tx`The Storm Queen comes to Stormwatch: ${Math.round(queen.odds * 100)}% chance that she wins.`, open: 'storm' });
      if (this.soldiers && this.money + this.moneyProduction < Math.min(0, this.money)) out.push({ text: 'There is no money to pay your soldiers.', open: 'army' });
      return out;
    });
  }
  /** Every figure in a row: [{ figure, land, money, love, trouble, upgrade: null | { cost, reason, money, love, payback } }]. money, love: a day; for an upgrade what the whole kingdom gains. */
  ledger() { return this.batch(() => super.ledger().map(row => ({ ...row, trouble: this.troubleOf(row.figure) }))); }
}
