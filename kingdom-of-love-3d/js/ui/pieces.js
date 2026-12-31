// Small things that many pages are made of: pictures, bars, rows and offers.
import { tr, tx } from '../language/lang.js';
import { calm, cash, clamp, days, dec, h, icon, sign, signedCash, signedLove, tone } from './dom.js';

/** landHere(): the island of the open sea in view, or null: prices there count for themselves. */
/** Small things that many pages are made of. */
export function addPieces(ui) {
  const { thumbnails } = ui;
  const thumb = (type, cls = '') => {
    const src = thumbnails.get(type);
    return src ? h('img', { class: `thumb ${cls}`, src, alt: '', draggable: 'false' }) : h('span', { class: `thumb thumb-empty ${cls}` }, icon('heart'));
  };
  const meter = (cls, label) => {
    const fill = h('i'), el = h('div', { class: `meter ${cls}`, role: 'progressbar', 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': 100 }, fill);
    return { el, set(share, text) { const p = clamp(share * 100, 0, 100); fill.style.width = p + '%'; fill.hidden = p === 0; el.setAttribute('aria-valuenow', Math.round(p)); if (text) el.setAttribute('aria-valuetext', tr(text)); } };
  };
  const bump = el => el.animate?.(calm() ? [{ opacity: 0.4 }, { opacity: 1 }] : [{ transform: 'scale(1)' }, { transform: 'scale(1.22)', offset: 0.35 }, { transform: 'scale(1)' }], { duration: 420, easing: 'cubic-bezier(.3,1.5,.5,1)' });
  const row = (iconName, label, value, note, cls = '') => h('div', { class: 'fact' }, icon(iconName), h('dt', {}, label), h('dd', { class: cls }, value, note && h('small', {}, note)));
  const figureHead = (type, sub, extra) => h('div', { class: 'figure-head' }, h('div', { class: 'plinth' }, thumb(type)), h('div', { class: 'figure-sub' }, h('p', { class: 'level' }, sub), extra));
  /** One row of a list: words on the left, what to do about it on the right. */
  const entry = (name, lines, side, cls = '') => h('li', { class: cls }, h('div', {}, h('b', {}, name), lines), side);
  const text = t => t && h('p', {}, t);
  const why = reason => reason && h('p', { class: 'why' }, reason);
  const blockedBy = o => o.reason || (o.ok === false ? 'Not possible now.' : '');
  /** What something takes and brings, in one line of small signs. */
  const pair = (name, ...words) => h('span', { class: 'pair' }, icon(name), words);
  const offer = o => h('p', { class: 'offer' }, o.days > 0 && pair('moon', days(o.days)), o.cost > 0 && pair('coin', tx`costs ${cash(o.cost)}`), o.money > 0 && pair('coin', h('b', { class: 'gain' }, signedCash(o.money))),
    o.love ? pair(o.love < 0 ? 'broken' : 'heart', h('b', { class: tone(o.love) }, signedLove(o.love))) : null, o.income > 0 && h('b', { class: 'gain' }, tx`×${dec(o.income)} money`),
    o.relation ? pair('hands', h('b', { class: tone(o.relation) }, tx`${sign(o.relation)}${dec(o.relation)} relation`)) : null, o.admiration ? pair('star', h('b', { class: tone(o.admiration) }, tx`${sign(o.admiration)}${dec(o.admiration)} admiration`)) : null);
  Object.assign(ui, { thumb, meter, bump, row, figureHead, entry, text, why, blockedBy, pair, offer });
}
