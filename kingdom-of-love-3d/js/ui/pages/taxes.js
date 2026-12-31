// What the player sees of the taxes and the royal project: a page in "Your kingdom", and a part of the page of the royal wishes. No game logic.
import { RATES } from '../../rules/tax.js';
import { TYPES } from '../../rules/kingdom.js';
import { h, icon, cash, days, nameOf } from '../dom.js';
import { tx } from '../../language/lang.js';

/** When money below zero is back; back: see Game.taxes. */
const recovery = back => back === null ? 'The treasury is below zero, and nothing comes in just now.' : tx`Below zero, back in about ${days(back)}.`;

/** row, thumb, pageLink, orderButton: from ui.js. onProject(): pays for the royal project of this year. */
export function createTaxes({ row, thumb, pageLink, orderButton, onProject }) {
  const link = (game, nav) => {
    const t = game.taxes;
    return t && pageLink(nav, 'taxes', undefined, { mark: icon('coin'), name: 'Taxes', fact: t.back !== 0 ? recovery(t.back) : t.soon ? tx`About ${cash(t.bill)} on day ${t.due}` : tx`The next ones on day ${t.due}` });
  };
  function tabs(game) {
    const t = game.taxes;
    if (!t) return [];
    const rates = RATES.map(({ from, rate }, i) => {
      const to = RATES[i + 1]?.from;
      return row('coin', to ? from ? tx`From ${cash(from)} to ${cash(to)}` : tx`Up to ${cash(to)}` : tx`Above ${cash(from)}`, `${Math.round(rate * 100)}%`);
    });
    return [{ id: 'bill', label: 'The bill', render: () => [
      h('p', { class: 'describe' }, 'Every New Year your kingdom pays taxes on what it earned. What you spend makes no difference.'),
      h('dl', { class: 'facts' },
        row('coin', tx`Due on day ${t.due}`, tx`Around ${cash(t.bill)}`),
        row('sheaf', 'An average day', cash(Math.max(0, t.income)), 'With ships, deals and gifts'),
        t.last && row('check', 'Paid last time', cash(t.last.bill), tx`For ${days(t.last.days)} with ${cash(t.last.average)} a day`)),
      h('p', { class: 'hint' }, tx`The next bill is what it comes to if you go on earning ${cash(Math.max(0, game.moneyProduction))} a day.`),
      t.back !== 0 && h('p', { class: 'royal-said' }, recovery(t.back))] },
    { id: 'rates', label: 'Rates', render: () => [h('p', { class: 'describe' }, 'Of what an average day brings'), h('dl', { class: 'facts' }, rates),
      h('p', { class: 'hint' }, 'If you have too little, the treasury goes below zero. Then you cannot buy anything until it has recovered. All the rest goes on, and nobody leaves because of it.')] }];
  }
  /** The royal project of this year, for the page of the royal wishes. */
  function project(game) {
    const p = game.royalProject, next = p && h('p', { class: 'hint' }, tx`The next one can begin on day ${p.next}.`);
    if (!p) return null;
    return h('ul', { class: 'royal-wishes' }, h('li', { class: 'royal-wish' }, p.done ? [h('p', { class: 'royal-said' }, icon('check'), 'Finished for this year.'), next] : [
      h('b', {}, nameOf(p.type)), h('p', { class: 'royal-gift' }, thumb(p.type), h('span', {}, TYPES[p.type].describe())),
      h('p', {}, 'Once a year your kingdom can afford something grand. It is a keepsake that you can get in no other way.'),
      p.reason && h('p', { class: 'why' }, p.reason), orderButton('royal-project', tx`Build it for ${cash(p.cost)}`, onProject, { cls: 'btn-rose', disabled: Boolean(p.reason) })]));
  }
  /** Under the numbers on the board while money is below zero, else ''. */
  const owed = game => game.taxes?.back !== 0 && game.taxes ? recovery(game.taxes.back) : '';
  return { link, tabs, project, owed };
}
