// A part of the player's kingdom, see game.js: what people without a job do, the love of tonight, and gardeners.
import { Guests } from './guests.js';
import { cheerOf } from './shared.js';
import { CHORES, MOST_CHEER, TYPES, fading } from '../kingdom.js';
import { SINKS } from '../needs.js';

const FIELDWORK = ['Mill', 'Farm', 'Apiary', 'Vineyard'];

export class Chores extends Guests {
  // ---- chores
  setChorePriority(list) {
    if (!Array.isArray(list) || list.length !== Object.keys(CHORES).length || !Object.keys(CHORES).every(k => list.includes(k))) return false;
    this.chorePriority = [...list];
    return true;
  }
  /** What the coming night does to love: never more than fading() allows is lost, and people who fix up homes give some back. The guests of a wedding night count. Wishes and visitors come on top. */
  get loveTonight() { return this.batch(() => this._held(this.loveDrift, this.ceiling)); }
  /** The same without the ceiling: whether people cost more love than the town gives. */
  get loveDrift() { return this.batch(() => this._loveWith(this.wedding) + cheerOf(this.plannedChores())); }
  /** What becomes of a change of love under a ceiling: it stops there, and what is above sinks to it slowly. */
  _held(change, ceiling) { const room = ceiling - this.love; return room < 0 ? Math.min(change, Math.max(-SINKS, room)) : Math.min(change, room); }
  _loveWith(wedding) { const guests = wedding?.today ? wedding.love : 0; return fading(this.loveProduction - guests, this.drain + guests); }
  /** What people without a job will do in the coming night: [{ kind, figure }]. Every five of them do one thing, the first kinds on the list first. */
  plannedChores() {
    return this.batch(() => {
      let hands = Math.floor(this.idle / 5);
      const out = [], taken = new Set(), of = test => this.figures.filter(f => !taken.has(f) && test(f));
      const byLife = (a, b) => a.life - b.life, byMoney = list => list.map(f => [f, this.production(f).money]).filter(([, m]) => m > 0).sort((a, b) => b[1] - a[1]).map(([f]) => f);
      const find = {
        water: () => of(f => TYPES[f.type].maxLife && !this.watered(f)).sort(byLife),
        tend: () => of(f => TYPES[f.type].maxLife && f.life <= 3).sort(byLife),
        harvest: () => byMoney(of(f => FIELDWORK.includes(f.type))),
        haul: () => byMoney(of(f => TYPES[f.type].good && !FIELDWORK.includes(f.type))),
        repair: () => { let cheer = 0; return of(f => f.type === 'House').sort((a, b) => b.level - a.level).filter(f => cheer < MOST_CHEER && (cheer += f.level / 5)); }, // the others find something else to do
      };
      for (const kind of this.chorePriority) {
        if (!hands) break;
        for (const figure of find[kind]().slice(0, hands)) { out.push({ kind, figure }); taken.add(figure); hands--; }
      }
      return out;
    });
  }

  // ---- gardeners
  setReplant(on) { this.replant = Boolean(on); }
  /** Puts back plants that withered and that the player had planted, at the usual price. A plant that is put back cheers nobody up: withering must not pay. */
  _putBack(died) {
    const { money, love } = this;
    let n = 0;
    for (const f of died) if (!f.grown && !this.refusal(f.type, f.x, f.y)) { this.put(f.type, f.x, f.y); n++; }
    this.love = love;
    return { n, cost: money - this.money };
  }
}
