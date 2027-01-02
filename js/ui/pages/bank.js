// What the player sees of the bank: a page in "Your kingdom", also behind the button of the building. No game logic.
import { h, icon, cash, days } from '../dom.js';
import { tx } from '../../language/lang.js';

const nights = n => n === 1 ? 'one night' : tx`${n} nights`;
/** row, entry, pageLink, orderButton: from ui.js. onBorrow(sum), onPayOff(): orders for the rules. */
export function createBank({ row, entry, pageLink, orderButton, onBorrow, onPayOff }) {
  const link = (game, nav) => {
    const { debt, bank } = game;
    return (bank || debt) && pageLink(nav, 'bank', undefined, { mark: icon('coin'), name: 'Bank', fact: debt ? tx`${cash(debt.owed)} to pay back` : 'No loan' });
  };
  const loan = d => [
    h('dl', { class: 'facts' }, row('coin', 'Still to pay back', cash(d.owed)), row('moon', 'Every night', cash(d.night), tx`For ${nights(d.nights)} more`)),
    h('p', { class: 'hint' }, 'If there is too little one night, the bank takes what is there, and the loan runs a little longer.'),
    h('ul', { class: 'sea-list' }, entry('Pay it all back now', [h('p', {}, tx`That saves ${cash(d.saves)} of interest.`), d.reason && h('p', { class: 'why' }, d.reason)],
      orderButton('pay-off', tx`Pay ${cash(d.payoff)}`, onPayOff, { cls: 'btn-plain', disabled: Boolean(d.reason) }), d.reason ? 'blocked' : ''))];
  const offers = o => [
    h('p', { class: 'describe' }, tx`Your bank lends up to ${days(o.days)} of income. The money comes at once, and no taxes are due on it.`),
    o.reason ? h('p', { class: 'why' }, o.reason) : h('ul', { class: 'sea-list' }, o.sums.map((s, i) => entry(cash(s.sum), h('p', {}, tx`${cash(s.night)} a night for ${nights(s.nights)}, ${cash(s.owed)} in all`),
      orderButton(`borrow-${i}`, 'Borrow', () => onBorrow(s.sum)))))];
  const page = game => game.debt ? loan(game.debt) : game.loanOffer ? offers(game.loanOffer) : h('p', { class: 'hint' }, 'Your kingdom has no bank.');
  return { link, page };
}
