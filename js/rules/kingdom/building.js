// A part of every kingdom, see kingdom.js: prices, building, upgrading, moving and taking away, one figure or many at once.
import { tx } from '../../language/lang.js';
import { WORTH } from './balance.js';
import { Day } from './day.js';
import { canMove, freezes, isSea, labelOf, laid, perkOf } from './kinds.js';
import { lack, nice, paidBack } from './numbers.js';
import { DEARER, ROAD_COST, TYPES, canTurn, isTree, seaAt } from './types.js';
import { LANDS, TILES, landAt } from '../land/lands.js';
import { STAGE_DAYS } from '../mega.js';

export class Building extends Day {
  // ---- building
  countsForPrice(f) { return !f.grown; }
  /** What the next copy costs; without a tile on the land of the map. Plants that came by themselves do not count. On a tile with an old road a better one costs only the difference. */
  price(type, x, y) {
    const { cost, lays } = TYPES[type];
    if (lays) { const there = this.figureAt(x, y); return cost[0] - (there?.type === 'Road' ? ROAD_COST[there.level - 1] : 0); }
    return x === undefined && isSea(type) ? this.cheapest(type) : this.priceOn(type, x === undefined ? null : seaAt(x, y));
  }
  /** What the next copy costs on an island of the open sea, or with null on the land of the map. Each of these islands counts for itself, and the land of the map together. without: a figure that does not count. */
  priceOn(type, land, without) {
    const { cost, dearer = DEARER } = TYPES[type];
    return nice(cost[0] * dearer ** this.figures.reduce((n, f) => n + (f.type === type && f !== without && this.countsForPrice(f) && seaAt(f.x, f.y) === land), 0));
  }
  /** Where the next copy could stand, and what it costs there: [{ land, price }], land: null for the land of the map. At least one. */
  prices(type) {
    const { lays, land: kind, unique } = TYPES[type], all = [];
    if (lays) return [{ land: null, price: this.price(type) }];
    if (!isSea(type)) all.push(null);
    for (const l of LANDS) if (l.shape && this.isOpen(l) && (!kind || kind === l.kind) && !freezes(type, l) && !(unique && this.figures.some(f => f.type === type && landAt(f.x, f.y) === l))) all.push(l);
    return (all.length ? all : [null]).map(land => ({ land, price: this.priceOn(type, land) }));
  }
  /** The least the next copy costs anywhere. */
  cheapest(type) { return Math.min(...this.prices(type).map(p => p.price)); }
  hasRoomFor(type) { return LANDS.some(l => TILES.get(l).some(([x, y]) => this.canPlace(x, y, type) || canTurn(type) && this.canPlace(x, y, type, true))); }
  /** Why the player cannot build this here now; '' when it can be built. */
  refusal(type, x, y, turned) {
    return TYPES[type].fixed || !this.unlocked(type) ? 'You cannot build this yet.' : this.obstacle(type, x, y, turned) || lack(this.money, this.price(type, x, y));
  }
  // put, raise and remove do one thing without a look at the kingdom afterwards; whoever calls them ends with settle().
  put(type, x, y, turned) {
    const t = TYPES[type], cost = this.price(type, x, y), all = this._allUnder({ type, x, y, turned }), [gone] = all, over = gone?.type === 'Road', f = { ...laid(type), x, y, ...(turned && canTurn(type) && { turned: true }), ...(t.stages && { stage: 0, days: 0 }), paid: cost + (over ? gone.paid ?? 0 : 0) };
    for (const o of all) this.figures.splice(this.figures.indexOf(o), 1);
    if (t.maxLife) f.life = t.maxLife(f);
    if (t.project) { const looks = new Set(this.figures.filter(o => o.type === type).map(o => o.look ?? 0)); let look = 0; while (looks.has(look)) look++; if (look) f.look = look; } // every copy in other colours
    this.money -= cost; if (!over) this.addLove(t.love); // the old road was a joy already
    this.figures.push(f);
    return f;
  }
  place(type, x, y, turned) {
    if (this.refusal(type, x, y, turned)) return null;
    const f = this.put(type, x, y, turned);
    this.settle();
    return f;
  }

  #upgradeCost(f) {
    const plans = this.figures.some(o => o.type === 'Library' && o.level > 7) ? 0.05 : 0, masters = this.landmark('Guildhall', f)?.level > 3 ? 0.1 : 0;
    return nice(TYPES[f.type].cost[f.level] * (1 - plans - masters - this.extras.upgrades));
  }
  /** What the next level costs, and what stands in the way of it besides money: { cost, reason }; without cost when there is no next level. */
  #nextLevel(f) {
    const t = TYPES[f.type];
    if (t.noLevels) return { reason: 'This cannot be upgraded.' };
    if (t.selfGrows) return { reason: 'Wheat grows by itself where pond water reaches it.' };
    if (t.cost[f.level] === undefined) return { reason: 'Already at its highest level.' };
    return { cost: this.#upgradeCost(f), reason: t.gate && f.level >= t.gate(this, f) ? t.gateHint : this.heldBack(f.type, f.level + 1) };
  }
  /**
   * { ok, cost, reason, before, after, perk, gain, payback, worth }; without cost, after and the rest when there is no next level.
   * gain: what the whole kingdom gains a day { money, love, people }, neighbours too. payback: days until the money alone is back, or null.
   * worth: the same with love and people counted by WORTH.
   */
  upgradeInfo(f) {
    const t = TYPES[f.type], snap = () => ({ ...this.production(f), capacity: this.capacity(f), jobs: this.jobsOf(f), text: t.describe(f) });
    const before = snap(), none = { perk: '', gain: null, payback: null, worth: null };
    const { cost, reason: held } = this.#nextLevel(f);
    if (cost === undefined) return { ok: false, reason: held, before, ...none };
    f.level++; const after = this._fresh(snap); f.level--;
    const reason = held || lack(this.money, cost);
    const g = this; let gain;
    return {
      ok: !reason, cost, reason, poor: !held && Boolean(reason), before, after, perk: perkOf(f.type, f.level + 1, f.path, this.choosing),
      // Counted only when asked for: it takes two looks at the whole kingdom.
      get gain() {
        if (gain) return gain;
        const a = g._sum(); f.level++; const b = g._sum(); f.level--;
        return gain = { money: b.money - a.money, love: b.love - a.love, people: after.capacity - before.capacity };
      },
      get payback() { return paidBack(cost, this.gain.money); },
      get worth() { const days = cost / (this.gain.money + this.gain.love * WORTH.love + this.gain.people * WORTH.person); return days > 0 && days < 1000 ? days : null; },
    };
  }
  /**
   * What a building can become when it reaches level 4, or still can when it never chose: [{ id, name, text, money, love }]; null when there is nothing to choose.
   * money, love: what the whole kingdom gains a day compared with now.
   */
  choices(f) {
    const { paths } = TYPES[f.type], { level } = f;
    if (!paths || !this.choosing || f.path || level < 3) return null;
    const now = this._sum();
    try {
      f.level = Math.max(4, level);
      return paths.map(p => { f.path = p.id; const then = this._sum(); return { ...p, money: then.money - now.money, love: then.love - now.love }; });
    } finally { f.level = level; delete f.path; }
  }
  /** Chooses for good what a building of level 4 or more is. */
  choose(f, path) {
    if (!this.choosing || f.level < 4 || f.path || !TYPES[f.type].paths?.some(p => p.id === path)) return false;
    f.path = path; this.settle();
    return true;
  }
  /** room: for how many more people it makes room. */
  raise(f, cost, room = 0) {
    const share = f.life / this.maxLife(f);
    this.money -= cost; f.paid = (f.paid ?? 0) + cost;
    this.addLove(room);
    f.level++;
    if (TYPES[f.type].maxLife) f.life = Math.ceil(share * this.maxLife(f));
  }
  /** path: what it becomes when this takes it to level 4; it can also be chosen later. */
  upgrade(f, path) {
    const info = this.upgradeInfo(f);
    if (!info.ok || path && (!this.choosing || f.level !== 3 || !TYPES[f.type].paths?.some(p => p.id === path))) return false;
    this.raise(f, info.cost, info.after.capacity - info.before.capacity);
    if (path) f.path = path;
    this.settle();
    return true;
  }

  // ---- building in stages, see mega.js
  /** What the next stage of a building site costs: null when there is none or the present one still goes on, else { stage, cost, reason }. */
  stageOffer(f) {
    const { stages, cost: [cost] } = TYPES[f.type];
    return f.stage === undefined || f.days < STAGE_DAYS || f.stage + 1 >= stages ? null : { stage: f.stage + 1, cost, reason: lack(this.money, cost) };
  }
  /** Pays for the next stage, and it begins. */
  beginStage(f) {
    const o = this.stageOffer(f);
    if (!o || o.reason || !this.figures.includes(f)) return false;
    this.money -= o.cost; f.paid += o.cost; f.stage = o.stage; f.days = 0;
    this.settle();
    return true;
  }

  /** What destroying gives back; null when it cannot be destroyed. Half of what was really paid for this one, so neither rising prices nor free plants make money. */
  /** The player's word on who gets workers first when there are too few. */
  staffFirst(f, on) {
    if (!this.jobsOf(f)) return false;
    if (on) f.first = true; else delete f.first;
    this.settle();
    return true;
  }
  destroyInfo(f) {
    const t = TYPES[f.type];
    if (t.fixed && !t.digs) return null;
    if (f.grown) return { money: Math.floor((f.paid ?? 0) / 2), love: 0, capacity: 0 };
    if (t.ships && t.ships[f.level - 1] > this.freeShips) return null; // its ships are needed
    return { money: Math.floor((f.paid ?? 0) / 2), love: -t.love - Math.max(0, this.capacity(f) - (t.cap?.[0] ?? 0)), capacity: -this.capacity(f) };
  }
  remove(f, back) {
    this.money += back.money; this.addLove(back.love);
    this.figures.splice(this.figures.indexOf(f), 1);
    const { on } = TYPES[f.type]; if (on) this.figures.push({ type: on, x: f.x, y: f.y, level: 1 });
  }
  destroy(f) {
    const back = this.destroyInfo(f);
    if (!back) return false;
    this.remove(f, back); this.settle();
    return true;
  }

  // ---- moving
  /** A twentieth of what it takes to build one like it. */
  #moveFee(f) {
    const t = TYPES[f.type];
    return t.keepsake ? 0 : Math.max(5, nice((f.type === 'Road' ? ROAD_COST[f.level - 1] : t.cost.slice(0, f.level).reduce((a, b) => a + b, 0)) / 20));
  }
  /** What a figure costs more where it goes, when prices there count for themselves: nobody builds cheaply on a new island to carry it home. */
  #moreThere(f, x, y) {
    const from = seaAt(f.x, f.y), to = seaAt(x, y);
    return from === to || TYPES[f.type].keepsake || !this.countsForPrice(f) ? 0 : Math.max(0, this.priceOn(f.type, to) - this.priceOn(f.type, from, f));
  }
  /**
   * { cost, reason, swap } for moving a figure as it is. swap: what stands there and would take its place, or null.
   * A swap costs what it would by hand over a free tile: the cheaper one moves twice, the other one once.
   */
  moveOffer(f, x, y) {
    const there = this._under(f.type, x, y), swap = there && there !== f && !there.grown ? there : null, fee = this.#moveFee(f), other = swap ? this.#moveFee(swap) : 0;
    const cost = (swap ? fee + other + Math.min(fee, other) + this.#moreThere(swap, f.x, f.y) : fee) + this.#moreThere(f, x, y), fixed = [f, swap].find(o => o && !canMove(o.type));
    const held = !this.figures.includes(f) ? 'It is gone.' : fixed ? tx`The ${labelOf(fixed.type).toLowerCase()} cannot move.` : f.x === x && f.y === y ? 'It already stands here.'
      : swap && swap.type === f.type && swap.level === f.level && swap.path === f.path ? 'Both are the same, so a swap would change nothing.'
      : this.trial(() => {
        this.figures = this.figures.filter(o => o !== f && o !== swap);
        const back = !this.obstacle(f.type, x, y) && swap && this.obstacle(swap.type, f.x, f.y);
        return back ? tx`${labelOf(swap.type)} cannot go to the other place. ${back}` : this.obstacle(f.type, x, y);
      }), reason = held || lack(this.money, cost);
    return { cost, reason, poor: !held && Boolean(reason), swap };
  }
  move(f, x, y) {
    const { cost, reason, swap } = this.moveOffer(f, x, y), grown = this._under(f.type, x, y);
    if (reason) return false;
    for (const [o, i, j] of swap ? [[f, x, y], [swap, f.x, f.y]] : [[f, x, y]]) { const more = this.#moreThere(o, i, j); if (more) o.paid = (o.paid ?? 0) + more; }
    this.money -= cost;
    if (swap) { swap.x = f.x; swap.y = f.y; }
    f.x = x; f.y = y;
    this.figures = this.figures.filter(o => swap || o !== grown); // a new list, so that nobody goes on with the old places
    this.settle();
    return true;
  }

  // ---- many at once, and what that would bring
  /** What an action may change; touched: the figures whose own values change. restore() puts it all back, with the same figures. */
  keep(touched = []) {
    const kept = { figures: this.figures, money: this.money, love: this.love, soldiers: this.soldiers, was: touched.map(f => [f, { ...f }]) };
    this.figures = [...this.figures];
    return kept;
  }
  restore({ figures, money, love, soldiers, was }) {
    this.figures = figures; this.money = money; this.love = love; this.soldiers = soldiers; this._index = null;
    for (const [f, values] of was) { for (const k in f) delete f[k]; Object.assign(f, values); }
  }
  /** Does something for real, returns what came of it, and takes it back. */
  trial(work, touched) {
    const memo = this._memo, kept = this.keep(touched);
    this._memo = null;
    try { return work(); } finally { this.restore(kept); this._memo = memo; }
  }
  #buildAll(type, tiles) {
    const placed = [], seen = tiles.map(({ x, y, turned }) => {
      const price = this.price(type, x, y), reason = this.refusal(type, x, y, turned);
      if (!reason) placed.push(this.put(type, x, y, turned));
      return { x, y, ...(turned && { turned }), ok: !reason, price, reason };
    });
    return { placed, cost: seen.reduce((s, t) => t.ok ? s + t.price : s, 0), tiles: seen };
  }
  /** What building on these tiles, one after the other, would come to; a large building on { x, y, turned? }: { type, cost, count, tiles: [{ x, y, ok, price, reason }], reason }. */
  planMany(type, tiles) {
    const { placed, cost, tiles: seen } = this.trial(() => this.#buildAll(type, tiles));
    return { type, cost, count: placed.length, tiles: seen, reason: seen.find(t => !t.ok)?.reason ?? '' };
  }
  placeMany(type, tiles) {
    const { placed, cost } = this.#buildAll(type, tiles);
    if (placed.length) this.settle();
    return { placed, cost };
  }
  /**
   * What raising these trees by one level each, in this order, would come to: { cost, count, able, total, highest, held, trees: [{ figure, ok, price, reason }] }.
   * able: how many could go up if money were no matter, total: what those cost. highest, held: how many cannot, as they are at the top or lack a forester.
   */
  planRaise(figures) {
    const own = new Set(this.figures), plan = { cost: 0, count: 0, able: 0, total: 0, highest: 0, held: 0 };
    plan.trees = this.batch(() => [...new Set(figures)].filter(f => own.has(f) && isTree(f)).map(f => {
      const { cost: price, reason: held } = this.#nextLevel(f), reason = held || lack(this.money - plan.cost, price);
      if (held) plan[price === undefined ? 'highest' : 'held']++; else { plan.able++; plan.total += price; }
      if (!reason) { plan.count++; plan.cost += price; }
      return { figure: f, ok: !reason, price, reason };
    }));
    return plan;
  }
  /** Raises those of the trees that can go up, as far as the money reaches: { raised, cost, left }, left: how many it did not reach. */
  raiseMany(figures) {
    const { trees, cost, count, able } = this.planRaise(figures), done = trees.filter(t => t.ok);
    for (const t of done) this.raise(t.figure, t.price);
    if (count) this.settle();
    return { raised: done.map(t => t.figure), cost, left: able - count };
  }
  /** The same trees as far up as they can go, the lowest first, until the money is used up: { steps: [{ figure, price }], raised, cost, left }, left: how many the money stopped on their way. */
  planTop(figures) {
    const own = new Set(this.figures), trees = [...new Set(figures)].filter(f => own.has(f) && isTree(f)), levels = trees.map(f => f.level), steps = [];
    let cost = 0, left = 0;
    try {
      this.batch(() => {
        for (let level = 1; level < Math.max(...trees.map(f => TYPES[f.type].cost.length), 0); level++) for (const f of trees) if (f.level === level) {
          const { cost: price, reason } = this.#nextLevel(f);
          if (price === undefined || reason) continue;
          if (lack(this.money - cost, price)) { left++; continue; }
          steps.push({ figure: f, price }); cost += price; f.level++;
        }
      });
    } finally { trees.forEach((f, i) => { f.level = levels[i]; }); } // only a look ahead
    return { steps, raised: [...new Set(steps.map(s => s.figure))], cost, left };
  }
  /** Does it: { raised, cost, left }. */
  raiseTop(figures) {
    const { steps, raised, cost, left } = this.planTop(figures);
    for (const s of steps) this.raise(s.figure, s.price);
    if (steps.length) this.settle();
    return { raised, cost, left };
  }
}
