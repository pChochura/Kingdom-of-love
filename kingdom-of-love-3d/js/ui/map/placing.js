// The bar while something is placed or moved, and the offer to build the same again.
import { tr, tx } from '../../language/lang.js';
import { TYPES } from '../../rules/game.js';
import { button, cash, clamp, h, icon, iconButton, nameOf, nounOf, setText } from '../dom.js';

/** The bar while something is placed or moved. */
export function addPlacing(ui) {
  const { root, compact, thumb, drop, layout, again, remember, keys, QUICK, priceAt, updateQuick, guide, closeBuild } = ui;
  // ---------- a plan: a bar that says what to do, and the buttons beside the plan ----------
  const TAP = matchMedia('(hover: hover) and (pointer: fine)').matches ? 'Click' : 'Tap';
  ui.placing = null;
  /**
   * onSpots: marks the best places; left out where no place is better than another.
   * words(state, { tap, slim }): all that a plan has to say that builds nothing: { name, status, bad, go, top, undo }. onTop: goes as far as possible at once, offered when top has words. onBack: takes back what it did, offered when undo says so.
   */
  function showPlacing(type, { onConfirm, onTop, onClear, onDone, onSpots, onTurn, words, onBack, rows = false, mode = 'build' } = {}) {
    closeBuild(); hidePlacing(); ui.hideFigureMenu(); hideAgain(); ui.foldNote();
    const slim = compact.matches, inBar = slim || mode === 'fill', moving = mode === 'move', noun = nounOf(type), your = noun.replace(/^an? /, '');
    const name = h('span'), price = h('span'), cost = h('span', { class: 'cost' }, icon('coin'), price), status = h('p', { class: 'placing-status', role: 'status' }), hint = mode === 'build' && guide.hint(ui.lastGame, [type]);
    const spots = onSpots && !TYPES[type].keepsake && button('btn-plain spots-btn', 'Show good spots', () => onSpots(), 'star', { 'aria-pressed': 'false' });
    const turn = onTurn && button('btn-plain spots-btn turn-btn', 'Turn', () => onTurn(), 'turn', { title: 'Turn it the other way round' });
    const back = onBack && button('btn-plain spots-btn', 'Undo', () => onBack(), 'undo');
    const go = button('btn-rose plan-go', '', () => onConfirm?.(), 'check'), top = onTop && button('btn-wood plan-top', '', () => onTop(), 'up'), no = iconButton('plan-no', 'Take the plan away', 'close', () => onClear?.());
    const buttons = h('div', { class: 'plan-buttons', role: 'group', 'aria-label': 'This plan', hidden: true }, !inBar && no, top, go), leave = !slim && button('btn-wood', words ? 'Done' : 'Cancel', () => dismiss());
    const dismiss = () => { hidePlacing(); onDone?.(); };
    const draw = () => {
      const { planned = 0, count = 0, cost: sum, reason, note, drawing, spots: marked, dry = null, swap, place } = ui.placing.state, own = words?.(ui.placing.state, { tap: TAP, slim }), many = planned > 1, amount = planned && (count || !own) ? sum : moving || own ? undefined : priceAt(ui.lastGame, type).price;
      setText(name, own ? own.name : many ? `${count} ${nounOf(type, count !== 1)}` : swap ? tx`Swap: ${nameOf(type)} and ${nameOf(swap)}` : moving ? tx`Move the ${your}` : nameOf(type));
      cost.hidden = !amount || slim && planned > 0; setText(price, cash(amount ?? 0));
      const short = !!reason && planned > 0, orange = dry ? tx`Orange is still dry: ${`${dry} ${dry === 1 ? 'plant' : 'plants'}`}.` : 'No plant is left dry.';
      setText(status, own ? own.status : note || (short ? many && count ? tx`The money lasts for ${count} of ${planned}. ${reason}` : reason
        : drawing ? 'Let go when the row is right. Nothing is built yet.'
        : !planned ? moving ? tx`${TAP} the tile it should move to, or a building to swap places with.` : rows ? [tx`${TAP} the tiles you want, or hold and drag to draw a row.`, TYPES[type].lays && tr('Over an old road you pay the difference.'), dry && orange].filter(Boolean).join(' ') : tx`${TAP} a tile for your ${your}.`
        : !slim && dry !== null ? orange
        : !slim && swap ? 'Costs as much as moving them one after the other.'
        : place ? place : slim ? '' : rows ? tx`Only a plan. ${TAP} more tiles, or a blue one to take it away.` : tx`Only a plan. ${TAP} another tile to move it.`));
      ui.placing.el.classList.toggle('bad', own ? own.bad : !!note || short);
      if (back) back.hidden = !own?.undo;
      if (spots) { spots.hidden = slim && planned > 0; spots.setAttribute('aria-pressed', String(!!marked)); setText(spots.lastElementChild, marked ? 'Hide good spots' : 'Show good spots'); }
      const hide = !planned || !!drawing;
      keys.mark(leave, planned ? '' : 'Esc'); // Escape takes the plan away first
      if (buttons.hidden !== hide) buttons.hidden = hide;
      if (leave && inBar) setText(leave.lastElementChild ?? leave, planned ? 'Cancel' : 'Done');
      const label = own ? own.go : swap ? sum ? tx`Swap for ${cash(sum)}` : 'Swap places' : TYPES[type].keepsake ? moving ? 'Move it here' : 'Place it here'  : TYPES[type].mega ? tx`Begin for ${cash(sum ?? 0)}` : tx`${moving ? 'Move' : 'Build'}${many && count ? ` ${count}` : ''} for ${cash(sum ?? 0)}`;
      setText(go.lastElementChild, label); go.disabled = !count;
      if (top) { top.hidden = !own.top; setText(top.lastElementChild, own.top); }
      ui.placing.w = 0; // measured again when it is moved
    };
    buttons.classList.toggle('raising', Boolean(onTop));
    for (const [b, key] of [[turn, 'turn'], [spots, 'spots'], [back, 'undo'], [go, 'Enter'], [no, 'Esc']]) keys.mark(b, key);
    ui.placing = { inBar, draw, back: () => (ui.placing.state.planned ? onClear?.() : dismiss()), dismiss, buttons, state: {}, at: '', w: 0, el: h('section', { class: 'placing board', 'aria-label': words ? mode === 'fill' ? 'New land' : 'Raise trees' : moving ? tx`Move ${noun}` : tx`Place ${noun}` },
      h('div', { class: 'paper placing-paper' }, thumb(type), h('div', { class: 'placing-text' }, h('b', {}, name, cost), status, hint), h('div', { class: 'placing-actions' }, turn, spots, back, slim ? [buttons, iconButton('plan-cancel', 'Cancel', 'close', () => ui.placing.back())] : [inBar && buttons, leave]))) };
    if (!inBar) root.append(buttons);
    root.append(ui.placing.el); layout(); draw();
    ui.placing.top = ui.placing.el.offsetTop;
  }
  function setPlacing(state) { if (ui.placing) { ui.placing.state = state; ui.placing.draw(); } }
  /** With room to spare the buttons stand under the plan, where they never hide it. Those for new land stay in the bar: the next tile to point at is often right there. Called before every picture; it only measures after a change. */
  function movePlacing(x, y) {
    const p = ui.placing;
    if (!p || p.inBar || p.buttons.hidden || !Number.isFinite(x) || !Number.isFinite(y)) return;
    if (!p.w) { p.w = p.buttons.offsetWidth; p.h = p.buttons.offsetHeight; p.top = p.el.offsetTop; }
    const left = clamp(x - p.w / 2, 8, Math.max(8, innerWidth - p.w - 8)), top = clamp(y + 22, 8, p.top - p.h - 12), at = `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)`;
    if (at !== p.at) p.buttons.style.transform = p.at = at;
  }
  function hidePlacing() { if (!ui.placing) return; const { el: bar, buttons } = ui.placing; ui.placing = null; buttons.remove(); drop(bar); }
  /** After building: the way to one more of the same, for some seconds. */
  let againTimer = 0;
  function showAgain(type, run) {
    ui.recent = [type, ...ui.recent.filter(t => t !== type)].slice(0, 5); remember(QUICK, ui.recent); updateQuick(ui.lastGame);
    again.replaceChildren(keys.mark(button('btn-plain', tx`Build another ${nounOf(type).replace(/^an? /, '')}`, () => { hideAgain(); run(); }, 'plus'), 'again'));
    again.hidden = false;
    clearTimeout(againTimer); againTimer = setTimeout(hideAgain, 8000);
  }
  function hideAgain() { clearTimeout(againTimer); again.hidden = true; again.replaceChildren(); }
  Object.assign(ui, { showPlacing, setPlacing, movePlacing, hidePlacing, showAgain, hideAgain });
}
