// The buttons around the view: the tools, next day, undo, what was built last, and decisions that wait.
import { tr, tx } from '../../language/lang.js';
import { BUILDABLE } from '../../rules/game.js';
import { town } from '../../saves/town.js';
import { visited } from '../../saves/visit.js';
import { createDaily } from '../pages/daily.js';
import { allowed, button, cash, days, h, icon, iconButton, nameOf, nounOf, rewardParts, wishText } from '../dom.js';
import { createKeys } from '../keys.js';
import { createWatch } from './watch.js';

/** The buttons around the view. */
export function addBars(ui) {
  const { landHere, onNextDay, onHome, onMap, onLeave, hasOwn, onBuild, onUndo, onQuick, onFly, onUpgrade, onGoal, onTown, onStampGift, onTownAgain, root, thumb,
    meter, bump, openDialog, isModal, openPanel, wishNote, hudBoard } = ui;
  const goalsCount = h('span', { class: 'tool-count' });
  const kingdomButton = visited ? iconButton('tool kingdom-btn', 'About this kingdom', 'flag', () => ui.showVisited(ui.lastGame)) : iconButton('tool kingdom-btn', 'Your kingdom: goals, people and goods', 'flag', () => ui.lastGame && ui.showKingdom(ui.lastGame));
  kingdomButton.append(h('span', { class: 'tool-name' }, visited ? 'About this kingdom' : town ? 'Your town' : 'Your kingdom'), visited ? '' : goalsCount);
  const kingdomsButton = iconButton('tool kingdoms-btn', 'Neighbours: the kingdoms across the sea', 'crown', () => ui.lastGame && ui.showRivals(ui.lastGame));
  const seaButton = iconButton('tool', 'Sea: ships and islands', 'ship', () => ui.lastGame && ui.showSea(ui.lastGame));
  const mapButton = iconButton('tool map-btn', 'Map of all islands', 'map', () => onMap(), { 'aria-pressed': 'false' });
  const journalButton = iconButton('tool journal-btn', 'Journal', 'book', () => ui.showJournal());
  const watch = createWatch({ root, thumb, openPanel, onFly, onHome, onOpen: openTrouble, onUpgrade });
  watch.listButton.classList.add('list-btn');
  const menuButton = iconButton('tool menu-tool', 'Menu', 'menu', () => ui.showMenu());
  const tools = h('div', { class: 'tools' }, visited ? [kingdomButton, mapButton, watch.listButton, menuButton] : [watch.button, kingdomButton, journalButton, !town && kingdomsButton, seaButton, mapButton, watch.listButton, menuButton]);
  const daily = createDaily({ thumb, meter, openDialog, onPlay: () => onTown?.(), onClaim: () => onStampGift?.(), onLeave: () => onLeave?.(), onAgain: () => onTownAgain?.() });
  const hud = h('div', { class: 'top' }, hudBoard, wishNote, town && daily.note, tools);
  const nextButton = button('btn-rose btn-big next-day', 'Next day', () => onNextDay?.(), 'moon');
  const nextMark = icon('alert', 'next-mark');
  nextButton.append(nextMark);
  const undoButton = iconButton('tool undo-btn', 'Undo', 'undo', () => onUndo?.(), { hidden: true });
  const quick = h('div', { class: 'quick', role: 'group', 'aria-label': 'Build again', hidden: true });
  const again = h('div', { class: 'again', hidden: true });
  const adviceButton = button('btn-wood advice-btn', 'What next?', () => ui.lastGame && ui.showAdvice(), 'bulb', { title: 'What to do next', 'aria-label': 'What next?' });
  // On a visit: whose kingdom this is, and the way home.
  const host = h('b'), leaveWords = hasOwn ? 'Back to my kingdom' : 'Play yourself';
  const actions = visited ? h('div', { class: 'actions' }, h('p', { class: 'visit-sign' }, h('span', {}, 'You are visiting'), host), button('btn-rose btn-big', leaveWords, () => onLeave(), 'home')) : h('div', { class: 'actions' }, again, h('div', { class: 'quick-row' }, adviceButton, quick, undoButton), onBuild && button('btn-wood btn-big', 'Build', () => onBuild(), 'hammer'), nextButton);
  // Everything that waits for the player without calling: decisions as chips, and the note of the morning.
  const chips = h('div', { class: 'chips' }), noteSpot = h('div', { class: 'note-spot', role: 'status' }), guideSpot = h('div', { class: 'guide-spot', role: 'status' });
  const side = h('aside', { class: 'side', 'aria-label': 'News' }, chips, guideSpot, noteSpot);
  const tips = h('div', { class: 'tips', 'aria-hidden': 'true' });
  const toasts = h('div', { class: 'toasts', role: 'status' });
  const mapNames = h('div', { class: 'map-names' });
  const hereSign = h('button', { type: 'button', class: 'here-sign', hidden: true }); // the island in view, see names.js
  const pops = h('div', { class: 'pops', 'aria-hidden': 'true', hidden: true }); // see pops.js; the bell and the list of buildings say the same to those who cannot see it
  root.append(mapNames, pops, tips, hereSign, hud, side, actions, toasts);
  new ResizeObserver(() => root.style.setProperty('--hud-bottom', hud.offsetHeight + hud.offsetTop + 'px')).observe(hud);
  ui.actionsTop = 92; // how much of the bottom the buttons take: the figure menu stays above them
  new ResizeObserver(() => { if (actions.offsetHeight) root.style.setProperty('--actions', (ui.actionsTop = actions.offsetHeight + 34) + 'px'); }).observe(actions);
  const recall = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
  const remember = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private window */ } };
  const keys = createKeys({ root, blocked: () => isModal() || Boolean(ui.placing?.state.drawing), recall, remember }), KEYBOARD = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const setBusy = busy => { nextButton.disabled = undoButton.disabled = busy; nextButton.classList.toggle('busy', busy); if (busy) { ui.foldNote(); ui.closeToast(); ui.hideAgain(); } };
  /** Removes a panel; if focus was inside it, focus moves to the Build button instead of getting lost. */
  const buildButton = onBuild ? actions.children[2] : null;
  for (const [id, b] of Object.entries({ build: buildButton, next: nextButton, undo: undoButton, advice: adviceButton, kingdom: kingdomButton, rivals: kingdomsButton, sea: seaButton, map: mapButton, journal: journalButton, list: watch.listButton, troubles: watch.button, menu: menuButton })) keys.mark(b, id);

  /** What would be lost tonight: a small mark on the button. It tells, it never asks. */
  function updateTonight(game) {
    const lost = game.tonight ?? [], text = lost.map(l => tr(l.text).replace(/[^.!?]$/, '$&.')).join(' ');
    nextMark.hidden = !lost.length;
    nextButton.title = lost.length ? tx`Before you go on: ${text}` : '';
    nextButton.setAttribute('aria-label', lost.length ? tx`Next day. Before you go on: ${text}` : tr('Next day'));
  }
  const undoWords = (b, step) => { b.title = step ? tx`Undo: ${step.text}` : tr('Nothing to undo'); b.setAttribute('aria-label', b.title); };
  function updateUndo(game) {
    const step = game.undoable;
    if (!step && document.activeElement === undoButton) buildButton?.focus({ preventScroll: true });
    undoButton.hidden = !step; undoWords(undoButton, step);
    if (ui.undoCard && ui.undoCard.count !== step?.count) { if (ui.showing === ui.undoCard.box) ui.closeToast(); ui.undoCard = null; }
  }
  // The types built last wait beside the Build button. A convenience, so it lives in browser storage.
  const QUICK = 'kingdom-of-love-quick';
  ui.recent = recall(QUICK);
  ui.recent = Array.isArray(ui.recent) ? ui.recent.filter(t => BUILDABLE.includes(t)).slice(0, 5) : [];
  let quickKey = '';
  /** What the next copy costs where the player is, or else at home: { land, price }; low: { land, price } where it costs least. land: a tile's or null, when it is known. */
  function priceAt(game, type, land = landHere()) {
    const all = game.prices(type), low = all.reduce((a, b) => b.price < a.price ? b : a);
    return { ...(all.find(p => p.land === (land?.shape ? land : null)) ?? all.find(p => !p.land) ?? low), low };
  }
  function updateQuick(game) {
    const list = ui.recent.filter(t => allowed(game, t) && game.unlocked(t)).map(type => { const { price, low } = priceAt(game, type); return { type, price, short: low.price && Math.ceil(low.price - game.money) }; });
    const key = JSON.stringify(list.map(q => [q.type, q.price, Math.max(0, q.short)]));
    if (key === quickKey) return;
    quickKey = key; quick.hidden = !list.length;
    quick.replaceChildren(...list.map(({ type, price, short }, i) => {
      const cost = h('span', { class: 'quick-cost' }, cash(price)), poor = short > 0;
      return keys.mark(h('button', { type: 'button', class: `quick-btn ${poor ? 'poor' : ''}`, title: poor ? tx`${nameOf(type)}: you need ${cash(short)} more` : tx`Build ${nounOf(type)}`, 'aria-disabled': String(poor),
        'aria-label': tx`Build ${nounOf(type)}, ${cash(price)}${poor ? tx`. You need ${cash(short)} more.` : ''}`, onclick: () => (poor ? bump(cost) : onQuick?.(type)) }, thumb(type), cost), String(i + 1));
    }));
  }
  /** Where a trouble can be dealt with, when it is not a building on the map. */
  function openTrouble(what) {
    ({ visitor: ui.showVisitor, wish: showWish, army: ui.showArmy, sea: ui.showSea, storm: g => ui.showSea(g, 'storm'), goal: () => onGoal?.(), people: g => ui.showKingdom(g, 'people'), goods: g => ui.showKingdom(g, 'goods') })[what]?.(ui.lastGame);
  }
  function showWish(game) {
    const w = game.wish;
    if (!w) return;
    const left = w.until - game.day, build = w.kind === 'build';
    openDialog({ title: 'The people wish', cls: 'dialog-wish', body: h('div', { class: 'dialog-body' },
      h('p', { class: 'level' }, wishText(w)), h('p', { class: 'offer' }, rewardParts(w)),
      h('p', { class: 'hint' }, `${left <= 1 ? tr('This is the last day.') : tx`${days(left)} left.`} ${tr(build ? '' : w.kind === 'grow' ? 'New or bigger houses bring more people.' : 'Plants, ponds and churches near houses raise love.')}`)),
      actions: build ? [{ label: 'Later', cls: 'btn-plain' }, { label: tx`Build ${nounOf(w.type)}`, cls: 'btn-rose', icon: 'hammer', focus: true, run: () => onQuick?.(w.type) }] : [{ label: 'Close', focus: true }] });
  }
  /** Decisions that wait: a visitor, an attack on its way. They stay at the side until they are dealt with. */
  let chipsKey = '';
  function updateChips(game) {
    const list = [], v = game.visitor, threats = [...(game.rivals.threats)].sort((a, b) => a.until - b.until), t = threats[0];
    if (v) { const left = v.until - game.day; list.push({ icon: 'guest', short: left <= 1 ? 'Last day' : days(left), text: v.name, sub: left <= 1 ? 'Leaves tomorrow' : tx`Waits ${days(left)} for an answer`, run: () => ui.showVisitor(ui.lastGame) }); }
    if (t) list.push({ icon: 'shield', short: t.until - game.day <= 1 ? 'Tomorrow' : days(t.until - game.day), cls: 'chip-threat', text: threats.length > 1 ? tx`${threats.length} attacks on the way` : tx`${ui.rivalName(t.rival)} is coming`, sub: t.kind === 'invade' ? tx`Invasion of ${t.land} ${ui.inDays(t.until - game.day)}` : tx`Raid on ${t.land} ${ui.inDays(t.until - game.day)}`, run: () => ui.showArmy(ui.lastGame) });
    const queen = game.storm?.threat;
    if (queen) list.push({ icon: 'shield', short: queen.until - game.day <= 1 ? 'Tomorrow' : days(queen.until - game.day), cls: 'chip-threat', text: 'The Storm Queen is coming', sub: tx`Attack on Stormwatch ${ui.inDays(queen.until - game.day)}`, run: () => ui.showSea(ui.lastGame, 'storm') });
    const key = JSON.stringify(list);
    if (key === chipsKey) return;
    chipsKey = key;
    chips.replaceChildren(...list.map(c => h('button', { type: 'button', class: `chip ${c.cls ?? ''}`, 'aria-label': `${tr(c.text)}. ${tr(c.sub)}`, onclick: c.run }, icon(c.icon), h('b', { class: 'chip-short' }, c.short), h('span', { class: 'chip-long' }, h('b', {}, c.text), h('small', {}, c.sub)))));
  }
  Object.assign(ui, { goalsCount, kingdomButton, kingdomsButton, seaButton, mapButton, journalButton, watch, menuButton, daily, nextButton, again, adviceButton, host,
    leaveWords, actions, noteSpot, guideSpot, side, tips, toasts, mapNames, hereSign, pops, remember, keys, KEYBOARD, setBusy, buildButton, updateTonight,
    updateUndo, QUICK, priceAt, updateQuick, updateChips });
}
