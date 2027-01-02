// The Seven Wonders as the player sees them: their page in "Your kingdom" and the line on the board. The rules are in wonders.js.
import { MEGA, STAGES, STAGE_DAYS } from '../../rules/mega.js';
import { isSecret } from '../../rules/wonders.js';
import { ICONS, h, icon, cash, nameOf, setText } from '../dom.js';
import { tx, tr } from '../../language/lang.js';

const lower = name => name.toLowerCase();
/** What is missing when no island of the right kind is in sight. */
const NEEDS = { ruins: 'Needs an island with ruins', forest: 'Needs an old forest', springs: 'Needs hot springs', snowy: 'Needs a snowy island', volcano: 'Needs a volcano', plain: 'Needs a free island of the open sea' };
/** The next step of a wonder, in a few words. */
const STEPS = {
  done: w => tx`Finished on ${w.land.name}`,
  stage: w => tx`${STAGES[w.stage].name}, day ${w.day} of ${STAGE_DAYS}`,
  waits: w => tx`Building waits for ${w.short.map(lower).join(', ')}`,
  next: w => tx`Next stage: ${lower(STAGES[w.stage].name)}, ${cash(w.cost)}`,
  place: w => tx`${w.land.name} has room: choose a place`,
  taken: w => tx`${nameOf(w.by)} takes its place on ${w.land.name}`,
  coming: w => tx`${w.name} arrives tomorrow`,
  sale: w => tx`${w.name} is for sale`,
  island: w => NEEDS[MEGA[w.type].land ?? 'plain'],
  secret: () => 'Something waits beyond the storm',
};
const stepOf = w => STEPS[w.state](w);
const countOf = ({ built, list }) => tx`${built} of ${list.length} built`;

/** thumb, pageLink, orderButton: from ui.js. royalWish(game): see onBoard() in pages/reign.js. onOpen(id): opens a page of "Your kingdom". onGo(wonder): goes to where its next step is. onFollow(type): the board tells about this one, or about none with null. */
export function createWonders({ thumb, pageLink, orderButton, royalWish, onOpen, onGo, onFollow }) {
  const link = (game, nav) => { const all = game.wonders; return all && pageLink(nav, 'wonders', undefined, { mark: icon('tower'), name: 'The Seven Wonders', fact: countOf(all) }); };

  function item(game, w, followed) {
    const secret = isSecret(game, w.type), done = w.state === 'done', on = followed === w;
    return h('li', { class: `wonder ${done ? 'done' : ''}` },
      h('button', { type: 'button', class: 'wonder-go', 'data-k': `wonder-${w.type}`, onclick: () => onGo(w) }, secret ? h('span', { class: 'thumb wonder-secret', 'aria-hidden': 'true' }, '?') : thumb(w.type),
        h('span', { class: 'wonder-words' }, h('b', {}, secret ? 'The last wonder' : nameOf(w.type)), h('span', { class: 'wonder-step' }, done && icon('check'), h('span', {}, stepOf(w))))),
      !done && orderButton(`follow-${w.type}`, on ? 'Following' : 'Follow', () => onFollow(on ? null : w.type), { cls: on ? 'btn-wood' : 'btn-plain', icon: on ? 'check' : undefined, title: 'Show its next step on the board' }));
  }
  /** Two tabs: how far each one is, and what each one does. */
  function tabs(game) {
    const all = game.wonders;
    if (!all) return [];
    const { list, built, followed } = all;
    const does = w => h('li', { class: 'wonder done' }, h('div', { class: 'wonder-go' }, thumb(w.type), h('div', { class: 'wonder-words' }, h('b', {}, nameOf(w.type)), h('p', { class: 'wonder-does' }, MEGA[w.type].describe()))));
    const steps = () => [h('p', { class: 'describe' }, built === list.length ? 'All seven stand. No other kingdom has them.' : 'Seven great buildings, each on an island of its own. Follow one, and the board shows its next step.'),
      h('ul', { class: 'wonders' }, list.map(w => item(game, w, followed))),
      list.some(w => w.state === 'island') && h('p', { class: 'hint' }, 'Every kind of island comes up for sale in time: buying one makes room for the next.')];
    return [{ id: 'steps', label: countOf(all), render: steps }, { id: 'does', label: 'What they do', render: () => h('ul', { class: 'wonders' }, list.filter(w => !isSecret(game, w.type)).map(does)) }];
  }

  const text = h('span'), step = h('small'), mark = icon('tower');
  let opens = 'wonders';
  /** The line on the board, once there is no rank left to reach: the wonders, and when all of them stand the royal wish of the year. */
  const line = h('div', { class: 'saving', hidden: true }, h('button', { type: 'button', class: 'saving-go', onclick: () => onOpen(opens) }, mark, h('span', {}, text, step)));
  function update(game, shown) {
    const all = shown ? game.wonders : null;
    line.hidden = !all;
    if (!all) return;
    const { followed: w, built, list } = all, wish = built === list.length ? royalWish(game) : null, to = wish ? 'royal' : 'wonders';
    if (opens !== to) { opens = to; mark.innerHTML = ICONS[wish ? 'crown' : 'tower']; }
    if (wish) { setText(text, wish.name); step.hidden = false; return setText(step, wish.fact); }
    setText(text, tx`Wonders: ${built} of ${list.length}`);
    step.hidden = !w;
    if (w) setText(step, isSecret(game, w.type) ? stepOf(w) : `${tr(nameOf(w.type))}: ${tr(stepOf(w))}`);
  }
  return { link, tabs, line, update };
}
