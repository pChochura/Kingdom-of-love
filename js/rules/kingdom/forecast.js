// A part of every kingdom, see kingdom.js: what something would bring if it were built or raised, for a whole map or a whole list.
import { WORTH } from './balance.js';
import { Building } from './building.js';
import { ALONG_ROADS, FOR_PEOPLE, NEAR, STIRS, TRADED, USERS, USES, WATER, glance, laid, soilAt } from './kinds.js';
import { paidBack } from './numbers.js';
import { TYPES, canTurn, edgeOf, inBloom, isBuilding, isPlant, isTree, middleOf, spanOf, tileKey, tilesOf, within } from './types.js';
import { FINDS } from '../land/finds.js';
import { LANDS, TILES, landAt } from '../land/lands.js';
import { GREENERY, strengthOf } from '../mega.js';

export class Forecast extends Building {
  // ---- "what if" for a whole map or a whole list: works out only what one figure can have an effect on
  /** What one figure adds to the sums: money made without hands, money that waits for hands, love, units of its goods. */
  #part(f) {
    const { money, love } = this._work(f), m = money && money * this._busy(f, 1), units = this.unitsOf(f, money);
    return TYPES[f.type].jobs ? { free: 0, hands: m, love, units } : { free: m, hands: 0, love, units };
  }
  /** How things stand, to compare with in #shift. */
  #standing() {
    const sum = this.hasCrews ? this._fresh(() => this._sum()) : null; // only asked for when hands are short, see #shift
    return { ...this.#parts(), sum };
  }
  #parts() {
    return this._fresh(() => {
      const parts = new Map(this.payers().map(f => [f, this.#part(f)])), kinds = new Map(), sum = { free: 0, hands: 0, love: 0 };
      for (const p of parts.values()) { sum.free += p.free; sum.hands += p.hands; sum.love += p.love; }
      for (const f of this.figures) kinds.get(f.type)?.push(f) ?? kinds.set(f.type, [f]);
      const { goods, made, burden, relief, staffing, crews, upkeep, incomeFactor, population, jobs } = this, hauls = this._hauls();
      const networks = new Map(this.figures.map(f => [f, this.connected(f)]));
      return { parts, kinds, ...sum, hauls, networks, goods: goods.length, made, burden, relief, staffing, crews, upkeep, incomeFactor, population, jobs, cold: this.coldHomes, snug: this.winterHomes.filter(f => this.ownSeason(soilAt(f.x, f.y))), known: this._memo };
    });
  }
  /** The road network of a figure that was just built, put together from the ones it touches, instead of walking over all roads again. */
  #joined(nets, f) {
    const all = new Set([f]), map = this._tiles();
    for (const [dx, dy] of edgeOf(f)) {
      const b = map.get(tileKey(f.x + dx, f.y + dy));
      if (b && !all.has(b) && TYPES[b.type].road && (f.type === 'Road' || b.type === 'Road')) for (const o of nets.get(b)) all.add(o);
    }
    return all;
  }
  /**
   * The deliveries after f was built (over `gone`) or raised, from those before: every building with a good road looks around again, as what changed may join a forest or break it.
   * Returns those that did. The roads and stables are the same as before.
   */
  #haulAgain(base, f) {
    const all = new Map(base.hauls), again = new Set();
    this._memo.set('hauls', all);
    for (const type of USERS) for (const u of type === f.type ? [...base.kinds.get(type) ?? [], f] : base.kinds.get(type) ?? []) if (this._ways(u).most) { again.add(u); all.set(u, this._fetch(u)); }
    return again;
  }
  /** How much more { money, love } a day brings than in `base`, now that f was built (over the plants or the road in `gone`) or raised. more(): asked in the same breath. */
  #shift(base, f, built, gone, more) {
    const { type } = f, t = TYPES[type], plant = isPlant(f), wet = WATER.includes(type), known = new Map(base.known), land = landAt(f.x, f.y), room = this.capacity(f);
    // over: a better road on an old one, which connects nothing new. carts: roads or horses are new. moves: carts may go another way.
    const over = gone[0]?.type === 'Road', carts = type === 'Road' && f.level > 1 || type === 'Stable', traded = TRADED.has(type) || gone.some(o => TRADED.has(o.type)), moves = carts || traded && known.get('good roads').size > 0;
    const roads = built && t.road && !over, stirred = new Set([...STIRS[type] ?? [], ...!roads && t.cap ? FOR_PEOPLE : [], ...GREENERY.includes(type) || gone.length ? ['BotanicalGarden'] : []]);
    for (const k of [type, 'staffing', 'comforts', 'winter homes', 'cold', 'Bathhouse shares', 'InstrumentMaker shares']) known.delete(k);
    if (!built || type === 'Guildhall') { known.delete('population'); known.delete('jobs'); }
    else { known.set('population', base.population + room); known.set('jobs', base.jobs + this.jobsOf(f)); }
    if (built) { const there = base.known.get(land); if (there) known.set(land, [...gone.length ? there.filter(o => !gone.includes(o)) : there, f]); }
    if (plant || wet || t.good || gone.length || traded || moves) known.delete('goods');
    if (traded || moves) for (const k of ['woods', 'flocks', 'digs', 'Carpenter shares', 'Weaver shares', 'ShepherdHut shares', 'Glassworks shares']) known.delete(k);
    if (moves) { known.delete('sources'); for (const t of USERS) known.delete(t + ' near'); }
    if (carts) for (const k of ['good roads', 'ways', 'hauls', 'Sawmill shares', 'Mill shares']) known.delete(k);
    known.delete('crews');
    if (type === 'Sawmill' || type === 'Nursery' || isTree(f)) known.delete('Sawmill shares');
    if (type === 'Nursery' || isTree(f)) known.delete('Nursery shares');
    if (type === 'Mill' || type === 'Wheat') known.delete('Mill shares');
    const net = roads && this.#joined(base.networks, f);
    if (net) known.set('networks', { net, list: [...net], rest: base.networks });
    if (type === 'Market' || net && base.kinds.get('Market')?.some(m => net.has(m))) known.delete('Market shares');
    if (wet) known.delete('waters');
    if (type === 'Lighthouse') known.delete('lights');
    if (type === 'Church') known.delete('bells');
    if (t.sows) known.delete('growers');
    // Too few people, before or after: one more job or bed can send others to work elsewhere, so all of it is added up again.
    if (base.crews || this._fresh(() => this._shortOfHands, known)) {
      for (const k of ['made', 'goods', 'stock', 'standing']) known.delete(k);
      if (moves) for (const k of [...known.keys()]) if (k === 'hauls' || String(k).endsWith(' shares')) known.delete(k);
      return this._fresh(() => { const { money, love } = this._sum(); return { money: money - base.sum.money, love: love - base.sum.love, more: more?.() ?? 0 }; }, known);
    }
    return this._fresh(() => {
      let free = 0, hands = 0, love = 0;
      const units = {}; // how many units more are made of each kind
      const count = (p, sign, o) => {
        if (!p) return;
        free += sign * p.free; hands += sign * p.hands; love += sign * p.love;
        if (p.units) { const { good } = TYPES[o.type]; units[good] = (units[good] ?? 0) + sign * p.units; }
      };
      const look = new Set(this.around(f, NEAR)).add(f);
      if (moves) for (const o of carts ? this._hauls().keys() : this.#haulAgain(base, f)) {
        const was = base.hauls.get(o) ?? [], list = this._hauls().get(o) ?? [];
        if (list.length !== was.length || list.some((d, i) => d.figure !== was[i].figure)) { look.add(o); if (USES[o.type].shared) { stirred.add(o.type); this._memo.delete(o.type + ' shares'); } }
        else if (list.some(d => d.figure === f)) look.add(o);
      }
      if (this.goods.length !== base.goods) stirred.add('Market');
      if (base.snug.length) { const cold = this.coldHomes; for (const o of base.snug) if (cold.has(o) !== base.cold.has(o)) look.add(o); } // stoves went on or out where winter never ends
      for (const kind of stirred) for (const o of base.kinds.get(kind) ?? []) if (!gone.includes(o)) look.add(o);
      if (roads) for (const kind of ALONG_ROADS) for (const o of base.kinds.get(kind) ?? []) if (kind === 'Church' ? isBuilding(f) && landAt(o.x, o.y) === land : kind === 'Library' || kind === 'SledgeRun' ? room : net.has(o)) look.add(o);
      // A sawmill with other wood is something else to a carpenter, and a farm with another flock to weavers and shepherds.
      if (traded || moves) for (const [kind, source] of [['Carpenter', 'Sawmill'], ['Weaver', 'Farm'], ['ShepherdHut', 'Farm']])
        for (const o of base.kinds.get(kind) ?? []) if (!look.has(o) && this.uses(o).some(s => s.type === source && look.has(s))) look.add(o);
      for (const o of look) if (o.type !== 'Road') { count(base.parts.get(o), -1, o); count(this.#part(o), 1, o); }
      if (roads) { // networks may have grown together, and each pays once
        let road = null;
        for (const o of net) if (o.type === 'Road') { road = o; count(base.parts.get(o), -1); }
        if (road) count(this.#part(road), 1);
      }
      if (!over) for (const o of gone) count(base.parts.get(o), -1, o);
      const changed = Object.keys(units).filter(g => units[g]);
      if (changed.length) { const made = { ...base.made }; for (const g of changed) made[g] = (made[g] ?? 0) + units[g]; this._memo.set('made', made); }
      const burden = room || this.season.id === 'winter' || base.snug.length || type === 'GreatTreehouse' ? this.burden : base.burden, relief = room || changed.length ? this.relief : base.relief;
      return {
        money: (free + (base.hands + hands) * this.staffing - base.hands * base.staffing) * base.incomeFactor - this.upkeep + base.upkeep,
        love: love - burden * (1 - relief) + base.burden * (1 - base.relief), more: more?.() ?? 0,
      };
    }, known);
  }
  /** Good things about a place that no day's income shows yet, in dollars a day: what stays fresh, room to sow, what a tower guards. */
  #promise(f, dry) {
    const t = TYPES[f.type];
    if (t.perennial) return inBloom(this, f) ? 0 : 2 * this.around(f, NEAR).filter(o => o.type === 'Apiary' && within(o, f, TYPES.Apiary.reach(o))).length; // it will bloom again
    if (isPlant(f)) return this.watered(f) ? 2 : 0;
    if (t.sows) return this.area(f).tiles.filter(([x, y]) => !this.figureAt(x, y)).length + dry.filter(p => t.sows.tends(p) && within(p, f, t.reach(f))).length;
    if (f.type === 'DigSite') return this.finds.length < FINDS.length ? 200 * this.findChance(f) : 0;
    if (t.mega) return 100 * strengthOf(this, f);
    if (WATER.includes(f.type)) return 2 * dry.filter(p => this.waterAt(p)).length;
    let guard = 0; t.defence?.(this, f, (_, n) => { guard += n; });
    return 5 * guard;
  }
  /** Where a type can stand now: [[x, y, turned]]. */
  places(type) {
    if (TYPES[type].fixed || !this.unlocked(type)) return [];
    return this.batch(() => LANDS.filter(l => this.lands.includes(l.name)).flatMap(l => TILES.get(l)).flatMap(([x, y]) => [false, ...canTurn(type) ? [true] : []].filter(turned => this.canPlace(x, y, type, turned)).map(turned => [x, y, turned])));
  }
  /**
   * Where a large building goes when the player points at a tile: { x, y, turned? }, or null when the island there has no room for it. Over the tile if it can, with its middle as close as possible, else in the free place nearest to it.
   * turned: how it should lie. It only lies the other way round when that brings it closer to the tile, and never when strict. From the water it goes to an island it would touch.
   */
  placeNear(type, { x, y }, turned = false, strict = false) {
    const [w, h] = spanOf({ type, turned }), touched = tilesOf({ type, turned, x: x - Math.floor((w - 1) / 2), y: y - Math.floor((h - 1) / 2) });
    const lands = new Set((landAt(x, y) ? [[x, y]] : touched).map(at => landAt(...at)).filter(Boolean)), beyond = (from, n, at) => Math.max(from - at, 0, at - (from + n - 1));
    let best = null, least = null;
    for (const [i, j, round = false] of lands.size ? this.places(type) : []) {
      if (strict && round !== turned || !lands.has(landAt(i, j))) continue;
      const f = { type, x: i, y: j, turned: round }, [fw, fh] = spanOf(f), middle = middleOf(f), rank = [Math.hypot(beyond(i, fw, x), beyond(j, fh, y)), Number(round !== turned), Math.hypot(middle.x - x, middle.y - y)], at = least ? rank.findIndex((n, k) => n !== least[k]) : 0;
      if (at >= 0 && (!least || rank[at] < least[at])) { least = rank; best = { x: i, y: j, ...(round && { turned: true }) }; }
    }
    return best;
  }
  /** As spots(), but with a lot of free land only what is on the two lands that look best at a glance. */
  goodSpots(type) {
    const free = this.places(type), some = glance(free);
    if (some === free) return this.spots(type, free);
    const lands = [...new Set(this.spots(type, some).sort((a, b) => b.score - a.score).map(s => landAt(s.x, s.y)))].slice(0, 2);
    return this.spots(type, free.filter(([x, y]) => lands.includes(landAt(x, y))));
  }
  /**
   * The free tiles where a type can stand: [{ x, y, turned?, money, love, score }]. money, love: what the whole kingdom makes more a day with one there;
   * score: 0 for the worst place to 1 for the best.
   */
  spots(type, free = this.places(type)) {
    const t = TYPES[type];
    if (!free.length) return [];
    const base = this.once('standing', () => this.#standing()), all = this.figures, map = new Map(this._tiles()), out = [], values = [];
    const dry = this.batch(() => all.filter(f => isPlant(f) && !this.watered(f)));
    try {
      for (const [x, y, turned] of free) {
        const f = { ...laid(type), x, y, ...(turned && { turned }) }, at = t.onTop ? [] : tilesOf(f).map(([i, j]) => tileKey(i, j)), gone = at.map(k => map.get(k)).filter(Boolean), list = gone.length ? all.filter(o => !gone.includes(o)) : [...all];
        if (t.maxLife) f.life = t.maxLife(f);
        list.push(f); for (const k of at) map.set(k, f);
        this.figures = list; this._index = { list, length: list.length, last: f, map };
        const { money, love, more } = this.#shift(base, f, true, gone, () => this.#promise(f, dry));
        out.push({ x, y, ...(turned && { turned }), money, love, score: 1 }); values.push(money + love * WORTH.love + more);
        for (const k of at) map.delete(k);
        for (const o of gone) map.set(tileKey(o.x, o.y), o); // only plants and roads make way, and those have one tile
      }
    } finally { this.figures = all; this._index = null; }
    const low = Math.min(...values), span = Math.max(...values) - low;
    if (span > 0.01) out.forEach((s, i) => { s.score = (values[i] - low) / span; });
    return out;
  }
  /** Every figure with what it makes a day and what the next level would bring the whole kingdom: [{ figure, land, money, love, upgrade }]. */
  ledger() { return this.batch(() => [...this._rows()]); }
  /** The same one by one, for a search in steps. Ask within a batch. */
  *_rows() {
    const base = this.once('standing', () => this.#standing()), factor = base.incomeFactor;
    for (const f of this.figures) {
      const p = base.parts.get(f), info = this.upgradeInfo(f), { cost, reason, poor } = info;
      let upgrade = null;
      if (cost !== undefined) {
        f.level++;
        try { const { money, love } = this.#shift(base, f, false, []); upgrade = { cost, reason, poor, money, love, payback: paidBack(cost, money) }; } finally { f.level--; }
      }
      yield { figure: f, land: landAt(f.x, f.y).name, money: p ? (p.free + p.hands * this.filled(f)) * factor : 0, love: p?.love ?? 0, upgrade };
    }
  }
}
