// Shortcuts on the keyboard. A key presses the button that does the same, so whatever stops the button stops the key too.
// Buttons say themselves which action they are for, see mark(). While Shift or Alt is held every marked button shows its key,
// and the key works then too. Not with Ctrl or Cmd: those belong to the browser, and Cmd+Q on a button marked Q would close it.
import { tx } from '../language/lang.js';
import { h, button } from './dom.js';

const KEYS = 'kingdom-of-love-keys'; // in browser storage: { action: letter }, only what the player changed
const GROUPS = [
  ['Always', { build: ['Build', 'B'], again: ['Build another', 'A'], next: ['Next day', 'N'], undo: ['Undo', 'Z'], advice: ['What next?', 'H'], kingdom: ['Your kingdom', 'K'], rivals: ['Neighbours', 'C'], sea: ['The sea', 'S'],
    map: ['Map of all islands', 'M'], journal: ['Journal', 'J'], list: ['All buildings', 'L'], troubles: ['What needs you', 'P'], menu: ['Menu', 'O'] }],
  ['With a building selected', { upgrade: ['Upgrade', 'U'], choose: ['Decide what it becomes', 'D'], first: ['Staff first', 'F'], raise: ['Raise trees', 'T'], move: ['Move', 'V'], destroy: ['Destroy', 'X'], info: ['Info', 'I'], before: ['The one before', 'Q'], after: ['The next one', 'E'] }],
  ['With a plan in hand', { turn: ['Turn', 'R'], spots: ['Show good spots', 'G'] }],
];
const ACTIONS = Object.assign({}, ...GROUPS.map(([, actions]) => actions)), LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
const MODIFIERS = ['Shift', 'Control', 'Alt', 'Meta'], held = e => e.shiftKey || e.altKey;

const ALT = /Mac/.test(navigator.platform) ? 'Option' : 'Alt';

/** A key for every action, and never the same one twice, whatever is stored: first what the player chose, then the usual ones, then any that is left. */
function settle(chosen) {
  const keys = {}, take = (id, key) => { if (!keys[id] && LETTERS.includes(key) && !Object.values(keys).includes(key)) keys[id] = key; };
  for (const id in ACTIONS) take(id, chosen?.[id]);
  for (const id in ACTIONS) take(id, ACTIONS[id][1]);
  for (const id in ACTIONS) for (const key of LETTERS) take(id, key);
  return keys;
}
/** The letter or digit of a key, as it is printed on it; '' for any other. With Alt, or on a keyboard of another alphabet, the place of the key tells. */
function letterOf(e) {
  if (/^[a-z0-9]$/i.test(e.key)) return e.key.toUpperCase();
  const [, kind, letter] = /^(Key|Digit)(.)$/.exec(e.code) ?? [];
  return kind === 'Digit' || kind && (e.altKey || e.key > '\x7f') ? letter : '';
}

/** blocked(): something lies over the game, or a row is being drawn. */
export function createKeys({ root, blocked, recall, remember }) {
  let keys = settle(recall(KEYS));
  const put = (el, key) => { el.dataset.hotkey = key; el.setAttribute('aria-keyshortcuts', key === 'Esc' ? 'Escape' : key); };
  /** Gives a button its key: that of an action, or else a fixed one: a digit, 'Enter' or 'Esc'. The last two only tell what the game does with them anyway. No key: takes it away. */
  function mark(el, what) {
    if (!el) return el;
    if (ACTIONS[what]) { el.dataset.action = what; put(el, keys[what]); } else if (what) put(el, what); else { delete el.dataset.hotkey; el.removeAttribute('aria-keyshortcuts'); }
    return el;
  }
  function change(next) {
    keys = next;
    remember(KEYS, Object.fromEntries(Object.entries(keys).filter(([id, key]) => key !== ACTIONS[id][1])));
    for (const el of root.querySelectorAll('[data-action]')) put(el, keys[el.dataset.action]);
  }

  const show = on => root.classList.toggle('show-keys', on);
  addEventListener('keydown', e => {
    if (e.defaultPrevented || e.isComposing || blocked() || e.target.closest?.('input, textarea, select')) return;
    if (e.ctrlKey || e.metaKey) return show(false);
    if (e.key === 'Alt') e.preventDefault(); // alone it would open the menu of some browsers
    if (MODIFIERS.includes(e.key)) return show(held(e));
    const letter = letterOf(e), el = letter && [...root.querySelectorAll(`[data-hotkey="${letter}"]`)].find(b => !b.disabled && !b.closest('[hidden]'));
    if (!el) return;
    e.preventDefault();
    if (e.repeat) return;
    el.click();
    if (blocked()) show(false);
  });
  addEventListener('keyup', e => { if (!held(e)) show(false); });
  addEventListener('pointerdown', () => show(false), true);
  addEventListener('pointermove', e => { if (!held(e)) show(false); }); // let go in another window
  addEventListener('blur', () => show(false));

  /** The page where they are changed. A letter that is taken trades places. */
  function page(nav) {
    const row = id => {
      const [name] = ACTIONS[id], cap = h('button', { type: 'button', class: 'key-cap', 'data-k': `key ${id}`, 'aria-label': tx`${name}: ${keys[id]}`, onclick: () => { cap.focus(); listen(true); }, onblur: () => listen(false), onkeydown: press }, keys[id]);
      const listen = on => { cap.classList.toggle('listening', on); cap.textContent = on ? '…' : keys[id]; if (on) nav.say('Press a letter. Escape keeps the old one.'); };
      function press(e) {
        if (!cap.classList.contains('listening') || e.key === 'Tab' || e.ctrlKey || e.metaKey || MODIFIERS.includes(e.key)) return;
        e.preventDefault(); e.stopPropagation();
        if (e.repeat) return;
        if (e.key === 'Escape') { listen(false); return nav.say(''); }
        const letter = letterOf(e);
        if (!LETTERS.includes(letter)) return nav.say('Only letters can be chosen.');
        const other = Object.keys(keys).find(o => o !== id && keys[o] === letter);
        change({ ...keys, ...(other && { [other]: keys[id] }), [id]: letter });
        nav.update(); nav.say(other ? tx`${ACTIONS[other][0]} now has ${keys[other]}.` : '');
      }
      return h('li', {}, h('span', {}, name), cap);
    };
    return [h('p', { class: 'describe' }, tx`Hold Shift or ${ALT} while you play to see the keys on the buttons. Click a key here to change it.`),
      GROUPS.map(([name, actions]) => [h('h3', {}, name), h('ul', { class: 'key-list' }, Object.keys(actions).map(row))]),
      h('p', { class: 'hint' }, 'Always the same: 1 to 5 build again what you built last, the arrows move a plan or the map, Enter builds the plan, Escape cancels, and Ctrl+Z or Cmd+Z undoes.'),
      button('btn-plain btn-small', 'Back to the usual keys', () => { change(settle()); nav.update(); }, 'undo', { 'data-k': 'usual', disabled: Object.keys(keys).every(id => keys[id] === ACTIONS[id][1]) })];
  }
  return { mark, page };
}
