// The Goods page, the Trade page of another kingdom, and how far the Great Wedding is.
import { COMFORTS } from './kingdom.js';
import { tx, tr } from './lang.js';
import { waitingSites } from './mega-ui.js';
import { h, icon, clamp, num, cash, days } from './dom.js';

const amountOf = g => `${num(g.n)}\u00a0×\u00a0${tr(g.good.toLowerCase())}`;
const bar = (cls, label, share, words) => {
  const p = Math.round(clamp(share, 0, 1) * 100), fill = h('i', { hidden: !p }); fill.style.width = p + '%';
  return h('div', { class: `meter ${cls}`, role: 'meter', 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': p, 'aria-valuetext': words }, fill);
};
/** Money a day, seen by the player. */
const pay = money => h('b', { class: money > 0 ? 'gain' : '' }, money > 0 ? '+' + cash(money) : cash(money));

export function createCommerce({ onRival, entry, why, orderButton }) {
  // ---------- goods ----------
  const goodsFact = game => {
    const low = game.comforts.reduce((a, c) => !a || c.share < a.share ? c : a, null);
    if (low) return low.share >= 1 ? 'Everyone has enough' : tx`${low.name} ${Math.floor(low.share * 100 + 1e-9)}%`;
    const spare = game.stock.filter(s => s.spare > 0).length;
    return spare ? tx`${spare} goods to spare` : 'Nothing to spare yet';
  };
  function comfort(c) {
    const lack = Math.max(0, Math.ceil(c.need - c.have - 1e-9)), words = tx`${num(Math.floor(c.have))} of ${num(Math.ceil(c.need))}`;
    return h('li', { class: 'comfort' }, h('b', {}, c.name), h('span', { class: 'comfort-share' }, words), bar(c.share >= 1 ? 'meter-leaf' : 'meter-leaf low', c.name, c.share, words),
      c.stored > 0 && h('p', {}, tx`${num(c.stored)} of it from the ice cellar`),
      lack > 0 && h('p', {}, tx`${num(lack)} more a day: ${COMFORTS.find(o => o.id === c.id).goods.map(g => tr(g.toLowerCase())).join(', ')}`));
  }
  function wedding(game) {
    const w = game.wedding;
    if (!w) return null;
    const words = tx`${w.days} of ${w.goal} days`, done = w.days >= w.goal, next = w.today && w.days + 1 < w.goal && game.partyOf(w.days + 2);
    return h('section', { class: 'wedding' }, icon('heart'), h('div', {}, h('h3', {}, 'The Great Wedding'), h('div', { class: 'wish-row' }, bar('meter-rose', 'The Great Wedding', w.days / w.goal, words), h('span', {}, words)),
      done ? h('p', {}, 'The Great Wedding is complete. The whole kingdom danced!') : [h('p', {}, tx`Tonight: ${num(w.guests)} guests, a feast for ${cash(w.price)}.`),
        w.today ? [h('p', { class: 'mark-line gain' }, icon('check'), h('b', {}, 'Today counts.')), next && h('p', {}, tx`Tomorrow: ${num(next.guests)} guests, a feast for ${cash(next.price)}.`)]
          : [h('p', {}, h('b', {}, 'Still missing today:')), h('ul', { class: 'missing' }, w.missing.map(m => h('li', {}, m))), h('p', {}, 'Until then nobody comes, and nothing is lost.')]]));
  }
  function goodsTabs(game) {
    const rows = game.stock.filter(s => s.made || s.got);
    const party = wedding(game), needs = game.comforts.length > 0 || party;
    return [needs && { id: 'needs', label: 'What people need', render: () => [game.comforts.length > 0 && [h('p', { class: 'hint' }, 'Well-kept people use up less love.'), h('ul', { class: 'comforts' }, game.comforts.map(comfort)),
      game.larderRoom > 0 && h('p', { class: 'hint' }, tx`In the ice cellar: ${num(game.larder)} of ${num(game.larderRoom)} units of food.`)], party] },
      { id: 'stock', label: 'What you make', render: () => [waitingSites(game),
      rows.length ? h('ul', { class: 'sea-list goods-list' }, rows.map(s => entry(s.good, h('p', {}, tx`${num(s.made + s.got)} a day`, s.building > 0 && ['. ', tx`Building takes ${num(s.building)}`]), h('b', { class: `goods-spare ${s.spare ? 'gain' : ''}` }, s.spare ? tx`${num(s.spare)} spare` : 'none spare'))))
        : h('p', { class: 'hint' }, 'You make no goods yet. Mills, sawmills, farms and fisheries do.')] }];
  }

  // ---------- trade ----------
  function tradePage(game, nav, id) {
    const all = game.rivals, { info, status, atWar } = all.get(id);
    if (status === 'joined' || status === 'conquered') return h('p', { class: 'rival-state' }, icon('crown'), tx`${info.name} is part of your kingdom. Its goods come without a deal.`);
    if (atWar) return h('p', { class: 'rival-state war' }, icon('swords'), 'There is no trade until there is peace.');
    const running = all.deals.filter(d => d.rival === id), offers = all.dealOffers(id);
    // A reason that holds for every offer is said once.
    const same = offers.length > 0 && offers.every(o => o.reason && o.reason === offers[0].reason) && offers[0].reason;
    const row = o => entry(amountOf(o.in ?? o.out), [h('p', { class: 'offer' }, icon('coin'), pay(o.money), 'every day'), !same && why(o.reason)],
      orderButton(`deal-${o.id}`, o.in ? 'Buy' : 'Sell', () => { if (onRival('acceptDeal', id, o.id)) nav.say(tx`The deal with ${info.name} is made.`); }, { disabled: !o.ok }), o.ok ? '' : 'blocked');
    const part = (title, list) => list.length > 0 && h('section', {}, h('h3', {}, title), h('ul', { class: 'sea-list' }, list.map(row)));
    return [
      running.length > 0 && h('section', {}, h('h3', {}, 'Running deals'), h('ul', { class: 'sea-list' }, running.map(d => entry(
        d.in && d.out ? [amountOf(d.out), ' → ', amountOf(d.in)] : tx`${d.in ? 'Buy' : 'Sell'}: ${amountOf(d.in ?? d.out)}`, d.money !== 0 && h('p', { class: 'offer' }, icon('coin'), pay(d.money), 'every day'), h('span', { class: 'deal-left' }, tx`${days(Math.max(0, d.until - game.day))} left`))))),
      same && why(same),
      part('You can buy', offers.filter(o => o.in)), part('You can sell', offers.filter(o => o.out)),
      h('p', { class: 'hint' }, offers.length ? tx`A deal runs for ${days(offers[0].days)}.` : 'Nothing to trade right now. Come back later.')];
  }
  return { goodsTabs, tradePage, wedding, goodsFact };
}
