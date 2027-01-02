// A part of the player's kingdom, see game.js: everything that can be taken back until the night.
import { tx } from '../../language/lang.js';
import { Sea } from './sea.js';
import { TYPES, countOf, labelOf } from '../kingdom.js';

export class Undo extends Sea {
  _steps = []; // what undo() can take back: [{ kept, events, text }], the last one at the end
  _acting = false; // inside such a step

  // ---- taking things back: building, upgrading, destroying and moving, until something else happens
  keep(touched) {
    const { rank, wish, nextWishDay, done, goal, reign, cellar, tax, loan, works, needs } = this;
    return { ...super.keep(touched), own: { rank, wish, nextWishDay, done: [...done], goal, reign, cellar, tax, loan, works, needs } };
  }
  restore(kept) { super.restore(kept); Object.assign(this, kept.own); }
  /** text(result): what was done, or '' when nothing was. */
  _step(touched, work, text) {
    const kept = this.keep(touched), events = new Set(this._events);
    this._acting = true;
    let result; try { result = work(); } finally { this._acting = false; }
    const said = text(result);
    if (said) this._steps.push({ kept, events, text: said });
    return result;
  }
  place(type, x, y, turned) { return this._step([], () => super.place(type, x, y, turned), f => f && tx`Built ${countOf([f])}`); }
  placeMany(type, tiles) { return this._step([], () => super.placeMany(type, tiles), r => r.placed.length && tx`Built ${countOf(r.placed)}`); }
  upgrade(f, path) { return this._step([f], () => super.upgrade(f, path), ok => ok && tx`Upgraded ${countOf([f])}`); }
  raiseMany(figures) { return this._step(figures, () => super.raiseMany(figures), r => r.raised.length && tx`Upgraded ${countOf(r.raised)}`); }
  raiseTop(figures) { return this._step(figures, () => super.raiseTop(figures), r => r.raised.length && tx`Upgraded ${countOf(r.raised)}`); }
  staffFirst(f, on) { return this._step([f], () => super.staffFirst(f, on), ok => ok && (on ? tx`${labelOf(f.type)} gets workers first` : tx`${labelOf(f.type)} waits its turn for workers`)); }
  choose(f, path) { return this._step([f], () => super.choose(f, path), ok => ok && tx`Decided about ${countOf([f])}`); }
  beginStage(f) { return this._step([f], () => super.beginStage(f), ok => ok && tx`Began the next stage of ${countOf([f])}`); }
  destroy(f) { return this._step([], () => super.destroy(f), ok => ok && (TYPES[f.type].keepsake ? tx`Took back ${countOf([f])}` : TYPES[f.type].digs ? tx`Dug out ${countOf([f])}` : tx`Destroyed ${countOf([f])}`)); }
  move(f, x, y) {
    const { swap } = this.moveOffer(f, x, y), both = swap ? [f, swap] : [f];
    return this._step(both, () => {
      const { goal } = this, saver = both.find(o => goal?.x === o.x && goal.y === o.y);
      if (saver) this.goal = { ...goal, ...(saver === f ? { x, y } : { x: f.x, y: f.y }) }; // the savings go along
      const ok = super.move(f, x, y);
      if (!ok) this.goal = goal;
      return ok;
    }, ok => ok && (swap ? tx`Swapped ${countOf([f])} and ${countOf([swap])}` : tx`Moved ${countOf([f])}`));
  }
  /** What undo() would take back: null or { text, count }, count: how many steps there are. */
  get undoable() { const last = this._steps.at(-1); return last ? { text: last.text, count: this._steps.length } : null; }
  undo() {
    const step = this._steps.pop();
    if (!step) return false;
    this.restore(step.kept); this.recount();
    this._events = this._events.filter(e => step.events.has(e));
    return true;
  }
}
