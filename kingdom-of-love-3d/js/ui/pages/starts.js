// The page where a kingdom begins: on which land, and how dangerous the rivals may be. The land that is chosen shows itself from the air.
import { DIFFICULTIES } from '../../rules/game.js';
import { h, button, dropdown, setText } from '../dom.js';
import { STARTS, SEEDS, landsFor, codeOf, seedOf } from '../../rules/land/lands.js';
import { tx } from '../../language/lang.js';

let difficulty = 'normal', chosen = 'classic', seed = Math.floor(Math.random() * SEEDS); // as they were left when the page opens again
/**
 * openDialog: from the interface. viewOf(start): its land from the air, as a canvas; it takes a moment, so they are asked for one after the other. note: what becomes of the kingdom there is. onBack: when the player changes their mind.
 * friends: [{ id, name }], the retired kingdoms that can lie across the sea; old: the id of the one chosen at first, or null.
 * onStart(difficulty, start, old): begins the kingdom.
 */
export function showStarts({ openDialog, viewOf, note, friends = [], old = null, onStart, onBack }) {
  const startOf = id => id === 'random' ? { id, seed } : { id };
  const screen = (cls, w, high) => h('canvas', { class: cls, width: w, height: high, 'aria-hidden': 'true' }), show = (to, from) => to.getContext('2d').drawImage(from, 0, 0, to.width, to.height);
  const big = screen('start-view', 720, 480), words = h('p');
  const cards = STARTS.map(s => { const map = screen('start-map', 240, 160); return { ...s, map, el: h('label', { class: 'start' }, map, h('input', { type: 'radio', name: 'start', value: s.id, checked: s.id === chosen, onchange: () => { chosen = s.id; tell(); } }), h('span', {}, s.name)) }; });
  const other = button('btn-wood btn-small start-other', 'Try another', () => { seed = Math.floor(Math.random() * SEEDS); redraw(); }, 'move');
  const facts = h('p', { class: 'start-facts', role: 'status' }), said = h('p', { class: 'hint', role: 'status' });
  const code = h('input', { type: 'text', class: 'link-field start-code', 'aria-label': 'Code of the map', maxlength: 8, autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', enterkeyhint: 'done' });
  const field = h('div', { class: 'start-random' }, 
    h('span', { class: 'start-code-box' }, h('span', {}, 'Map code'), code), button('btn-plain btn-small', 'Copy', copy), said);
  function tell() {
    const { lands, ranks } = landsFor(startOf(chosen)), size = lands[0].size, islands = lands.filter(l => l.kind).length, last = ranks.at(-1);
    setText(facts, tx`Home: ${size} × ${size} tiles. ${islands} islands. The ${last.name ?? 'Crown of Hearts'} asks for ${last.population} people.`);
    setText(words, STARTS.find(s => s.id === chosen).text);
    field.hidden = other.hidden = chosen !== 'random';
    draw(chosen);
  }
  let ready = false; // the dialog opens first
  function draw(id) {
    if (!ready) return;
    const picture = viewOf(startOf(id));
    show(cards.find(c => c.id === id).map, picture); if (id === chosen) show(big, picture);
  }
  function redraw() { if (chosen !== 'random') draw('random'); code.value = codeOf(seed); setText(said, ''); tell(); }
  async function copy() {
    try { await navigator.clipboard.writeText(codeOf(seed)); } catch { code.focus(); code.select(); if (!document.execCommand('copy')) return; }
    setText(said, 'Copied. Whoever types this code gets the same land.');
  }
  code.addEventListener('input', () => {
    const typed = seedOf(code.value);
    if (typed === null) return setText(said, code.value.trim().length < 4 ? '' : 'There is no map with this code.');
    const at = code.selectionStart; seed = typed; redraw(); code.setSelectionRange(at, at);
  });
  code.addEventListener('blur', () => { if (seedOf(code.value) === null) redraw(); });
  code.addEventListener('focus', () => code.select());
  code.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); code.blur(); } });
  redraw();
  const choice = dropdown('Old friends across the sea', [...friends, { id: '', name: 'Nobody' }], old ?? '', id => { old = id || null; });
  const danger = h('p', { class: 'hint', role: 'status' }), tellDanger = () => setText(danger, DIFFICULTIES[difficulty].text);
  const rules = Object.entries(DIFFICULTIES).map(([key, d]) => h('label', { class: 'choice' }, h('input', { type: 'radio', name: 'difficulty', value: key, checked: key === difficulty, onchange: () => { difficulty = key; tellDanger(); } }), h('span', {}, d.name)));
  tellDanger();
  const dialog = openDialog({
    title: 'Start a new kingdom', cls: 'dialog-new', onDismiss: onBack,
    body: h('div', { class: 'dialog-body' }, note && h('p', { class: 'hint' }, note),
      h('fieldset', { class: 'starts' }, h('legend', { class: 'sr' }, 'Where shall it stand?'), h('div', { class: 'start-scene' }, big, h('div', { class: 'start-words' }, words, facts, other)), cards.map(c => c.el)), field,
      friends.length > 0 && h('div', { class: 'start-old' }, h('span', {}, 'Old friends across the sea'), choice.el),
      h('fieldset', { class: 'choices' }, h('legend', {}, 'How dangerous may your neighbours be?'), rules), danger),
    actions: [{ label: 'Go back', cls: 'btn-plain', run: onBack }, { label: 'Start', cls: 'btn-rose', icon: 'love', focus: true, run: () => onStart(difficulty, startOf(chosen), old) }],
  });
  // One picture at a time, with room to breathe between them.
  const queue = [chosen, ...STARTS.map(s => s.id).filter(id => id !== chosen)];
  const next = () => { if (!dialog.isConnected || !queue.length) return; ready = true; draw(queue.shift()); setTimeout(next, 160); };
  setTimeout(next, 320);
  return dialog;
}
