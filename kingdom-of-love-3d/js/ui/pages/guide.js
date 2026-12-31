// What the matchmaker shows and says: the story at the start, the card with the task of the first days, one-time hints, and the pages of "How to play". The rules are in guide.js.
import { TYPES, RANKS } from '../../rules/game.js';
import { STEPS, STORY, FAREWELL, TALES, HINTS, TOPICS, hintNow } from '../../rules/guide.js';
import { h, icon, cash, nameOf } from '../dom.js';
import { tx } from '../../language/lang.js';

const PRIVACY = 'https://pchochura.github.io/Kingdom-of-love/privacy/'; // the app stores want it within reach in the game

/**
 * spot: where the card goes. buildButton, nextButton: shine when they are what the task needs. openDialog, openPanel, pageLink, orderButton: from ui.js.
 * onGuide(what, id): 'on' or 'off' for her help, or 'told' with the id of a hint that was shown.
 */
export function createGuide({ spot, buildButton, nextButton, openDialog, openPanel, pageLink, orderButton, onGuide }) {
  const words = (cls, ...text) => h('p', { class: `guide-words ${cls}` }, icon('guest'), h('span', {}, ...text));

  /** The first thing a new player sees. */
  function showStory() {
    openDialog({ title: 'A matchmaker greets you', cls: 'dialog-visitor', dismissible: false, body: h('div', { class: 'dialog-body' }, h('div', { class: 'visitor-words' }, icon('guest'), h('p', { class: 'describe' }, STORY))),
      actions: [{ label: 'I know how to play', cls: 'btn-plain', run: () => onGuide('off') }, { label: 'Show me how', cls: 'btn-rose', icon: 'love', focus: true, run: () => onGuide('on') }] });
  }

  let shown = '';
  /** The card says one thing at a time, and only changes when the task does. */
  function refresh(game) {
    const { step } = game.guide ?? {}, now = game.taught && STEPS[step - 1], short = now?.needs ? Math.ceil(game.price(now.needs) - game.money) : 0, key = now ? `${step} ${Math.max(0, short)}` : '';
    if (key === shown) return;
    const same = now && shown.startsWith(`${step} `);
    shown = key;
    buildButton?.classList.toggle('guide-shine', Boolean(now?.needs) && short <= 0); nextButton.classList.toggle('guide-shine', now?.deed === 'night' || short > 0);
    spot.replaceChildren(...!now ? [] : [h('section', { class: `note guide-card ${same ? 'same' : ''}`, 'aria-label': 'The matchmaker' },
      h('div', { class: 'guide-head' }, icon('guest'), h('b', {}, now.task), step < STEPS.length && h('span', { class: 'guide-count' }, tx`${step} of ${STEPS.length - 1}`)),
      h('p', {}, now.says), short > 0 ? h('p', { class: 'guide-how' }, tx`You need ${cash(short)} more. Every night brings some.`) : now.how && h('p', { class: 'guide-how' }, now.how),
      h('button', { type: 'button', class: 'link', onclick: () => onGuide('off') }, 'I know how to play'))]);
  }

  /** One of these hints, if it is the moment for it: then it is noted as given and will not come again. figure: what it would be about. */
  function hint(game, ids, figure) {
    const id = hintNow(game, ids, figure);
    if (!id) return null;
    onGuide('told', id);
    return words('guide-hint', HINTS[id].text);
  }
  /** What she says to a new rank; nothing in a kingdom she does not look after. */
  const tale = (game, rank) => game.guide && TALES[rank] ? words('guide-tale', TALES[rank], rank === RANKS[1].name && [' ', h('span', {}, FAREWELL)]) : null;

  // ---------- how to play ----------
  const open = (game, type) => !type || game.unlocked(type);
  const lines = list => h('dl', { class: 'help' }, list.map(([about, text]) => h('div', {}, h('dt', {}, about), h('dd', {}, text))));
  const pages = {
    home: { title: 'How to play', render: (game, nav) => [
      h('ul', { class: 'page-links tiles' }, TOPICS.filter(t => open(game, t.type)).map(t => pageLink(nav, t.id, undefined, { mark: icon(t.mark), name: t.name, fact: t.fact })), pageLink(nav, 'said', undefined, { mark: icon('guest'), name: 'What the matchmaker says', fact: 'Her stories and hints, to read again' })),
      h('p', { class: 'hint' }, game.guide ? 'The matchmaker looks in when there is something new.' : 'Shall the matchmaker look in when there is something new?'),
      orderButton('guide', game.guide ? 'No more hints' : 'Yes, show me hints', () => onGuide(game.guide ? 'off' : 'on'), { icon: 'guest' }),
      h('p', { class: 'hint' }, h('a', { href: PRIVACY, target: '_blank', rel: 'noopener' }, 'Privacy policy'))] },
    said: { title: 'What the matchmaker says', back: 'home', tabs: game => [
      { id: 'first', label: 'The first days', render: () => [h('p', { class: 'describe' }, STORY), lines(STEPS.slice(0, -1).map(s => [s.task, s.says]))] },
      game.rank > 0 && { id: 'ranks', label: 'New ranks', render: () => lines(RANKS.slice(0, game.rank + 1).filter(r => TALES[r.name]).map(r => [r.name, TALES[r.name]])) },
      game.rank > 0 && { id: 'hints', label: 'Hints', render: () => lines(Object.entries(HINTS).filter(([id]) => id === 'choice' ? game.choosing : !TYPES[id] || game.unlocked(id)).map(([, { about, text }]) => [TYPES[about] ? nameOf(about) : about, text])) }] },
    ...Object.fromEntries(TOPICS.map(t => [t.id, { title: t.name, back: 'home', render: game => lines(t.lines.filter(l => open(game, l[2]))) }])),
  };
  const showHelp = () => openPanel({ cls: 'dialog-help', pages });

  return { showStory, refresh, hint, tale, showHelp };
}
