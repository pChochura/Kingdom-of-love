// A battle of Warlord, soldier by soldier, ten steps a second. It knows nothing of the screen or of the kingdom: battlefield.js tells it where, war.js shows it.
// The same start, seed and orders end the same on every device. So nothing in here may ask Math for more than imul, sqrt, floor, round, abs, min and max: browsers differ in the rest.
import { rngOf } from './shapes.js';

export const STEP = 0.1; // seconds
/** The tiles of a field. Everything from HOUSE on is in the way; WALL and GATE can be broken, and defenders walk through their gates. */
export const WATER = 0, GROUND = 1, ROAD = 2, SOFT = 3, HOUSE = 4, WALL = 5, GATE = 6, TOWER = 7;
/**
 * speed: tiles a second. life: blows it can take. might: chance that a blow lands, one a second. breaks: what a blow does to a wall. range: how far arrows fly; shot: chance that one hits, one every two seconds.
 * beats: the kind it is strong against, and which is weak against it.
 */
export const KINDS = {
  spear: { cost: 40, speed: 0.7, life: 3, might: 0.15, breaks: 0.35, beats: 'rider' },
  archer: { cost: 50, speed: 0.7, life: 2.4, might: 0.08, breaks: 0.1, range: 3.3, shot: 0.37, beats: 'spear' },
  rider: { cost: 90, speed: 1.3, life: 7.2, might: 0.165, breaks: 0.2, beats: 'archer' },
  ram: { cost: 200, speed: 0.5, life: 9, might: 0.1, breaks: 9, beats: '' },
};
const STRONG = 1.2, WEAK = 1 / 1.2; // against the kind one beats, and against the kind one is beaten by
const REACH = 0.36, GAP = 0.27; // how far a blow goes, and between two in a row
const TOUGH = { [WALL]: 60, [GATE]: 40 }; // what they stand
const TOWER_RANGE = 4.2, TOWER_SHOT = 0.35;
export const LANDING = 3, TIME_UP = 90, HOLDING = 20, PLUNDER = 5; // seconds: until the ships touch the beach, until the attackers lose heart, to hold the square, to plunder a house
const DAY = 0.36, MOOD = 0.3; // how much luck differs between two sides, and between groups
export const ORDERS = ['hold', 'charge', 'back', 'protect'];
/** Of a soldier. */
export const ABOARD = 0, FIT = 1, DOWN = 2, GONE = 3;

const far = (a, b) => { const x = a.x - b.x, z = a.z - b.z; return Math.sqrt(x * x + z * z); };
/** e^x, nearly, and the same everywhere. For small x. */
const grow = x => (1 + x / 2 + x * x / 12) / (1 - x / 2 + x * x / 12);

/**
 * field: from battlefield.js, { w, h, tiles, square: {x, z}, berths: [{x, z}], houses: [{x, z, tiles: [cell]}], towers: [{x, z}] }, places counted in tiles from the middle of the first one.
 * groups: [{ side: 0 defends, 1 attacks; kind, n, x, z, ship }], x and z for those who are there from the start, ship for those who land.
 * orders: given before, [{ step, group, kind, x, z, foe, house }], see order().
 */
export class Battle {
  constructor({ field, seed, raid, groups, orders = [] }) {
    Object.assign(this, { field, raid, step: 0, over: false, won: false, loot: 0, held: 0, orders: [], arrows: null, fallen: [], hits: [] });
    this.tiles = Uint8Array.from(field.tiles); this.toughness = Float64Array.from(field.tiles, t => TOUGH[t] ?? 0);
    this.rng = rngOf(seed); this.ways = new Map(); this.later = [...orders];
    const normal = () => { let n = -6; for (let i = 0; i < 12; i++) n += this.rng(); return n; }, days = [normal() * DAY, normal() * DAY];
    this.men = [];
    this.groups = groups.map((g, nr) => {
      const group = { nr, side: g.side, kind: g.kind, size: g.n, courage: 1, luck: grow(days[g.side] + normal() * MOOD), broken: false, order: null, since: 0, aim: null, place: { x: g.x ?? 0, z: g.z ?? 0 }, face: { x: 0, z: 1 }, ship: g.ship ?? 0, house: null, work: 0, loot: false, home: false, men: [], eye: 2.6, middle: { x: 0, z: 0 }, left: g.n };
      for (let i = 0; i < g.n; i++) {
        const man = { nr: this.men.length, side: g.side, kind: g.kind, group, x: 0, z: 0, fx: 0, fz: g.side ? -1 : 1, life: KINDS[g.kind].life, state: ABOARD, wait: 0, foe: null, slot: null, rest: this.men.length * 7 % 10, fresh: false, still: 0, act: 'idle', lane: (i % 5 - 2) * 0.13 };
        if (g.side) man.wait = Math.round(LANDING / STEP) + i * 2;
        group.men.push(man); this.men.push(man);
      }
      return group;
    });
    const beach = this.landing = middleOf(field.berths), toBeach = this.#towards(field.square, beach); this.landingFace = { x: -toBeach.x, z: -toBeach.z };
    for (const g of this.groups) {
      g.face = g.side ? { x: -toBeach.x, z: -toBeach.z } : this.#towards(g.place, beach);
      if (g.side) g.place = { ...field.berths[g.ship % field.berths.length] }; else { this.#form(g, g.place); for (const m of g.men) { Object.assign(m, m.slot, { state: FIT, fx: g.face.x, fz: g.face.z }); } }
    }
    this.guards = field.towers.map(t => ({ ...t, rest: Math.floor(this.rng() * 15) }));
    // Raiders share out the houses nearest to their ships.
    const near = [...field.houses].sort((a, b) => far(a, beach) - far(b, beach)), bands = this.groups.filter(g => g.side && !KINDS[g.kind].range && g.kind !== 'ram');
    this.spoils = raid ? Math.min(3, near.length, Math.max(1, bands.length)) : 0;
    if (raid) (bands.length ? bands : this.groups.filter(g => g.side)).forEach((g, i) => { g.house = near[i % this.spoils]; });
    this.#look();
  }
  /** The step at which everybody has landed and stands in line. */
  get #ready() { return this.formed ??= Math.max(0, ...this.men.map(m => m.wait)) + 20; }
  get time() { return this.step * STEP; }
  cell(x, z) { const i = Math.round(x), j = Math.round(z); return i < 0 || j < 0 || i >= this.field.w || j >= this.field.h ? -1 : j * this.field.w + i; }
  /** Whether something is in the way of a side there. */
  #shut(x, z, side) { const c = this.cell(x, z), t = c < 0 ? WATER : this.tiles[c]; return t === WATER || t >= HOUSE && !(t === GATE && !side); }
  /** Whether a group could be placed there. */
  open(x, z) { return !this.#shut(x, z, 0); }
  #towards(a, b) { const d = far(a, b); return d > 0.01 ? { x: (b.x - a.x) / d, z: (b.z - a.z) / d } : { x: 0, z: 1 }; }
  /** Whether one can walk straight from a to b. */
  #clear(a, b, side) { const n = Math.floor(far(a, b) / 0.3) + 1; for (let i = 1; i <= n; i++) if (this.#shut(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n, side)) return false; return true; }

  // ---- ways: one map of distances for each goal, shared by all who go there
  /** The way from every tile to one of them: next tile, or -1. ram: walls are only a short stop. */
  #way(goal, side, ram) {
    const key = goal * 4 + side * 2 + (ram ? 1 : 0), known = this.ways.get(key); if (known) return known;
    const { w, h } = this.field, { tiles } = this, next = new Int16Array(w * h).fill(-1), cost = new Float64Array(w * h).fill(1e9), queue = [goal];
    const dear = t => t === ROAD ? 0.85 : t === GROUND ? 1 : t === SOFT ? 1.5 : t === GATE ? side ? ram ? 3 : 16 : 1 : t === WALL && side ? ram ? 4 : 24 : 0; // 0: no way through
    next[goal] = goal; cost[goal] = 0;
    for (let q = 0; q < queue.length; q++) {
      const a = queue[q], x = a % w, y = Math.floor(a / w);
      for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
        if (!i && !j || x + i < 0 || y + j < 0 || x + i >= w || y + j >= h) continue;
        const b = a + j * w + i, d = dear(tiles[b]); if (!d) continue;
        if (i && j) { const p = tiles[a + i], q2 = tiles[a + j * w]; if (p === WATER || p >= HOUSE || q2 === WATER || q2 >= HOUSE || tiles[b] >= HOUSE || tiles[a] >= HOUSE) continue; } // not around the corner of a house
        const c = cost[a] + d * (i && j ? 1.42 : 1);
        if (c < cost[b] - 1e-9) { cost[b] = c; next[b] = a; queue.push(b); }
      }
    }
    const way = { next, cost }; this.ways.set(key, way); return way;
  }
  /** The open tile beside a house that is easiest to get to from a place, as a place. */
  #doorOf(house, from, side) {
    const { w } = this.field, start = this.cell(from.x, from.z), way = start < 0 ? null : this.#way(start, side, false); let best = null, least = 1e9; // there and back cost about the same
    for (const c of house.tiles) for (const o of [c - 1, c + 1, c - w, c + w]) { const x = o % w, z = Math.floor(o / w); if (o >= 0 && o < this.tiles.length && Math.abs(x - c % w) < 2 && !this.#shut(x, z, side) && way && way.cost[o] < least) { least = way.cost[o]; best = { x, z }; } }
    return best ?? { x: from.x, z: from.z };
  }

  // ---- orders
  /** What a group is told: { kind: one of ORDERS, x, z: where, foe: number of the group to go for, house: index of what to protect }. It holds from the next step on. */
  order(nr, { kind, x, z, foe, house }) {
    const o = { step: this.step, group: nr, kind, ...(x !== undefined && { x, z }), ...(foe !== undefined && { foe }), ...(house !== undefined && { house }) };
    this.orders.push(o); this.#obey(o);
  }
  #obey(o) {
    const g = this.groups[o.group]; if (g.broken) return;
    g.order = o; g.since = this.step; for (const m of g.men) m.fresh = o.kind === 'charge';
    if (o.kind === 'hold') this.#go(g, o.x === undefined ? { ...g.middle } : o);
    if (o.kind === 'back') this.#go(g, o.x === undefined ? this.field.square : o);
    if (o.kind === 'protect') this.#go(g, o.house !== undefined ? this.#doorOf(this.field.houses[o.house], g.middle, g.side) : o.x === undefined ? { ...g.middle } : o);
  }
  #go(g, { x, z }) {
    if (g.aim && far(g.aim, { x, z }) < 0.3) return;
    const at = this.#shut(x, z, g.side) ? this.#doorOf({ tiles: [Math.max(0, this.cell(x, z))] }, g.middle, g.side) : { x, z };
    g.aim = { x, z }; g.place = at; this.#form(g, at);
  }
  /** Gives everybody of a group a place around a spot: in rows, as far as there is room. */
  #form(g, at) {
    const men = g.men.filter(m => m.state <= FIT), wide = Math.min(9, Math.max(3, Math.floor(Math.sqrt(men.length * 3)))), { x: fx, z: fz } = g.face, spots = [];
    for (let row = 0; row < 16 && spots.length < men.length; row++) for (let i = 0; i < wide && spots.length < men.length; i++) {
      const side = (i % 2 ? 1 : -1) * Math.floor((i + 1) / 2) * GAP, back = (Math.floor((row + 1) / 2) * (row % 2 ? 1 : -1)) * GAP, p = { x: at.x - fz * side - fx * back, z: at.z + fx * side - fz * back };
      if (!this.#shut(p.x, p.z, g.side) && this.#clear(at, p, g.side)) spots.push(p);
    }
    men.forEach((m, i) => { m.slot = spots[i] ?? { x: at.x + (i % 3 - 1) * 0.1, z: at.z + (i % 2) * 0.1 }; });
  }

  // ---- what the groups are up to, twice a second
  #look() {
    for (const g of this.groups) { let n = 0, x = 0, z = 0; for (const m of g.men) if (m.state === FIT) { n++; x += m.x; z += m.z; } if (n) { g.middle.x = x / n; g.middle.z = z / n; } g.left = n; }
  }
  #nearest(g, most, wanted = () => true) { let best = null, least = most; for (const o of this.groups) if (o.side !== g.side && o.left && !o.broken && wanted(o)) { const d = far(o.middle, g.middle); if (d < least) { least = d; best = o; } } return best; }
  #think(g) {
    if (!g.left || g.broken) return;
    const { order } = g, shoots = Boolean(KINDS[g.kind].range), foe = this.#nearest(g, 1e9);
    if (foe && !g.side) g.face = this.#towards(g.middle, foe.middle);
    if (order?.kind === 'charge') { const at = this.groups[order.foe], goal = at?.left && !at.broken ? at : foe; g.eye = 3; if (goal) this.#go(g, goal.middle); return; }
    if (order?.kind === 'hold') { g.eye = shoots ? 0 : 1.1; return; }
    if (order?.kind === 'back') { g.eye = 0.4; return; }
    if (order?.kind === 'protect') { g.eye = 2.2; return; }
    g.side ? this.#attack(g, foe, shoots) : this.#lead(g, shoots);
  }
  /** The captain, for a group without orders: goes for who comes close, helps where they plunder, and goes back to its place. */
  #lead(g, shoots) {
    g.home ||= { ...g.place }; g.eye = shoots ? 0 : 2.6;
    const close = most => o => far(o.middle, g.home) < most, goal = (g.kind === 'rider' && this.#nearest(g, 7, o => o.kind === 'archer' && close(6)(o))) || (!shoots && this.#nearest(g, 1e9, close(4))) || this.#nearest(g, 1e9, o => o.work > 0 || o.loot || !this.raid && far(o.middle, this.field.square) < 2.5);
    this.#go(g, goal ? shoots && far(goal.middle, g.middle) < KINDS.archer.range ? g.middle : goal.middle : g.home);
  }
  #attack(g, foe, shoots) {
    const late = this.time > TIME_UP + LANDING; g.eye = shoots ? 0 : 2.2;
    // First they form up on the beach, all of them.
    if (this.step < this.#ready) { const b = this.field.berths[g.ship % this.field.berths.length], f = this.landingFace; return this.#go(g, { x: b.x + f.x, z: b.z + f.z }); }
    if (g.loot || late && this.raid) { g.eye = 0.5; this.#go(g, this.field.berths[g.ship % this.field.berths.length]); g.home = true; return; }
    const escort = shoots || g.kind === 'ram' ? this.groups.filter(o => o.side && o !== g && o.left && !o.broken && !o.home && !KINDS[o.kind].range && o.kind !== 'ram').sort((a, b) => far(a.middle, g.middle) - far(b.middle, g.middle))[0] : null;
    if (g.kind === 'ram') return this.#go(g, g.house ? this.#doorOf(g.house, g.middle, 1) : this.raid ? this.field.houses[0] ?? this.field.square : this.field.square);
    if (g.kind === 'rider') { const prey = this.#nearest(g, 6, o => o.kind === 'archer'); if (prey) return this.#go(g, prey.middle); }
    if (shoots) { if (foe && far(foe.middle, g.middle) < 2.8) return this.#go(g, g.middle); if (escort) return this.#go(g, { x: escort.middle.x - escort.face.x * 1.1, z: escort.middle.z - escort.face.z * 1.1 }); }
    if (this.raid && !g.house) { if (this.groups.some(o => o.side && o.house && o.left && !o.broken && !o.home)) return; g.eye = 0.5; g.home = true; return this.#go(g, this.field.berths[g.ship % this.field.berths.length]); } // nothing left to do here
    this.#go(g, this.raid ? this.#doorOf(g.house, g.middle, 1) : this.field.square);
  }
  /** What a group of raiders gets done, and who holds the square. */
  #work() {
    if (this.raid) {
      for (const g of this.groups) if (g.house && !g.loot && !g.broken && g.left && far(g.place, g.house) < 1.8) {
        const there = g.men.filter(m => m.state === FIT && !m.foe && far(m, g.place) < 1.5).length;
        if (there >= Math.min(3, g.left) && there * 2 >= g.left) { g.work += 0.5; if (g.work >= PLUNDER) { g.loot = true; g.work = 0; this.hits.push({ step: this.step, house: g.house }); } }
      }
      return;
    }
    const near = side => { let n = 0; for (const m of this.men) if (m.side === side && m.state === FIT && !m.group.broken && far(m, this.field.square) < 2.3) n++; return n; }, theirs = near(1);
    this.held = theirs >= 3 && theirs > near(0) ? this.held + 0.5 : Math.max(0, this.held - 0.5);
  }

  // ---- ten times a second
  tick() {
    if (this.over) return;
    while (this.later[0]?.step === this.step) { const o = this.later.shift(); this.orders.push(o); this.#obey(o); }
    if (this.step % 5 === 0) { this.#look(); for (const g of this.groups) this.#think(g); this.#work(); }
    this.#sort();
    const blows = [];
    for (const m of this.men) {
      if (m.state === ABOARD) { if (this.step >= m.wait) this.#land(m); continue; }
      if (m.state === FIT) this.#act(m, blows);
    }
    for (const t of this.guards) if (--t.rest <= 0) { const foe = this.#closest(t, 1, TOWER_RANGE); if (foe) { t.rest = 15; this.#loose(t, foe, TOWER_SHOT, blows, true); } }
    for (const [foe, hurt, from] of blows) this.#hit(foe, hurt, from);
    this.#courage();
    this.step++;
    this.#end();
  }
  #land(m) { const b = this.field.berths[m.group.ship % this.field.berths.length]; Object.assign(m, { state: FIT, x: b.x + m.lane, z: b.z + m.lane * 0.3, fx: m.group.face.x, fz: m.group.face.z }); m.slot ??= { x: m.x + m.group.face.x * 0.8, z: m.z + m.group.face.z * 0.8 }; }
  /** Puts everybody on the field into squares, so that nobody has to look at everybody. */
  #sort() {
    const { w, h } = this.field; this.heads ??= new Int16Array((w + 1) * (h + 1) * 4); this.heads.fill(-1); this.after ??= new Int16Array(this.men.length);
    for (const m of this.men) if (m.state === FIT) { const k = this.#square(m.x, m.z); this.after[m.nr] = this.heads[k]; this.heads[k] = m.nr; }
  }
  #square(x, z) { return Math.max(0, Math.floor((z + 1) * 2)) * (this.field.w + 1) * 2 + Math.max(0, Math.floor((x + 1) * 2)); }
  /** The closest enemy of a side within reach; those one is strong against count as closer. */
  #closest(at, side, most, kind = null) {
    const { w } = this.field, wide = (w + 1) * 2, r = Math.floor(most * 2) + 1, cx = Math.floor((at.x + 1) * 2), cz = Math.floor((at.z + 1) * 2); let best = null, least = most;
    for (let j = Math.max(0, cz - r); j <= cz + r; j++) for (let i = Math.max(0, cx - r); i <= cx + r && i < wide; i++) {
      for (let n = this.heads[j * wide + i] ?? -1; n >= 0; n = this.after[n]) { const o = this.men[n]; if (o.side !== side || o.state !== FIT) continue; const d = far(at, o) * (kind && KINDS[kind].beats === o.kind ? 0.8 : 1) * (o.group.broken ? 1.6 : 1); if (d < least) { least = d; best = o; } }
    }
    return best;
  }
  #act(m, blows) {
    const g = m.group, kind = KINDS[m.kind], enemy = 1 - m.side; if (m.rest > 0) m.rest--;
    if (g.broken) { m.act = 'flee'; m.foe = null; return this.#leave(m, 1.15); }
    if ((this.step + m.nr) % 3 === 0 || m.foe && m.foe.state !== FIT) {
      m.foe = this.#closest(m, enemy, Math.max(REACH + 0.1, g.eye), m.kind);
      if (m.foe && far(m, m.foe) > REACH && !this.#clear(m, m.foe, m.side)) m.foe = null; // somebody behind a wall
    }
    const { foe } = m;
    if (foe) {
      const d = far(m, foe), charge = g.order?.kind === 'charge', since = (this.step - g.since) * STEP;
      if (d <= REACH) {
        const to = this.#towards(m, foe); m.fx = to.x; m.fz = to.z; m.act = 'fight'; m.still++;
        if (m.rest <= 0) {
          m.rest = 10;
          const p = kind.might * g.luck * (m.fresh ? 1.9 : charge && since > 10 ? 0.8 : 1) * this.#odds(m.kind, foe.kind) * this.#guard(foe, m);
          if (this.rng() < p) blows.push([foe, 1, m]); m.fresh = false;
        }
        return;
      }
      if (!kind.range || d < 0.9) { m.act = 'go'; m.still = 0; return this.#move(m, foe.x, foe.z, kind.speed * (charge && since < 6 ? 1.35 : 1)); }
    }
    if (g.home === true) return m.act = 'go', this.#leave(m, g.loot ? 0.85 : 1);
    const { slot } = m, at = far(m, slot);
    // Archers stand still to shoot, unless they have been called back.
    if (kind.range && g.order?.kind !== 'back' && (at < 1.8 || !g.order)) {
      if (m.rest <= 0) { const prey = this.#closest(m, enemy, kind.range, m.kind); if (prey) { m.rest = 20; const to = this.#towards(m, prey); m.fx = to.x; m.fz = to.z; m.act = 'shoot'; m.still++; this.#loose(m, prey, kind.shot * g.luck * this.#odds(m.kind, prey.kind), blows); return; }
        // Out of reach for this one: a few steps forward, unless they are to hold their place.
        const next = g.order?.kind === 'hold' || g.home === true ? null : this.#closest(m, enemy, kind.range + 1.6, m.kind); if (next) { m.act = 'go'; m.still = 0; return this.#move(m, next.x, next.z, kind.speed); }
      } else if (m.act === 'shoot') return;
    }
    if (at < 0.12) {
      m.still++; m.act = g.work > 0 ? 'plunder' : 'idle';
      const f = g.face; m.fx += (f.x - m.fx) * 0.2; m.fz += (f.z - m.fz) * 0.2; return;
    }
    m.act = 'go'; m.still = 0;
    this.#walk(m, slot, g.place, kind.speed * (g.loot ? 0.85 : g.order?.kind === 'back' ? 1.15 : g.order?.kind === 'charge' && (this.step - g.since) * STEP < 6 ? 1.35 : 1));
  }
  /** Off the field: to the ships, or to the square. */
  #leave(m, hurry) {
    const to = m.side ? this.field.berths[m.group.ship % this.field.berths.length] : this.field.square;
    if (far(m, to) < 0.45) { if (m.side) m.state = GONE; else m.act = 'idle'; return; }
    this.#walk(m, { x: to.x + m.lane, z: to.z }, to, KINDS[m.kind].speed * hurry);
  }
  /** Towards a spot: straight when nothing is in between, else the way to the tile of `place`. */
  #walk(m, spot, place, speed) {
    if (far(m, spot) < 1.6 && this.#clear(m, spot, m.side)) return this.#move(m, spot.x, spot.z, speed);
    const goal = this.cell(place.x, place.z), here = this.cell(m.x, m.z), next = goal < 0 || here < 0 ? -1 : this.#way(goal, m.side, m.kind === 'ram').next[here];
    if (next < 0 || next === here) return this.#move(m, spot.x, spot.z, speed);
    const x = next % this.field.w, z = Math.floor(next / this.field.w), t = this.tiles[next];
    if (m.side && (t === WALL || t === GATE)) { // the way leads through it
      if (Math.max(Math.abs(m.x - x), Math.abs(m.z - z)) < 0.85) {
        const to = this.#towards(m, { x, z }); m.fx = to.x; m.fz = to.z; m.act = 'break';
        if (m.rest <= 0) { m.rest = 10; this.toughness[next] -= KINDS[m.kind].breaks; if (this.toughness[next] <= 0 && this.tiles[next] >= HOUSE) { this.tiles[next] = GROUND; this.ways.clear(); this.fallen.push({ step: this.step, cell: next }); } }
        return;
      }
      return this.#move(m, x, z, speed);
    }
    this.#move(m, x + m.lane, z + m.lane, speed);
  }
  #move(m, x, z, speed) {
    const dx = x - m.x, dz = z - m.z, d = Math.sqrt(dx * dx + dz * dz); if (d < 0.01) return;
    const go = Math.min(d, speed * STEP * (this.tiles[this.cell(m.x, m.z)] === SOFT ? 0.75 : 1)); let vx = dx / d * go, vz = dz / d * go;
    m.fx += (dx / d - m.fx) * 0.35; m.fz += (dz / d - m.fz) * 0.35;
    // Nobody stands on somebody else's feet.
    const k = this.#square(m.x, m.z), wide = (this.field.w + 1) * 2;
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) for (let n = this.heads[k + j * wide + i] ?? -1; n >= 0; n = this.after[n]) {
      const o = this.men[n]; if (o === m || o.state !== FIT) continue;
      const ox = m.x - o.x, oz = m.z - o.z, od = Math.sqrt(ox * ox + oz * oz), room = o.side === m.side ? 0.2 : 0.24;
      if (od < room) { const push = (room - od) * 0.3; if (od > 0.001) { vx += ox / od * push; vz += oz / od * push; } else { vx += (m.nr % 3 - 1) * 0.02; vz += (m.nr % 2 - 0.5) * 0.02; } }
    }
    const { w, h } = this.field, stuck = this.#shut(m.x, m.z, m.side), nx = Math.max(-0.3, Math.min(w - 0.7, m.x + vx)), nz = Math.max(-0.3, Math.min(h - 0.7, m.z + vz));
    if (stuck || !this.#shut(nx, m.z, m.side)) m.x = nx;
    if (stuck || !this.#shut(m.x, nz, m.side)) m.z = nz;
  }
  #odds(a, b) { return KINDS[a].beats === b ? STRONG : KINDS[b].beats === a ? WEAK : 1; }
  /** How well somebody is covered against a blow from there: behind raised shields little gets through, from behind everything. */
  #guard(m, from) {
    const x = from.x - m.x, z = from.z - m.z, behind = x * m.fx + z * m.fz < 0 && m.foe !== from;
    if (behind) return 1.4;
    return m.group.order?.kind === 'hold' && m.still > 10 ? m.kind === 'spear' ? 0.62 : 0.85 : 1;
  }
  #loose(from, foe, p, blows, tower = false) {
    const d = far(from, foe), hit = this.rng() < p * (1 - d * 0.1) * this.#guard(foe, from);
    if (hit) blows.push([foe, 1, from]);
    this.arrows?.push({ step: this.step, tower, x0: from.x, z0: from.z, x1: foe.x + (hit ? 0 : (this.step % 5 - 2) * 0.1), z1: foe.z + (hit ? 0 : (this.step % 3 - 1) * 0.15), from: tower ? null : from });
  }
  #hit(m, hurt, from) {
    if (m.state !== FIT) return;
    m.life -= hurt; if (m.life > 0) return;
    const g = m.group; m.state = DOWN; m.foe = null; m.act = 'hurt'; m.since = this.step;
    const behind = (from.x - m.x) * m.fx + (from.z - m.z) * m.fz < 0;
    g.courage -= 1.6 / g.size * (behind ? 1.35 : 1) * (g.order?.kind === 'hold' ? 0.75 : 1) * (!g.side && this.#shelter(g) ? 0.85 : 1);
  }
  /** Near a tower or on the square defenders are braver. */
  #shelter(g) { return far(g.middle, this.field.square) < 2 || this.field.towers.some(t => far(g.middle, t) < 2); }
  #courage() {
    for (const g of this.groups) {
      if (!g.left || g.broken) continue;
      if (this.step % 10 === 0) {
        const quiet = !g.men.some(m => m.state === FIT && m.foe);
        g.courage = Math.min(1, g.courage + (!quiet ? 0 : g.order?.kind === 'back' && far(g.middle, g.place) < 1.2 ? 0.05 : 0.012));
        if (g.side && !this.raid && this.time > TIME_UP + LANDING) g.courage -= 0.03;
      }
      if (g.courage <= 0) {
        Object.assign(g, { broken: true, loot: false, work: 0, order: null });
        for (const o of this.groups) if (o.side === g.side && o !== g && !o.broken && far(o.middle, g.middle) < 5) o.courage -= 0.12;
      }
    }
  }
  #end() {
    // What is carried to a ship is theirs.
    for (const g of this.groups) if (g.loot && !g.broken && g.men.some(m => m.state === GONE)) { g.loot = false; g.house = null; g.home = true; this.loot++; }
    if (this.step % 5) return;
    const able = side => this.men.some(m => m.side === side && (m.state === FIT || m.state === ABOARD) && !m.group.broken);
    if (this.raid ? !able(1) : !able(1) || this.held >= HOLDING || !able(0)) { this.over = true; this.won = this.raid ? this.loot > 0 : able(1); }
    else if (this.time > 200) { this.over = true; this.won = this.loot > 0; } // nobody gets anywhere: they sail home
  }
  /** To the end, without looking. */
  finish() { while (!this.over) this.tick(); return this; }
  /** won: by the attackers. loot: the share of the spoils they got, 0 to 1. down: how many of each group. */
  get result() { return { won: this.won, loot: this.spoils ? this.loot / this.spoils : 0, down: this.groups.map(g => g.men.filter(m => m.state === DOWN).length), time: this.time, houses: this.hits.length }; }
}
const middleOf = list => ({ x: list.reduce((n, p) => n + p.x, 0) / list.length, z: list.reduce((n, p) => n + p.z, 0) / list.length });

/** How often the defenders win when the same battle is fought again with other luck: seeds from, from + 1, … */
export function oddsOf(setup, times, from = 1) { let won = 0; for (let i = 0; i < times; i++) if (!new Battle({ ...setup, seed: (from + i) * 7919 }).finish().won) won++; return won / times; }
