// A part of every kingdom, see kingdom.js: who reaches whom, by neighbourhood, road, water or cart, and what fits together on the map.
import { NEAR, TRADED, USERS, USES, laid, soilAt } from './kinds.js';
import { EACH, HAUL, HOSE, LONG_HAUL, MORE_SHEEP, MOST_MILLS, SIDES, SPRAY, TYPES, alive, at, beamMore, beamReach, byPlace, bySea, edgeOf, findChance, flockPigs, flockSheep, inBloom, isGreen, isNoisy, isPlant, isTree, nectarOf, oakLove, spanOf, stableMore, tileKey, tilesOf, took, within, woodOf } from './types.js';
import { Work } from './work.js';
import { TILES, landAt, shoreSides } from '../land/lands.js';

export class Reach extends Work {
  // ---- who reaches whom
  /** Road network of a figure: neighbours link when at least one of the two is a road. Includes f. At most `steps` tiles along it. */
  connected(f, steps = Infinity) {
    if (!TYPES[f.type].road) return [f];
    const known = steps === Infinity && this.once('networks', () => new Map());
    if (known?.net?.has(f)) return known.list; // see #shift
    if (known) { const all = (known.rest ?? known).get(f); if (all) return all; }
    const map = this._tiles(), far = new Map([[f, 0]]);
    for (const [a, n] of far) if (n < steps) for (const [dx, dy] of edgeOf(a)) {
      const b = map.get(tileKey(a.x + dx, a.y + dy));
      if (b && !far.has(b) && TYPES[b.type].road && (a.type === 'Road' || b.type === 'Road')) far.set(b, n + 1);
    }
    const all = [...far.keys()];
    if (known && !known.rest) for (const o of all) known.set(o, all);
    return all;
  }
  /** Houses a market serves. */
  customers(f) { return this.connected(f, TYPES.Market.steps(f)).filter(o => o.type === 'House'); }
  /** How many markets serve a house, or how many mills of a kind reach a plant: they share it. */
  sharers(type, o) {
    return this.once(type + ' shares', () => {
      const n = new Map();
      for (const m of this.figures) if (m.type === type) for (const h of type === 'Market' ? this.customers(m) : this.uses(m)) n.set(h, (n.get(h) ?? 0) + 1);
      return n;
    }).get(o) ?? 1;
  }
  // ---- goods on wheels: over paved and cart roads a building gets what stands too far away
  /** Everything a building uses: what is in its reach, and what comes by road. */
  uses(f) {
    const near = this.around(f, TYPES[f.type].reach(f)), more = USES[f.type] && this._hauls().get(f);
    return more?.length ? near.concat(more.map(d => d.figure)) : near;
  }
  /** The better roads: tile -> { level, net }, net: { more, haul } for all that hang together: what the best stable there adds, and how far carts get. */
  #goodRoads() {
    return this.once('good roads', () => {
      const all = new Map();
      for (const f of this.figures) if (f.type === 'Road' && f.level > 1) all.set(tileKey(f.x, f.y), { x: f.x, y: f.y, level: f.level, net: null });
      if (!all.size) return all;
      for (const start of all.values()) if (!start.net) {
        const net = start.net = { more: 0, haul: HAUL }, list = [start];
        for (const a of list) for (const [dx, dy] of SIDES) { const b = all.get(tileKey(a.x + dx, a.y + dy)); if (b && !b.net) { b.net = net; list.push(b); } }
      }
      for (const f of this.figures) if (f.type === 'Stable') for (const [dx, dy] of edgeOf(f)) {
        const net = all.get(tileKey(f.x + dx, f.y + dy))?.net;
        if (net) { net.more = Math.max(net.more, at(stableMore, f)); if (took(f, 'reins')) net.haul = LONG_HAUL; }
      }
      return all;
    });
  }
  /** Where carts to a building can come from: { most, reached: [{ x, y, from, cost }] }, the nearest tiles first. from: the next tile on the way to it. */
  _ways(f) {
    const known = this.once('ways', () => new Map()), home = tileKey(f.x, f.y);
    if (known.has(home)) return known.get(home);
    const roads = this.#goodRoads(), rings = [], seen = new Set(), reached = []; let more = -1;
    const step = (x, y, from, cost) => {
      const key = tileKey(x, y), road = roads.get(key);
      if (!road || seen.has(key)) return;
      if (!from) more = Math.max(more, road.net.more);
      cost += 4 - road.level;
      if (cost <= road.net.haul) (rings[cost] ??= []).push({ x, y, key, from, cost });
    };
    if (roads.size) for (const [dx, dy] of edgeOf(f)) step(f.x + dx, f.y + dy, null, 0);
    for (let cost = 1; cost < rings.length; cost++) for (const a of rings[cost]?.sort((a, b) => a.key - b.key || (a.from?.key ?? 0) - (b.from?.key ?? 0)) ?? []) if (!seen.has(a.key)) {
      seen.add(a.key); reached.push(a);
      for (const [dx, dy] of SIDES) step(a.x + dx, a.y + dy, a, cost);
    }
    const ways = { most: more < 0 ? 0 : EACH + more, reached };
    known.set(home, ways);
    return ways;
  }
  /** How many buildings of a type have this in their own reach. */
  #nearUsers(type, o) {
    return this.once(type + ' near', () => {
      const n = new Map();
      for (const m of this.figures) if (m.type === type) for (const h of this.around(m, TYPES[type].reach(m))) n.set(h, (n.get(h) ?? 0) + 1);
      return n;
    }).get(o) ?? 0;
  }
  /** All that the roads lead to and a building can use: [{ o, from, worth }], from: the road tile where carts load. It is enough to touch the edge of a forest: whatever hangs together with it, corners too, comes along. */
  #sources(f) {
    const known = this.once('sources', () => new Map());
    if (known.has(f)) return known.get(f);
    const { worth } = USES[f.type], map = this._tiles(), found = new Set([f]), out = [];
    const look = (x, y, from) => {
      const o = map.get(tileKey(x, y));
      if (!o || !TRADED.has(o.type) || found.has(o)) return;
      found.add(o);
      const value = worth(this, f, o);
      if (value > 0) out.push({ o, from, worth: value });
    };
    for (const from of this._ways(f).reached) for (const [dx, dy] of SIDES) look(from.x + dx, from.y + dy, from);
    for (const { o, from } of out) { const [w, h] = spanOf(o); for (let y = o.y - 1; y <= o.y + h; y++) for (let x = o.x - 1; x <= o.x + w; x++) look(x, y, from); } // out grows meanwhile
    known.set(f, out);
    return out;
  }
  /** The best deliveries for a building: what is worth most to it, shared with those who have it near, then the nearest. */
  _fetch(f) {
    const { most } = this._ways(f), out = [];
    if (!most) return out;
    const { worth, shared } = USES[f.type], r = TYPES[f.type].reach(f), offers = [];
    for (const { o, from, worth: value } of this.#sources(f)) if (!within(o, f, r)) offers.push({ o, from, value: shared ? value / (1 + this.#nearUsers(f.type, o)) : value });
    if (!offers.length) return out;
    offers.sort((a, b) => b.value - a.value || a.from.cost - b.from.cost || byPlace(a.o, b.o));
    // A pig digs under one walnut, and a carpenter keeps up with a few sawmills: more of them would only take the place of something else.
    const some = f.type === 'Farm' ? 'Walnut' : f.type === 'Carpenter' || f.type === 'Glassworks' ? 'Sawmill' : '';
    let room = !some ? 0 : (f.type === 'Farm' ? at(flockPigs, f) : f.type === 'Glassworks' ? 1 : MOST_MILLS) - this.around(f, r).filter(o => o.type === some && worth(this, f, o) > 0).length;
    for (const { o, from } of offers) {
      if (out.length === most) break;
      if (o.type === some && room-- <= 0) continue;
      const path = []; for (let a = from; a; a = a.from) path.push([a.x, a.y]);
      out.push({ figure: o, path });
    }
    return out;
  }
  /** Every building beside a better road, with its deliveries. */
  _hauls() {
    return this._memo?.get('hauls') ?? this.batch(() => {
      const all = new Map();
      this._memo.set('hauls', all); // known before it is full: a carpenter asks for the wood of the sawmills, which are done by then
      if (!this.#goodRoads().size) return all;
      const users = Object.fromEntries(USERS.map(t => [t, []]));
      for (const f of this.figures) users[f.type]?.push(f);
      for (const type of USERS) for (const f of users[type]) if (this._ways(f).most) all.set(f, this._fetch(f));
      return all;
    });
  }
  /** Asks something about a figure as if it stood there already. */
  #supposing(f, ask) {
    const there = this._allUnder(f);
    if (there[0] === f) return this.batch(() => ask(f));
    const { figures } = this, { level = 1, path, moved, turned } = f, me = { ...laid(f.type, level), x: f.x, y: f.y, ...(turned && { turned }), ...(path && { path }), ...(TYPES[f.type].maxLife && { life: TYPES[f.type].maxLife({ level }) }) };
    try { this.figures = [...figures.filter(o => !there.includes(o) && o !== moved), me]; return this._fresh(() => ask(me)); } finally { this.figures = figures; }
  }
  /** What comes to a building by road: [{ figure, path: [[x, y]...] }], path: the road tiles from beside the source to beside the building. Also for one that is only planned. */
  deliveries(f) { return USES[f.type] ? this.#supposing(f, f => this._hauls().get(f) ?? []) : []; }
  /** { used, most, near, roads } of deliveries; most is 0 for what takes none and where no better road is beside it. near: the road leads only to what is in reach anyway. roads: the tiles its carts can use: [[x, y]...]. */
  deliveryRoom(f) {
    return USES[f.type] ? this.#supposing(f, f => {
      const { most, reached } = this._ways(f), used = this._hauls().get(f)?.length ?? 0;
      return { used, most, near: most > 0 && !used && this.#sources(f).length > 0, roads: reached.map(a => [a.x, a.y]) };
    }) : { used: 0, most: 0, near: false, roads: [] };
  }

  // ---- animals and workshops
  /** The walnuts the pigs of a farm dig under, one for each pig. */
  digs(farm) {
    const known = this.once('digs', () => new Map());
    if (!known.has(farm)) known.set(farm, this.uses(farm).filter(o => o.type === 'Walnut' && alive(o)).sort((a, b) => b.level - a.level || byPlace(a, b)).slice(0, at(flockPigs, farm)));
    return known.get(farm);
  }
  sheepOf(farm) {
    const known = this.once('flocks', () => new Map());
    if (!known.has(farm)) known.set(farm, at(flockSheep, farm) + Math.min(MORE_SHEEP, this.uses(farm).filter(o => o.type === 'Pasture').length));
    return known.get(farm);
  }
  /** The animals of a farm: { sheep, pigs, digging }, digging: pigs with a walnut to dig under. */
  flockOf(farm) { return this.#supposing(farm, f => ({ sheep: this.sheepOf(f), pigs: at(flockPigs, f), digging: this.digs(f).length })); }
  /** The kinds of wood a sawmill has. What a nursery gives is plain wood. */
  woodsOf(mill) {
    const known = this.once('woods', () => new Map());
    if (!known.has(mill)) known.set(mill, new Set(this.uses(mill).filter(woodOf).map(o => o.type === 'Nursery' ? 'Tree' : o.type)));
    return known.get(mill);
  }
  /** What a carpenter works with: { mills, kinds }, the best working sawmills and how many kinds of wood they have together. */
  workshop(f) {
    const mills = this.uses(f).filter(o => o.type === 'Sawmill' && this.woodsOf(o).size && !this.deserted(o))
      .sort((a, b) => this.sharers(f.type, a) - this.sharers(f.type, b) || this.woodsOf(b).size - this.woodsOf(a).size || byPlace(a, b)).slice(0, MOST_MILLS);
    return { mills, kinds: new Set(mills.flatMap(m => [...this.woodsOf(m)])).size };
  }
  /** The sawmill that keeps the fire of a glassworks burning: the one that fewest share. */
  kilnWood(f) {
    return this.uses(f).filter(o => o.type === 'Sawmill' && this.woodsOf(o).size && !this.deserted(o)).reduce((best, o) => !best || this.sharers(f.type, o) < this.sharers(f.type, best) ? o : best, undefined);
  }
  /** The chance that a dig site finds something in a night with all hands at work. */
  findChance(f) { return at(findChance, f) * (1 + Math.min(4, this.around(f, 1).filter(o => o.type === 'OldWall').length) / 4); }
  /** Whether a road leads to a market, however long. */
  nearMarket(f) { return this.connected(f).some(o => o.type === 'Market'); }
  /** Everybody a figure is of use to: buildings that have it in reach or get it by road. */
  _usersOf(f) {
    const near = this.around(f, NEAR).filter(o => TYPES[o.type].reach && within(o, f, TYPES[o.type].reach(o)) && (USES[o.type]?.worth(this, o, f) > 0 || o.type === 'Apiary' && nectarOf(this, f)));
    if (TRADED.has(f.type)) for (const [o, list] of this._hauls()) if (list.some(d => d.figure === f)) near.push(o);
    return near;
  }
  /** Canals that hang together with the first ones, up to `far` tiles from them. */
  #along(first, most = Infinity) {
    const map = this._tiles(), far = new Map(first.map(f => [f, 0]));
    for (const [a, n] of far) if (n < most) for (const [dx, dy] of SIDES) {
      const b = map.get(tileKey(a.x + dx, a.y + dy));
      if (b?.type === 'Canal' && !far.has(b)) far.set(b, n + 1);
    }
    return [...far.keys()];
  }
  /** Canals that carry the water of a pond. */
  #canals(pond) { return this.#along([pond], 3 * pond.level).slice(1); }
  /** Whether a sprinkler finds water from here. */
  _nearWater(x, y) {
    if (bySea({ x, y })) return true;
    const { wet, works } = this._waters(), at = { x, y };
    return this.figures.some(f => (f.type === 'Well' || f.type === 'Pond' || wet.has(f) || works.has(f)) && within(f, at, HOSE));
  }
  /** The tiles a figure reaches, and how: { via, tiles: [[x, y]...] }. */
  area(f) {
    const t = TYPES[f.type], via = t.via ?? (t.reach ? 'radius' : 'none');
    if (via === 'none') return { via, tiles: [] };
    if (via === 'land') return { via, tiles: TILES.get(landAt(f.x, f.y)) };
    if (f.type === 'Stable') { // the better roads it serves, and what stands beside them
      const roads = this.#goodRoads(), mine = new Set(edgeOf(f).map(([dx, dy]) => roads.get(tileKey(f.x + dx, f.y + dy))?.net).filter(Boolean)), seen = new Map([[tileKey(f.x, f.y), [f.x, f.y]]]);
      for (const a of roads.values()) if (mine.has(a.net)) for (const [dx, dy] of [[0, 0], ...SIDES]) { const o = this.figureAt(a.x + dx, a.y + dy); if (o && TYPES[o.type].road) for (const at of tilesOf(o)) seen.set(tileKey(...at), at); }
      return { via, tiles: [...seen.values()] };
    }
    if (via === 'road') return { via, tiles: this.connected(f, t.steps?.(f)).flatMap(tilesOf) };
    const seen = new Map(), cover = (c, r) => { const [w, h] = spanOf(c); for (let y = c.y - r; y < c.y + h + r; y++) for (let x = c.x - r; x < c.x + w + r; x++) if (landAt(x, y)) seen.set(tileKey(x, y), [x, y]); };
    const idle = f.type === 'Canal' ? !this._waters().wet.has(f) : t.onTop && !this._waters().works.has(f);
    if (!idle) cover(f, t.reach(f));
    const canals = f.type === 'Pond' ? this.#canals(f) : [];
    for (const c of canals) cover(c, 1);
    return { via: t.onTop ? 'canal' : f.type === 'Pond' && !canals.length ? 'radius' : via, tiles: [...seen.values()] };
  }
  /** at: where water reaches: level: the best well or pond, pond: the best pond, heals: whether plants win back life there; sea water counts as a pond of level 1. wet: canals with water. works: sprinklers with water. */
  _waters() {
    return this.once('waters', () => {
      const at = new Map(), wet = new Set(), works = new Set();
      const pour = (x, y, level, pond, heals) => {
        const key = tileKey(x, y), w = at.get(key);
        at.set(key, { level: Math.max(w?.level ?? 0, level), pond: Math.max(w?.pond ?? 0, pond), heals: Boolean(w?.heals || heals) });
      };
      const shower = (f, r) => { for (let y = f.y - r; y <= f.y + r; y++) for (let x = f.x - r; x <= f.x + r; x++) if (landAt(x, y)) pour(x, y, 1, 1, false); };
      const from = [], idle = [], canals = [];
      for (const f of this.figures) {
        if (f.type === 'Sprinkler') idle.push(f);
        if (f.type === 'Canal') canals.push(f);
        if (f.type !== 'Well' && f.type !== 'Pond') continue;
        const pond = f.type === 'Pond', heals = f.level >= (pond ? 8 : 4);
        from.push(f);
        if (pond) for (const c of this.#canals(f)) wet.add(c);
        for (const [x, y] of this.area(f).tiles) pour(x, y, f.level, pond ? f.level : 0, heals);
      }
      if (canals.length) for (const c of this.#along(canals.filter(c => shoreSides(c.x, c.y).length))) { wet.add(c); shower(c, 1); }
      if (idle.length) {
        // Water goes from sprinkler to sprinkler, first from what has some of its own.
        const reach = (a, b) => within(a, b, HOSE), start = f => { works.add(f); from.push(f); shower(f, SPRAY); };
        from.push(...wet);
        let left = idle.filter(f => { if (!bySea(f)) return true; start(f); return false; });
        for (const a of from) if (left.length) left = left.filter(f => { if (!reach(a, f)) return true; start(f); return false; }); // from grows meanwhile
      }
      return { at, wet, works };
    });
  }
  /** 1 while a sprinkler sprays: it has water, and it is not winter. Then the ground stays damp, and plants do as well as before. */
  sprayMask(x, y) { const f = this.sprinklerAt(x, y); return f && this.seasonOf(f).id !== 'winter' && this._waters().works.has(f) ? 1 : 0; }
  /** Whether a sprinkler finds water. */
  sprays(f) { return this._waters().works.has(f); }
  /** Plants that dry out where they stand. */
  get thirsty() { return this.batch(() => this.figures.filter(f => isPlant(f) && !this.watered(f))); }
  /** The best water on any of its tiles. */
  waterAt(f) {
    const { at } = this._waters();
    return TYPES[f.type]?.size ? Math.max(...tilesOf(f).map(([x, y]) => at.get(tileKey(x, y))?.level ?? 0)) : at.get(tileKey(f.x, f.y))?.level ?? 0;
  }
  /** Plants that are cared for do not age: flowers that rest and come back, wheat beside clover, everything near water, around a nursery or farm of their kind, under a great oak, and on rich soil. */
  watered(f) {
    if (this.rains || TYPES[f.type].perennial || this.waterAt(f) || f.type === 'Wheat' && this.around(f, 1).some(o => o.type === 'Clover') || isTree(f) && f.level > 3 || soilAt(f.x, f.y)?.kind === 'rich' || this.landmark('GreatOak', f)) return true;
    return this.once('growers', () => this.figures.filter(o => TYPES[o.type].sows)).some(o => within(o, f, TYPES[o.type].reach(o)) && TYPES[o.type].sows.tends(f));
  }
  lightBonus(f) {
    const lights = this.once('lights', () => this.figures.filter(o => o.type === 'Lighthouse'));
    return lights.reduce((best, o) => within(o, f, at(beamReach, o)) ? Math.max(best, 1 + at(beamMore, o)) : best, 1);
  }
  /** What people see and hear from a home: { green, noise }, the figures that raise love there and those that take some. */
  beside(f) { const by = this.around(f, 2); return { green: by.filter(o => isGreen(o, f)), noise: f.level > 6 || this.hearsBells(f) ? [] : by.filter(o => isNoisy(o, f)) }; }
  hearsBells(f) { return this.once('bells', () => this.figures.filter(o => o.type === 'Church' && took(o, 'bells'))).some(o => within(o, f, 3)); }
  oakBonus(f) { const oak = this.landmark('GreatOak', f); return oak ? at(oakLove, oak) : 1; }

  /** Whether anything can be built on a land: it is ours, and somebody lives there. */
  isOpen(land) { return this.lands.includes(land.name) && (!land.landing || this.isSettled(land)); }
  /** 1 while the flower on this tile blooms. */
  bloomMask(x, y) { const f = this.figureAt(x, y); return f && inBloom(this, f) ? 1 : 0; }
  /** How many pigs dig for truffles under the walnut on this tile: farms choose for themselves, so each may send one. */
  pigsAt(x, y) {
    const f = this.figureAt(x, y);
    return f?.type === 'Walnut' ? this.batch(() => this._usersOf(f).filter(o => o.type === 'Farm' && this.digs(o).includes(f)).length) : 0;
  }
  /** 1 while a pig digs for truffles under the walnut on this tile. */
  truffleMask(x, y) { return this.pigsAt(x, y) ? 1 : 0; }
  /** Bitmask of sides a tile joins: 1 = x-1, 2 = y-1, 4 = x+1, 8 = y+1. */
  #mask(x, y, joins) { return SIDES.reduce((m, [dx, dy], i) => { const f = this.figureAt(x + dx, y + dy); return f && joins(f) ? m | 1 << i : m; }, 0); }
  roadMask(x, y) { return this.#mask(x, y, f => TYPES[f.type].road); }
  canalMask(x, y) { return this.#mask(x, y, f => f.type === 'Canal' || f.type === 'Pond'); }
  wallMask(x, y) { return this.#mask(x, y, f => f.type === 'Wall' || f.type === 'Watchtower'); }
}
