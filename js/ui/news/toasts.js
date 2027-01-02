// Cards that answer what the player just did.
import { tr, tx } from '../../language/lang.js';
import { RANKS } from '../../rules/game.js';
import { allowed, button, calm, h, icon, iconButton, nameOf, signedCash } from '../dom.js';

/** Cards that answer what the player just did. */
export function addToasts(ui) {
  const { onUndo, thumb, dialogs, toasts, guide, confetti, lineOf, lineIcon, amounts, goThere, lineItem, dayLine } = ui;
  // Toasts answer what the player just did. What happens at once becomes one card, and a newer card takes the place of an older one.
  ui.fresh = []; ui.showing = null;
  function toast(event) {
    if (!event || ['won', 'wonders', 'lost'].includes(event.kind)) return;
    if (!ui.fresh.length) setTimeout(pumpToasts, 0);
    ui.fresh.push(event);
  }
  function pumpToasts() {
    if (!ui.fresh.length || ui.title || (dialogs.size && !ui.panel)) return; // tried again when the dialog closes
    const rank = ui.fresh.find(e => e.kind === 'rank');
    if (rank && ui.panel) return;
    const lines = ui.fresh.filter(e => e !== rank).map(lineOf).filter(Boolean);
    ui.fresh = [];
    if (rank) return showRankCard(rank, lines);
    if (!lines.length) return;
    const news = lines.filter(l => l.kind !== 'deal'); // the trade page says that itself
    if (ui.panel) return news.length && ui.panel.say(news.map(l => tr(l.text).replace(/[^.!?]$/, '$&.')).join(' '));
    const [first, ...rest] = lines;
    showCard(`toast-${first.kind}`, [lineIcon(first), h('div', {}, h('p', { class: 'toast-title' }, first.text), h('p', { class: 'toast-line' }, first.detail && h('span', {}, first.detail), amounts(first), goThere(first)), rest.length > 0 && h('ul', { class: 'lines' }, rest.slice(0, 3).map(l => lineItem(l))))], 4200 + rest.length * 1200);
  }
  function showRankCard(event, lines, report) {
    const rank = RANKS.find(r => r.name === event.rank), tale = guide.tale(ui.lastGame, event.rank);
    showCard('toast-rank', [!calm() && confetti(12), icon('crown', 'toast-crown'), h('p', { class: 'toast-kicker' }, 'Your kingdom is now a'), h('p', { class: 'toast-title' }, event.rank),
      event.reward > 0 && h('p', { class: 'toast-gift' }, icon('coin'), tx`${signedCash(event.reward)} gift`), tale,
      rank?.unlocks.length > 0 && h('div', { class: 'toast-unlocks' }, h('p', {}, 'You can now build'), h('ul', {}, rank.unlocks.filter(t => allowed(ui.lastGame, t)).map(type => h('li', {}, thumb(type), h('span', {}, nameOf(type)))))),
      (report || lines.length > 0) && h('div', { class: 'toast-day' }, report && dayLine(report), h('ul', { class: 'lines' }, lines.map(l => lineItem(l))))], tale ? 16000 : 9000);
  }
  let cardTimer = 0;
  const closeToast = () => { clearTimeout(cardTimer); ui.showing?.remove(); ui.showing = null; };
  function showCard(cls, content, time) {
    closeToast();
    const box = ui.showing = h('div', { class: `toast ${cls} board` }, h('div', { class: 'paper' }, content), iconButton('toast-close', 'Close', 'close', closeToast));
    toasts.append(box);
    const start = t => { clearTimeout(cardTimer); cardTimer = setTimeout(() => ui.showing === box && closeToast(), t); };
    start(time);
    for (const e of ['pointerenter', 'focusin']) box.addEventListener(e, () => clearTimeout(cardTimer));
    for (const e of ['pointerleave', 'focusout']) box.addEventListener(e, () => start(1800));
  }

  /** Says what is gone, with the way back. It leaves as soon as another step is the last one. */
  ui.undoCard = null;
  function showUndo(text) {
    if (!ui.lastGame.undoable) return;
    showCard('toast-undo', [h('p', { class: 'toast-title' }, text), button('btn-wood btn-small', 'Undo', () => { closeToast(); onUndo?.(); }, 'undo')], 6000);
    ui.undoCard = { box: ui.showing, count: ui.lastGame.undoable.count };
  }
  Object.assign(ui, { toast, pumpToasts, showRankCard, closeToast, showUndo });
}
