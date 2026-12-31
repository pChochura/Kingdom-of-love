// The world and what every kingdom in it can do, the player's and the rivals': pure state, no rendering. Ported from the libGDX original, then extended
// with ranks, moods, neighbourhoods and wishes. RULES.md explains the differences.
// It is one class in parts, each built on the one before: base, work, reach, day, building, forecast in kingdom/, and the rest here. They ask each other through `this`;
// a name that begins with _ is for these parts only. Everybody else imports from this file.
import { tx } from '../language/lang.js';
import { SOLDIER_COST } from './kingdom/balance.js';
import { Forecast } from './kingdom/forecast.js';
import { SPRAY, TYPES, alive, spanOf, tileKey, took, within } from './kingdom/types.js';
import { landAt } from './land/lands.js';
import { EFFECTS } from './weather.js';
export { LANDS, ISLANDS, landAt, shoreSides } from './land/lands.js';
export { signed, num, dec, signedCash, signedLove, lack } from './kingdom/numbers.js';
export { DRAIN, CROWD, ROOMY, MOST_EACH, COLD, LASTING, FADE, FADES, fading, missingOf, MOST_CHEER, SEASON_DAYS, SEASONS, DIFFICULTIES, RANKS, MOODS, WORTH, SOLDIER_COST, SOLDIER_UPKEEP, VARIETY, STEP, variety, COMFORTS, WEDDING, VOYAGES, SETTLE_COST, CHORES, MOST_FIGURES } from './kingdom/balance.js';
export { SIZE, spanOf, canTurn, tilesOf, middleOf, edgeOf, near, VIEW, woodQuality, isTree, isPlant, isAncient, isGreen, granaryGives, TYPES } from './kingdom/types.js';
export { OLD_ROOM, oldRoom, goodRoom, BUILDABLE, roomIn, hasDoor, placesFor, isSea, freezes, canMove, atShore, goodBuild, suits, soilAt, soilSuits, goodGround, labelOf, laid, kindOf, perkOf, GOODS, FOREIGN, ALL_GOODS, SEA_GOODS, WATER, countOf, glance } from './kingdom/kinds.js';
export { DEEDS } from './kingdom/goals.js';

/** A town and everything in it. The player's Game and every rival are kingdoms. */
export class Kingdom extends Forecast {
  // ---- soldiers
  get soldierRoom() { return this.figures.reduce((n, f) => n + (TYPES[f.type].room?.(f) ?? 0), 0); }
  /** Barracks can be lost, and people too: soldiers without a bed go home. */
  billet() { this.soldiers = Math.min(this.soldiers, Math.max(this.away, Math.min(this.soldierRoom, this.population))); }
  /** What training n people costs, and why it cannot be done. */
  trainOffer(n) {
    const cost = n * SOLDIER_COST, room = this.soldierRoom - this.soldiers, people = this.population - this.soldiers;
    const reason = !Number.isInteger(n) || n < 1 ? 'Choose how many.' : !this.unlocked('Barracks') ? 'There are no soldiers here.' : !this.soldierRoom ? 'You need barracks.'
      : room < n ? room > 0 ? tx`There is room for ${room} more.` : 'The barracks are full.' : people < n ? 'You do not have that many people.'
      : this.money < cost ? tx`You need $${Math.ceil(cost - this.money)} more.` : '';
    return { cost, reason };
  }
  /** As many as there are beds, people and money for. */
  get mostToTrain() { return Math.max(0, Math.min(this.soldierRoom - this.soldiers, this.population - this.soldiers, Math.floor(this.money / SOLDIER_COST))); }
  train(n) {
    const { cost, reason } = this.trainOffer(n);
    if (reason) return false;
    this.money -= cost; this.soldiers += n; this.settle();
    return true;
  }
  /** Soldiers go home, except those who are away. */
  dismiss(n) {
    if (!Number.isInteger(n) || n < 1 || n > this.soldiers - this.away) return false;
    this.soldiers -= n; this.settle();
    return true;
  }
  /** Soldiers at home, towers and walls. */
  defenceOf(landName) { return Math.max(0, this.soldiers - this.away) * (this.figures.some(f => f.type === 'Barracks' && f.level > 2) ? 1.5 : 1) + this.wallsOf(landName); }
  /** Towers and walls of a land. */
  wallsOf(landName) {
    let sum = 0;
    for (const f of this.figures) if (TYPES[f.type].defence && landAt(f.x, f.y).name === landName) TYPES[f.type].defence(this, f, (o, n) => { sum += n; });
    return sum;
  }

  // ---- growing
  /** A nursery or farm grows one plant within its reach, or tends to one when there is no room. */
  sow(f) {
    const { every, type, tends, tend } = TYPES[f.type].sows, r = TYPES[f.type].reach(f);
    if ((this.day + f.x + f.y) % every(f) || this.seasonOf(f).id === 'winter' && !took(f, 'glass') || this.random() > this.filled(f)) return [];
    const out = [], land = landAt(f.x, f.y), [w, h] = spanOf(f);
    for (let n = this.seasonOf(f).id === 'spring' ? 2 : 1; n > 0; n--) {
      const free = [];
      for (let y = f.y - r; y < f.y + h + r; y++) for (let x = f.x - r; x < f.x + w + r; x++)
        if (landAt(x, y) === land && !this.shut(x, y) && !this.figureAt(x, y) && this.isAvailable(x, y)) free.push([x, y]);
      if (free.length) {
        const [x, y] = free[Math.floor(this.random() * free.length)], p = { type: type(f), x, y, level: 1, grown: true };
        p.life = this.maxLife(p); this.figures.push(p); out.push(p);
      } else {
        const p = this.around(f, r).filter(tends).sort((a, b) => a.level - b.level || a.life - b.life).find(p => tend(this, f, p));
        if (p) out.push(p);
      }
    }
    return out;
  }
  wear(f, amount) { const max = this.maxLife(f); f.life = Math.min(max, Math.max(0, Math.round((Math.min(f.life, max) - amount) * 10) / 10)); }
  /** How tall wheat grows where it stands: { level, mill: the level of the best one, 0 without any, pond: the level of the best water, seed: 1 when a good farm helps, sprayed: whether its best water is a sprinkler }. */
  fieldOf(f) { return this.batch(() => this.#fieldOf(f)); }
  #fieldOf(f) {
    const { mill, farms } = this.once('fields', () => ({ mill: Math.max(0, ...this.figures.filter(o => o.type === 'Mill').map(o => o.level)), farms: this.figures.filter(o => o.type === 'Farm' && o.level > 2) }));
    const pond = this._waters().at.get(tileKey(f.x, f.y))?.pond ?? 0, seed = farms.some(o => within(o, f, TYPES.Farm.reach(o))) ? 1 : 0;
    const sprayed = pond === 1 && this.figures.some(o => o.type === 'Sprinkler' && this.sprays(o) && within(o, f, SPRAY));
    return { level: Math.min(TYPES.Wheat.cost.length, Math.min(Math.max(1, mill), 1 + pond) + seed), mill, pond, seed, sprayed };
  }
  /** Lives a plant loses to the weather of the day, besides growing old: thirst where no water is, soaking beside water, gales for young plants without a wall near. */
  #harm(f, dry) {
    const w = this.weatherHere(f), e = EFFECTS[w.id];
    if (!e || !w.k) return 0;
    const k = w.k * this.shield;
    let loss = dry && e.thirst ? e.thirst * k : 0;
    if (e.soak && this.canalMask(f.x, f.y)) loss += e.soak * k;
    if (e.gale && f.level < 4 && !this.around(f, 2).some(o => o.type === 'Wall' || o.type === 'Watchtower')) loss += e.gale * k;
    return loss;
  }
  /** One night of ageing and harvesting. helped: extra lives from people doing chores. Returns the wheat that grew or shrank.
   *  told: a Map to fill with what takes life from each plant: { loss: lives a night, by: the mills and sawmills, healed: by water }. */
  age(helped = new Map(), told = new Map()) {
    const grown = new Set();
    this.batch(() => {
      const { at } = this._waters();
      // Levels change what waters and shades nothing, so one look at the water is enough for the night.
      for (const f of this.figures) {
        const t = TYPES[f.type], water = t.maxLife && at.get(tileKey(f.x, f.y));
        if (t.selfGrows && this.seasonOf(f).id !== 'winter') {
          const { level } = this.fieldOf(f);
          if (level !== f.level) { f.level = level; grown.add(f); }
        }
        if (t.maxLife && !t.perennial) {
          const dry = !(helped.has(f) || this.watered(f)), loss = (dry ? 0.2 : 0) + this.#harm(f, dry) - (water?.heals ? 1 : 0) - (helped.get(f) ?? 0);
          this.wear(f, loss); told.set(f, { loss, by: [], healed: Boolean(water?.heals) });
        }
      }
      for (const f of this.figures) if (TYPES[f.type].harvests && !this.deserted(f) && !took(f, f.type === 'Mill' ? 'sow' : 'care')) {
        const weakest = this.uses(f).filter(p => TYPES[f.type].harvests(p) && alive(p)).sort((a, b) => a.life - b.life)[0];
        if (weakest) { this.wear(weakest, 1); const w = told.get(weakest); if (w) { w.loss++; w.by.push(f); } }
      }
    });
    return grown;
  }
  /** One night for everything that grows. Returns the figures whose look changed. */
  growPlants(helped) {
    const grown = this.age(helped);
    for (const f of this.figures.filter(f => TYPES[f.type].sows)) for (const p of this.sow(f)) grown.add(p);
    return [...grown];
  }
  /** Takes away plants that ran out of life, and returns them. */
  clearDead() {
    const died = this.figures.filter(f => TYPES[f.type].maxLife && !alive(f));
    if (died.length) this.figures = this.figures.filter(f => alive(f) || !TYPES[f.type].maxLife);
    return died;
  }
}
