// The people as persons: the card of one of them, and what people say on the page about them.
import { CHORES } from '../../rules/game.js';
import { labelOf } from '../../rules/kingdom.js';
import { feelingsOf, lineOf } from '../../rules/feelings.js';
import { h, icon, people } from '../dom.js';
import { tx } from '../../language/lang.js';

const MOST = 5; // sayings on the page

export function createPeople({ openDialog, row, onFly, onSelect }) {
  const quote = (text, { need, icon: name, help }, more) => h('div', { class: `saying ${need ? 'need' : ''}` }, icon(name), h('div', {}, h('q', {}, text), more && h('small', {}, more), help && h('p', {}, help)));
  /** person: see residentsOf(). feeling: what the bubble was about that was tapped; without one, what matters most to them. */
  function showPerson(game, person, feeling) {
    const { name, home, work, chore, child } = person, place = f => tx`${labelOf(f.type)}, level ${f.level}`;
    const says = feeling ?? feelingsOf(game).find(f => f.people.some(p => p.id === person.id)), show = f => () => { onFly(f); onSelect(f); };
    openDialog({ title: name, cls: 'dialog-person', body: h('div', { class: 'dialog-body' }, says && quote(lineOf(says, person, game.day), says),
      h('dl', { class: 'facts' }, row('home', 'Lives here', place(home)), work ? row('tools', 'Works here', place(work)) : child ? row('star', 'Work', 'None yet: a child') : row('hands', 'Work', chore ? tx`Chores: ${CHORES[chore.kind].name.toLowerCase()}` : 'Looking for some'))),
      actions: [{ label: 'Show home', cls: 'btn-wood', icon: 'home', run: show(home) }, work && { label: 'Show work', cls: 'btn-wood', icon: 'tools', run: show(work) }].filter(Boolean) });
  }
  /** What people say now, needs first, with how many of them. */
  function sayings(game) {
    const all = feelingsOf(game), list = [...all.filter(f => f.need), ...all.filter(f => !f.need)].slice(0, MOST);
    return list.length > 0 && h('section', { class: 'sayings' }, h('h3', {}, 'What people say'), list.map(f => quote(lineOf(f, f.people[0], game.day), f, people(f.people.length))));
  }
  return { showPerson, sayings };
}
