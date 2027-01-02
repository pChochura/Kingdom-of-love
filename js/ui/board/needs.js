// The bars for food, comfort and luxury: on the main screen, where a tap shows the goods behind them, and on the Goods page. What they do is in needs.js.
import { SLOWEST } from '../../rules/needs.js';
import { tx, tr } from '../../language/lang.js';
import { h, icon, num, days, nameOf } from '../dom.js';

export const NEED_ICONS = { food: 'sheaf', comfort: 'home', luxury: 'crown' };
const RULES = {
  food: 'Hungry people work up to a quarter slower, and love stops below 100%.',
  comfort: 'Houses need 50% comfort for level 5, 75% for level 6 and 100% for level 7.',
  luxury: 'The top levels of churches, libraries, inns, plazas and guildhalls need 75% luxury, great buildings 100%.',
};
const whole = share => Math.floor(share * 100 + 1e-9), names = parts => parts.map(p => p.good.toLowerCase()).join(', ');

/** One segment for every good. A dashed one with a number does not count yet: so many days are left. */
export const segments = bar => h('span', { class: `need-bar ${bar.state}`, 'aria-hidden': 'true' }, bar.parts.map(p => {
  const share = p.need ? Math.min(1, p.have / p.need) : 1, fill = h('i', { hidden: !share, class: share < 0.5 ? 'low' : '' }); fill.style.width = share * 100 + '%';
  return h('span', { class: `need-part ${p.state}` }, fill, p.state === 'new' && h('em', {}, String(p.days)));
}));
/** What a bar means for the kingdom right now, in a few words. */
function nowOf(game, bar) {
  if (bar.state === 'soon') return tx`From ${bar.rank}`;
  if (bar.state === 'new') return tx`Counts in ${days(bar.days)}`;
  if (bar.share >= 1) return 'Everyone has enough';
  if (bar.id === 'food') return tx`Work ${Math.max(1, Math.round(SLOWEST * (1 - bar.share) * 100))}% slower`;
  if (bar.id === 'comfort') return tx`Houses to level ${game.houseLevel}`;
  return bar.share < 0.75 ? 'No top levels' : 'No great buildings';
}
/** The goods of a bar: who makes them, how many there are, and what is missing. */
export function goodsOf(bar) {
  const lack = bar.parts.filter(p => p.state === 'on' && p.have < p.need), fresh = bar.parts.filter(p => p.state === 'new');
  return [h('ul', { class: 'need-goods' }, bar.parts.map(p => h('li', {}, h('b', {}, p.good), h('span', {}, nameOf(p.maker)),
    h('strong', { class: p.state === 'new' ? 'new' : p.have >= p.need ? 'gain' : p.state === 'on' ? 'loss' : '' }, tx`${num(p.have)} of ${num(p.need)}`, p.state === 'new' && h('small', {}, tx`counts in ${days(p.days)}`))))),
  lack.length > 0 && h('p', { class: 'need-note bad' }, tx`Missing: ${names(lack)}.`),
  fresh.length > 0 && h('p', { class: 'need-note' }, tx`Soon your people will also want: ${names(fresh)}.`),
  h('p', { class: 'need-rule' }, RULES[bar.id])];
}
/** The same bars on the Goods page. */
export const needRows = game => h('ul', {}, game.bars.map(bar => h('li', { class: 'need-row' }, h('div', { class: 'need-head' }, icon(NEED_ICONS[bar.id]), h('b', {}, bar.name), h('span', {}, `${whole(bar.share)}% · `, nowOf(game, bar))), segments(bar), goodsOf(bar))));

/** The bars on the main screen. closed(): whether the board is only a strip; then a tap opens it (onOpen) and nothing else. */
export function createNeeds({ closed, onOpen }) {
  const el = h('div', { class: 'paper needs', role: 'group', 'aria-label': 'What people need', hidden: true });
  let open = null, key = '', game = null;
  function draw() {
    const { bars } = game, now = bars.map(b => nowOf(game, b)), next = JSON.stringify([bars, now, open]);
    el.hidden = !bars.length;
    if (next === key) return;
    key = next;
    const had = el.contains(document.activeElement) && document.activeElement.dataset.need;
    el.replaceChildren(...bars.flatMap((bar, i) => {
      const on = open === bar.id, id = `need-${bar.id}`, percent = whole(bar.share) + '%';
      const row = h('button', { type: 'button', class: `need ${bar.state}`, 'data-need': bar.id, 'aria-expanded': String(on), 'aria-controls': id, 'aria-label': `${tr(bar.name)}: ${percent}. ${tr(now[i])}`, onclick: () => { if (closed()) return onOpen(); open = on ? null : bar.id; draw(); if (!on) el.querySelector('#' + id).scrollIntoView({ block: 'nearest' }); } },
        icon(NEED_ICONS[bar.id]), h('b', { class: 'need-name' }, bar.name), h('span', { class: 'need-now' }, now[i]), segments(bar), h('b', { class: `need-share ${bar.state === 'on' && bar.share < 0.5 ? 'loss' : ''}` }, percent));
      return [row, h('div', { class: 'need-more', id, hidden: !on }, on && goodsOf(bar))];
    }));
    if (had) el.querySelector(`[data-need=${had}]`)?.focus({ preventScroll: true });
  }
  return { el, refresh(g) { game = g; draw(); }, fold() { if (open && game) { open = null; draw(); } } };
}
