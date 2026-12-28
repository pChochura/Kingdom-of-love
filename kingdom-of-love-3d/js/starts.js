// The page where a kingdom begins: on which land, and how dangerous the rivals may be. Every land shows a small map of itself, drawn flat.
import { DIFFICULTIES } from './game.js';
import { h, button, setText } from './dom.js';
import { STARTS, SEEDS, landsFor, codeOf, seedOf } from './lands.js';
import { tx } from './lang.js';

const WIDTH = 62, HEIGHT = 44, EDGE = 4; // tiles a map shows at least, and the sea it leaves around the outer shores
const GROUND = { home: '#8fbe58', plain: '#a9cb68', rich: '#5a9a48', rock: '#b0a797', coral: '#f3d58f' }, SNOW = { home: '#e9f1f6', plain: '#e9f1f6', rich: '#cfe0d3', rock: '#c3c6cb', coral: '#f0e6cd' };
const round = n => Math.round(n * 100) / 100;
/** What stands on an island of each kind, around its middle, in a box from -1 to 1. */
const SIGNS = {
  home: '<path d="M0 .8C-.9 .1-1-.2-1-.5c0-.6.8-.9 1-.2.200-.7 1-.4 1 .2 0 .3-.1.600-1 1.300z" fill="#d93a55"/>',
  rich: '<g fill="#7a3b69"><circle cx="-.45" cy="-.35" r=".42"/><circle cx=".45" cy="-.35" r=".42"/><circle cy=".4" r=".42"/></g>',
  rock: '<path d="M-1 .7L-.3-.7.200 0 .5-.4 1 .7z" fill="#6f675b"/>',
  coral: '<circle r=".62" fill="#fff" stroke="#d98a7c" stroke-width=".26"/>',
};
/** A map as the text of an SVG: home and the islands. The rivals are left out: they lie far off, on every map. */
export function mapOf(start) {
  const lands = landsFor(start).lands.filter(l => !l.rival && !l.old), low = k => Math.min(...lands.map(l => l[k])) - EDGE, high = k => Math.max(...lands.map(l => l[k] + l.size)) + EDGE;
  const wide = Math.max(WIDTH, high('x') - low('x'), (high('y') - low('y')) * WIDTH / HEIGHT), tall = wide * HEIGHT / WIDTH, paint = start.id === 'winter' ? SNOW : GROUND;
  const x = (low('x') + high('x') - wide) / 2, y = (low('y') + high('y') - tall) / 2;
  const land = l => {
    const kind = l.kind ?? 'home', rim = l.kind ? 1 : 1.7, box = (more, r, fill) => `<rect x="${l.x - more}" y="${l.y - more}" width="${l.size + 2 * more}" height="${l.size + 2 * more}" rx="${r}" fill="${fill}"/>`;
    const sign = SIGNS[kind], s = l.kind ? 1.35 : 2.4;
    return box(rim + 0.9, rim + 1.4, '#a5dde0') + box(rim, rim + 0.6, '#f0dcae') + box(0, 0.8, paint[kind]) + (sign ? `<g transform="translate(${round(l.x + l.size / 2)} ${round(l.y + l.size / 2)}) scale(${s})">${sign}</g>` : '');
  };
  return `<svg class="map" viewBox="${[x, y, wide, tall].map(round).join(' ')}" aria-hidden="true" focusable="false"><rect x="${round(x)}" y="${round(y)}" width="${round(wide)}" height="${round(tall)}" fill="#6fbecb"/>${lands.map(land).join('')}</svg>`;
}

let difficulty = 'normal', chosen = 'classic', seed = Math.floor(Math.random() * SEEDS); // as they were left when the page opens again
/**
 * openDialog: from the interface. note: what becomes of the kingdom there is. onBack: when the player changes their mind.
 * friends: [{ id, name }], the retired kingdoms that can lie across the sea; old: the id of the one chosen at first, or null.
 * onStart(difficulty, start, old): begins the kingdom.
 */
export function showStarts({ openDialog, note, friends = [], old = null, onStart, onBack }) {
  const startOf = id => id === 'random' ? { id, seed } : { id };
  const picture = id => { const s = h('span', { class: 'start-map' }); s.innerHTML = mapOf(startOf(id)); return s; };
  const cards = STARTS.map(s => { const map = picture(s.id); return { ...s, map, el: h('label', { class: 'start' }, map, h('span', { class: 'start-words' }, h('b', {}, h('input', { type: 'radio', name: 'start', value: s.id, checked: s.id === chosen, onchange: () => { chosen = s.id; tell(); } }), s.name), h('span', {}, s.text))) }; });
  const facts = h('p', { class: 'start-facts', role: 'status' }), said = h('p', { class: 'hint', role: 'status' });
  const code = h('input', { type: 'text', class: 'link-field start-code', 'aria-label': 'Code of the map', maxlength: 8, autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', enterkeyhint: 'done' });
  const field = h('div', { class: 'start-random' }, button('btn-wood btn-small', 'Try another', () => { seed = Math.floor(Math.random() * SEEDS); redraw(); }, 'move'),
    h('span', { class: 'start-code-box' }, h('span', {}, 'Map code'), code), button('btn-plain btn-small', 'Copy', copy), said);
  function tell() {
    const { lands, ranks } = landsFor(startOf(chosen)), size = lands[0].size, islands = lands.filter(l => l.kind).length, last = ranks.at(-1);
    setText(facts, tx`Home: ${size} × ${size} tiles. ${islands} islands. The ${last.name ?? 'Crown of Hearts'} asks for ${last.population} people.`);
    field.hidden = chosen !== 'random';
  }
  function redraw() { cards.find(c => c.id === 'random').map.innerHTML = mapOf({ id: 'random', seed }); code.value = codeOf(seed); setText(said, ''); tell(); }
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
  const choice = h('select', { onchange: () => { old = choice.value || null; } }, [...friends, { id: '', name: 'Nobody' }].map(f => h('option', { value: f.id, selected: f.id === (old ?? '') }, f.name)));
  const rules = Object.entries(DIFFICULTIES).map(([key, d]) => h('label', { class: 'difficulty' }, h('input', { type: 'radio', name: 'difficulty', value: key, checked: key === difficulty, onchange: () => { difficulty = key; } }), h('span', {}, h('b', {}, d.name), h('span', {}, d.text))));
  return openDialog({
    title: 'Start a new kingdom', cls: 'dialog-new', onDismiss: onBack,
    body: h('div', { class: 'dialog-body' }, note && h('p', { class: 'hint' }, note),
      h('fieldset', { class: 'starts' }, h('legend', {}, 'Where shall it stand?'), cards.map(c => c.el)), facts, field,
      friends.length > 0 && h('label', { class: 'start-old' }, h('span', {}, 'Old friends across the sea'), choice),
      h('fieldset', { class: 'difficulties' }, h('legend', {}, 'Two rivals wake up when you become a City. How dangerous may they be?'), rules),
      h('p', { class: 'hint' }, 'On Normal and Hard you also choose what your buildings become at level 4.')),
    actions: [{ label: 'Go back', cls: 'btn-plain', run: onBack }, { label: 'Start', cls: 'btn-rose', icon: 'love', focus: true, run: () => onStart(difficulty, startOf(chosen), old) }],
  });
}
