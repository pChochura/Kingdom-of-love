// The pages of the old kingdom: retiring from one, and what it is to the next one. No game logic.
import { heirloomOf, purseOf, nextGift } from '../../rules/old.js';
import { keeps } from '../../saves/shelf.js';
import { visited } from '../../saves/visit.js';
import { h, icon, button, num, cash, lovePercent, nounOf, nameOf } from '../dom.js';
import { tx } from '../../language/lang.js';

/** What to call an old kingdom, also one that was never named. */
export const nameOfOld = old => old.name || 'Old Kingdom';

/** openDialog, thumb: from ui.js. onPlace(type): goes on to place a keepsake. onSea(): the page of the ships. onVisit(): flies there. */
export function createOld({ openDialog, thumb, onPlace, onSea, onVisit }) {
  /** Only a kingdom that was won can be left behind, and only where a browser keeps it. */
  const canRetire = game => game.won && !game.over && keeps();
  const point = (mark, ...words) => h('li', {}, h('span', { class: 'old-mark' }, mark), h('p', {}, words));

  /** What retiring means. Nothing happens here yet. next: goes on to the page where a kingdom begins. back: when the player changes their mind. */
  function showRetire(game, next, back) {
    const gift = heirloomOf(game);
    openDialog({
      title: 'Retire', cls: 'dialog-old', onDismiss: back, body: h('div', { class: 'dialog-body' },
        h('p', { class: 'describe' }, 'Leave this kingdom in good hands and begin another one across the sea.'),
        h('ul', { class: 'old-points' },
          point(icon('home'), h('b', {}, 'Nothing is lost.'), ' ', 'This kingdom rests under “Saved kingdoms”. You can open it and play on at any time.'),
          point(icon('ship'), h('b', {}, 'It stays close.'), ' ', 'You see it across the sea of the next kingdom. Every spring its ship brings a gift, and your ships can trade there.'),
          point(thumb(gift), h('b', {}, 'It helps you begin.'), ' ', tx`An heirloom for your new town, ${nounOf(gift)}, and ${cash(purseOf(game.population))} on top.`)),
        h('p', { class: 'hint' }, 'There is no hurry. Nothing changes until you press Start on the next page.')),
      actions: [{ label: 'Go back', cls: 'btn-plain', run: back }, { label: 'Choose new land', cls: 'btn-rose', icon: 'love', focus: true, run: next }],
    });
  }

  /** The page of the old kingdom, for whoever taps its land. */
  function showOld(game) {
    const { old } = game, waits = game.waiting(old.gift) > 0, fact = (name, label, value) => h('div', { class: 'fact' }, icon(name), h('dt', {}, label), h('dd', {}, value));
    const dialog = openDialog({
      title: nameOfOld(old), cls: 'dialog-old', body: h('div', { class: 'dialog-body' },
        h('p', { class: 'describe' }, visited ? 'The people here came from this kingdom.' : 'Where your people came from. This is how it looked on the day you left.'),
        h('dl', { class: 'facts' }, fact('crown', 'Years you reigned', num(old.year)), fact('people', 'People', num(old.people)), fact('heart', 'Love', lovePercent(old.love) + '%')),
        !visited && h('ul', { class: 'old-points' },
          point(thumb(old.gift), h('b', {}, tx`Heirloom: ${nameOf(old.gift)}`), h('br'), waits ? 'It waits in the build menu.' : 'It stands in your town.', waits && [' ', button('btn-small btn-wood', 'Place it', () => { dialog.shut(); onPlace(old.gift); })]),
          point(icon('ship'), tx`Every spring its ship brings a gift. The next one comes on day ${nextGift(game)}.`),
          point(icon('coin'), 'Your ships earn a little more there than elsewhere, and come home happy.'))),
      actions: [!visited && { label: 'The sea', cls: 'btn-plain', run: onSea }, { label: 'Close', cls: 'btn-rose', focus: true }].filter(Boolean),
    });
  }

  /** Its entry among the islands on the page of the sea. */
  const entryFor = (game, entry) => game.old && entry(nameOfOld(game.old), h('p', {}, 'Where your people came from.'),
    h('div', { class: 'sea-buttons' }, button('btn-small btn-wood', 'About it', () => showOld(game), null, { 'data-k': 'old' }), button('btn-small btn-plain', 'Look', onVisit)), 'old-land');
  return { canRetire, showRetire, showOld, entryFor };
}
