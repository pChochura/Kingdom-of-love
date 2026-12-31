// The menu with its settings, moving a kingdom to another browser, visits, and what went wrong.
import { LANGUAGES, language, tr, tx } from '../../language/lang.js';
import { DEEDS, DIFFICULTIES, ISLANDS, LANDS, RANKS } from '../../rules/game.js';
import { STARTS, startNow } from '../../rules/land/lands.js';
import { nameFrom } from '../../saves/shelf.js';
import { town } from '../../saves/town.js';
import { visited } from '../../saves/visit.js';
import { button, cash, h, icon, lovePercent, people, signedCash } from '../dom.js';
import { factsOf, linkBox, typed } from './share.js';

/** The menu, and pages about links and visits. */
export function addSettings(ui) {
  const { onMap, onToggleSound, onToggleAmbience, onToggleSaver, onTogglePops, onToggleBattles, onLink, onLeave, onBring, isKept, onLanguage, onMenu,
    onTownAgain, meter, row, entry, text, openDialog, openPanel, kingdomButton, kingdomsButton, seaButton, journalButton, watch, daily, adviceButton, keys,
    KEYBOARD, guide, fair, account, wayUp, visit } = ui;
  let soundOn = true, ambienceOn = true;
  const setSound = (on, ambience) => { soundOn = !!on; ambienceOn = !!ambience; ui.panel?.update(); };
  let saverOn = false;
  const setSaver = on => { saverOn = on; ui.panel?.update(); };
  let popsShown = 'all';
  const setPops = what => { popsShown = what; ui.panel?.update(); };
  let battlesShown = true;
  const setBattles = on => { battlesShown = on; ui.panel?.update(); };
  const POPS = { all: 'All', problems: 'Only problems', off: 'None' };
  /** Each language is offered in its own words. */
  const languageButtons = cls => Object.entries(LANGUAGES).filter(([id]) => id !== language).map(([id, name]) => button(cls, name, () => onLanguage?.(id), 'globe', { lang: id }));
  /** From the large to the small: the kingdom, the places to go, switches, and the way out. Saved and online kingdoms, the World Fair and the move to another browser are on the title. */
  function showMenu() {
    const leave = run => () => { ui.panel?.dialog.shut(); run(); };
    const tile = (label, name, tint, run, calls) => h('button', { type: 'button', class: `menu-tile ${calls ? 'calls' : ''}`, onclick: leave(run) }, h('span', { class: `tile-mark ${tint}` }, icon(name)), h('span', {}, label));
    const place = (label, name, tint, from) => tile(label, name, tint, () => from.click(), from.classList.contains('calls'));
    const toggle = (key, label, name, on, run) => h('button', { type: 'button', class: 'menu-switch', 'data-k': key, 'aria-pressed': String(on), onclick: run }, h('span', { class: 'switch-mark' }, icon(name)), h('span', {}, label));
    const foot = (...list) => list.some(Boolean) && h('div', { class: 'menu-foot' }, list);
    openPanel({ cls: 'dialog-menu', pages: { keys: { title: 'Keyboard shortcuts', back: 'home', render: (game, nav) => keys.page(nav) }, home: { title: 'Menu', render: (game, nav) => {
      const next = RANKS[game.rank + 1], from = RANKS[game.rank].population, way = meter('meter-plum', 'People until the next rank');
      if (next) way.set((game.population - from) / (next.population - from));
      const switches = h('div', { class: 'menu-switches', role: 'group', 'aria-label': 'Settings' },
        toggle('sound', 'Sound', soundOn ? 'sound' : 'mute', soundOn, () => { onToggleSound?.(); ui.panel?.update(); }),
        toggle('ambience', 'Town and nature', 'leaf', soundOn && ambienceOn, () => onToggleAmbience?.()), toggle('saver', 'Battery saver', 'battery', saverOn, () => onToggleSaver?.()),
        toggle('pops', [h('span', {}, 'Signs and bubbles'), h('b', {}, POPS[popsShown])], 'alert', popsShown !== 'off', () => onTogglePops?.()),
        onToggleBattles && toggle('battles', [h('span', {}, 'Battles'), h('b', {}, battlesShown ? 'Show' : 'Only the news')], 'flag', battlesShown, onToggleBattles),
        KEYBOARD && h('button', { type: 'button', class: 'menu-switch', 'data-k': 'go-keys-', onclick: e => { e.currentTarget.focus(); nav.go('keys'); } }, h('span', { class: 'switch-mark' }, icon('keys')), h('span', {}, 'Keyboard shortcuts')),
        Object.entries(LANGUAGES).filter(([id]) => id !== language).map(([id, name]) => h('button', { type: 'button', class: 'menu-switch', lang: id, onclick: () => onLanguage?.(id) }, h('span', { class: 'switch-mark' }, icon('globe')), h('span', {}, name))));
      if (visited) return [h('div', { class: 'menu-tiles' }, tile('Map of all islands', 'map', 'sea', () => onMap()), tile('All buildings', 'list', 'brick', () => watch.listButton.click()), fair.served && tile('World Fair', 'flags', 'plum', fair.showFair)),
        switches, foot(visited.card && button('btn-plain', 'Report this kingdom', leave(() => fair.report(visited.card)), 'info'))];
      if (town) return [h('div', { class: 'menu-tiles' }, tile('About this town', 'flag', 'plum', () => daily.showAbout(town)), place('All buildings', 'list', 'brick', watch.listButton), place('What next?', 'bulb', 'sun', adviceButton),
          place('Journal', 'book', 'wood', journalButton), tile('How to play', 'guest', 'leaf', () => guide.showHelp()), tile('Start this town again', 'undo', 'sea', () => onTownAgain())),
        switches, foot(button('btn-plain', 'Back to my kingdom', leave(() => onLeave()), 'home'))];
      return [
        h('button', { type: 'button', class: `menu-kingdom ${kingdomButton.classList.contains('calls') ? 'calls' : ''}`, onclick: leave(() => kingdomButton.click()) }, h('span', { class: 'tile-mark' }, icon('flag')),
          h('span', { class: 'menu-words' }, h('b', {}, 'Your kingdom'), h('span', {}, tr(RANKS[game.rank].name), ' · ', wayUp(game)), next && way.el), icon('arrow', 'page-arrow')),
        h('div', { class: 'menu-tiles' }, place('Neighbours', 'crown', 'plum', kingdomsButton), place('The sea', 'ship', 'sea', seaButton), place('All buildings', 'list', 'brick', watch.listButton),
          place('Journal', 'book', 'wood', journalButton), place('What next?', 'bulb', 'sun', adviceButton), tile('How to play', 'guest', 'leaf', () => guide.showHelp())),
        account.calls() && h('button', { type: 'button', class: 'menu-tile menu-online calls', onclick: leave(account.show) }, icon('cloud'), h('span', {}, 'Online kingdoms'), account.state()),
        switches, foot(button('btn-plain', 'Show your kingdom', leave(() => ui.share(ui.lastGame)), 'guest'), button('btn-plain', 'Back to the title', leave(() => onMenu?.()), 'arrow'))];
    } } } });
  }

  /** The game made a mistake. stuck: it cannot go on without loading the page again. link(): the address with the whole kingdom, or null when this is no kingdom of the player's own. */
  function showTrouble({ text, stuck, link, onReload }) {
    openDialog({ title: 'Something went wrong', dismissible: !stuck, body: h('div', { class: 'dialog-body' }, h('p', { class: 'describe' }, text),
      link && [h('p', { class: 'hint' }, 'To be safe, copy your kingdom as a link before you load the game again.'), linkBox('Link with your kingdom', 'Copied. Keep it somewhere safe: opened in a browser, it brings your kingdom back.', Promise.resolve().then(link))]),
      actions: [{ label: 'Load the game again', cls: 'btn-rose', icon: 'check', focus: true, run: onReload }] });
  }
  /** A kingdom lives in one browser. A link takes it to another one, and a link from there is pasted here. send: there is a kingdom to take along. */
  function showMove(send) {
    const paste = h('input', { type: 'text', class: 'link-field', 'aria-label': 'Paste a link', placeholder: 'Paste a link', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
    const dialog = openDialog({ title: 'Move to another browser', cls: 'dialog-move', body: h('div', { class: 'dialog-body' },
      send && [h('p', { class: 'describe' }, tx`This link holds your whole kingdom, as it is on day ${ui.lastGame.day}. Open it in the other browser and go on there.`), linkBox('Link with your kingdom', 'Copied. Paste it into the address bar of the other browser.', onLink()),
        h('p', { class: 'hint' }, 'Your kingdom stays here too. What you do later in one browser does not reach the other.'),
        !isKept() && h('p', { class: 'reason' }, 'This browser does not keep your kingdom. Copy the link before you close or refresh the page.')],
      h('h3', {}, 'Bring a kingdom here'), h('p', { class: 'hint' }, 'Paste a link that you copied in another browser, or one to look around.'),
      h('form', { class: 'link-form', onsubmit: e => { e.preventDefault(); if (paste.value.trim()) { const { value } = paste; dialog.shut(); onBring(value); } } }, paste, h('button', { type: 'submit', class: 'btn btn-wood btn-small' }, 'Open'))) });
  }
  /** What to call the kingdom that is visited, also one that was never named. */
  const nameOfHost = game => nameFrom(visited.name) || tr(game.title);
  /** The page about it: how it stands, and its islands. */
  function showVisited(game) {
    const lands = LANDS.filter((l, i) => !i || ISLANDS.includes(l) && game.isSettled(l)), map = STARTS.find(s => s.id === (startNow()?.id ?? 'classic'));
    openPanel({ title: 'About this kingdom', render: () => [
      h('p', { class: 'level' }, typed(nameOfHost(game))), h('p', { class: 'describe' }, factsOf(game)),
      h('dl', { class: 'facts' }, row('crown', 'Rank', RANKS[game.rank].name), row(game.season.id, 'Season', game.season.name, tx`Year ${game.year}`), row('coin', 'Money', cash(Math.floor(game.money)), tx`${signedCash(game.moneyProduction)} a day`),
        row('heart', 'Love', lovePercent(game.love) + '%', game.mood.name), row('star', 'Goals', tx`${game.done.length} of ${DEEDS.length} reached`), row('home', 'Map', map.name, DIFFICULTIES[game.difficulty].name)),
      h('h3', {}, 'Islands'), h('ul', { class: 'sea-list' }, lands.map(l => { const name = l === LANDS[0] ? 'First island' : l.name; return entry(name, text(people(game.peopleOn(l))), visit(l, name)); }))] });
  }
  const inShort = game => tx`Day ${game.day}, ${people(game.population)}, ${cash(game.money)}`;
  function askBring(game, own, take) {
    openDialog({ title: 'A kingdom has arrived', cls: 'dialog-move', dismissible: false, body: h('div', { class: 'dialog-body' },
      h('p', { class: 'describe' }, inShort(game)), own && h('p', { class: 'hint' }, tx`Your own kingdom then waits under "Saved kingdoms": ${inShort(own)}.`)),
    actions: [{ label: 'Not now', cls: 'btn-plain', focus: Boolean(own) }, { label: 'Play this one', cls: 'btn-rose', icon: 'love', focus: !own, run: take }] });
  }
  const showBadLink = then => openDialog({ onDismiss: then, title: 'This link does not work', body: h('div', { class: 'dialog-body' }, h('p', { class: 'describe' }, 'No kingdom could be read from it. It may have been cut off on the way. Copy it again. Nothing has changed here.')), actions: [{ label: 'Close', cls: 'btn-rose', focus: true, run: then }] });
  const showNotKept = () => openDialog({ title: 'This map cannot open here', body: h('div', { class: 'dialog-body' }, h('p', { class: 'describe' }, 'This browser cannot keep a kingdom, so only the land you see can be played.')), actions: [{ label: 'Close', cls: 'btn-rose', focus: true }] });
  Object.assign(ui, { setSound, setSaver, setPops, setBattles, languageButtons, showMenu, showTrouble, showMove, nameOfHost, showVisited, askBring, showBadLink, showNotKept });
}
