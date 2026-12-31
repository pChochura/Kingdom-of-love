// The pages of the reign: royal wishes and keepsakes in "Your kingdom", the wish of this year on the Goals page, and when a long journey ends. No game logic.
import { KEEPSAKES } from '../../rules/reign.js';
import { h, icon, button, num, days, nameOf } from '../dom.js';
import { tx, tr } from '../../language/lang.js';

const HOUR = 3600 * 1000;

/** thumb, meter, pageLink, orderButton: from ui.js. project(game): the royal project of this year, see pages/taxes.js. onWish(id): chooses one of the wishes, or null for none. onPlace(type): goes on to place a keepsake. */
export function createReign({ thumb, meter, pageLink, orderButton, project, onWish, onPlace }) {
  const amount = (w, n) => num(n) + w.unit;
  const progress = w => tx`${amount(w, w.have)} of ${amount(w, w.target)}`;
  const bar = w => { const m = meter('meter-leaf', w.name); m.set(w.have / w.target, progress(w)); return h('div', { class: 'wish-row' }, m.el, h('span', {}, progress(w))); };
  const gift = w => h('p', { class: 'royal-gift' }, thumb(w.gift), h('span', {}, 'Keepsake: ', h('b', {}, nameOf(w.gift))));
  const item = (w, ...more) => h('li', { class: 'royal-wish' }, h('b', {}, w.name), h('p', {}, w.text), more);

  /** What the entry in "Your kingdom" says, and whether something waits to be chosen. */
  const factOf = r => r.wish ? r.wish.state === 'granted' ? tx`${r.wish.name}: granted` : r.wish.state === 'missed' ? tx`New ones come on day ${r.next}` : tx`${r.wish.name}: ${progress(r.wish)}` : r.waits ? 'Choose one for this year' : r.offer.some(o => !o.reason) ? 'None this year' : tx`New ones come on day ${r.next}`;
  const link = (game, nav) => { const r = game.royal; return r && pageLink(nav, 'royal', undefined, { mark: icon('crown'), name: 'Royal wishes', fact: factOf(r), calls: r.waits }); };
  /** The wish of this year for the board: { name, fact }, or null while there are none. */
  const onBoard = game => { const r = game.royal; return r && { name: r.wish ? 'Royal wish of this year' : 'Royal wishes', fact: factOf(r) }; };
  const calls = game => Boolean(game.royal?.waits);

  function thisYear(r) {
    const { wish, offer } = r, news = h('p', { class: 'hint' }, tx`New wishes come with spring, on day ${r.next}.`);
    if (!wish) return [
      h('p', { class: 'describe' }, 'Every year you may choose one royal wish. When it is granted, you get a keepsake for your town. Nothing is lost when it is not.'),
      h('ul', { class: 'royal-wishes' }, offer.map(o => item(o, h('div', { class: 'item-foot' }, gift(o), !o.reason && orderButton(`royal-${o.id}`, 'Choose this one', () => onWish(o.id), { cls: 'btn-rose' })), o.reason && h('p', { class: 'why' }, o.reason)))),
      r.waits ? h('div', { class: 'royal-none' }, orderButton('royal-none', 'None this year', () => onWish(null), { cls: 'btn-plain' })) : news];
    const state = { open: [bar(wish), gift(wish), h('p', { class: 'hint' }, r.left === 1 ? 'This is the last night of the year.' : tx`${days(r.left)} of the year left.`), wish.fresh && orderButton('royal-back', 'Choose another one', () => onWish(null), { cls: 'btn-plain' })],
      granted: [h('p', { class: 'royal-said' }, icon('check'), 'Granted! Your keepsake is yours to place.'), news], missed: [h('p', { class: 'royal-said' }, 'Not this year, and that is all right.'), news] }[wish.state];
    return h('ul', { class: 'royal-wishes' }, item(wish, state));
  }
  /** Every keepsake the player was given, and the way to place those that wait. */
  function keepsakes(game) {
    const own = KEEPSAKES.map(type => ({ type, n: game.reign.keepsakes[type] ?? 0, waits: game.waiting(type) })).filter(k => k.n);
    return own.length > 0 && h('ul', { class: 'keepsakes' }, own.map(({ type, n, waits }) => h('li', {}, thumb(type), h('b', {}, nameOf(type), n > 1 && ` ×${n}`),
      waits ? button('btn-small btn-wood', 'Place it', () => onPlace(type), null, { 'data-k': `place-${type}` }) : h('span', { class: 'hint' }, 'In your town'))));
  }
  const tabs = game => {
    const r = game.royal;
    if (!r) return [];
    const grand = project(game), own = keepsakes(game);
    return [{ id: 'wish', label: 'This year', calls: r.waits, render: () => thisYear(r) }, grand && { id: 'project', label: 'Royal project', render: () => grand }, own && { id: 'keepsakes', label: 'Keepsakes', render: () => own }];
  };

  /** The wish of this year among the goals. */
  function goal(game) {
    const w = game.royal?.wish;
    return w && w.state !== 'missed' && h('ul', { class: 'royal-wishes royal-goal' }, h('li', { class: 'royal-wish' }, h('p', { class: 'royal-kicker' }, icon('crown'), 'Royal wish of this year'), h('b', {}, w.name), h('p', {}, w.text), w.state === 'granted' ? h('p', { class: 'royal-said' }, icon('check'), 'Granted') : bar(w)));
  }

  /** When the ship of a long journey is back: whichever comes first. */
  function journeyBack(game, v) {
    const nights = Math.max(1, v.until - game.day), left = v.left - Math.max(0, Date.now() - (v.seen ?? Date.now())), hours = Math.ceil(left / HOUR);
    return left <= 0 ? 'The ship is in sight: it is home by tomorrow.' : `${nights === 1 ? tr('Back tomorrow') : tx`Back in ${nights} days`}${hours <= 1 ? tr(', or within the hour') : tx`, or in ${hours} hours of real time`}.`;
  }
  return { link, onBoard, calls, tabs, goal, journeyBack };
}
