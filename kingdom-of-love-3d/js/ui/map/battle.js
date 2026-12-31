// What stands over a battle while it is shown: what happens in words, a button to skip it and one to hurry.
import { h, button, setText } from '../dom.js';

export function createBattleUI({ root, openDialog }) {
  /** onPace(fast). Returns { say(text), close() }. */
  function showBattle({ title, onSkip, onPace }) {
    let fast = false;
    const words = h('p', { class: 'battle-words', 'aria-live': 'polite' });
    const pace = button('btn-plain', 'Double speed', () => { fast = !fast; pace.setAttribute('aria-pressed', String(fast)); onPace(fast); }, 'arrow', { 'aria-pressed': 'false' });
    const dialog = openDialog({ title, cls: 'dialog-battle', dismissible: false, onBack: onSkip, body: h('div', { class: 'dialog-body' }, words, h('div', { class: 'battle-do' }, pace, button('btn-rose', 'Skip', onSkip, 'close'))) });
    root.classList.add('battling');
    return { say: text => setText(words, text), close() { root.classList.remove('battling'); dialog.shut(); } };
  }
  return { showBattle };
}
