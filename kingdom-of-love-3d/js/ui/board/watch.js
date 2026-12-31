// What needs the player: the attention button with its card, arrows at the edge of the view, and the list of all buildings.
// Nothing here opens by itself.
import { tr, tx } from '../../language/lang.js';
import { TYPES, landAt } from '../../rules/game.js';
import { STANDS } from '../../rules/land/lands.js';
import { kindOf } from '../../rules/kingdom.js';
import { svg, line, h, icon, button, dropdown, iconButton, setText, clamp, cash, signedCash, signedLove, tone, days, nameOf, nounOf, maxLevel, plain } from '../dom.js';

const BELL = svg('<path d="M12 2.500c-4 0-6.500 3-6.500 7 0 4-1.200 5.500-2.500 7h18c-1.300-1.500-2.500-3-2.500-7 0-4-2.500-7-6.500-7z" fill="currentColor"/><path d="M9.300 18.500a2.800 2.800 0 0 0 5.400 0z" fill="currentColor"/>');
const LIST = svg('<path d="M3 4.500h4v4H3zM3 10h4v4H3zM3 15.500h4v4H3z" fill="currentColor"/>' + line('M11 6.500h10M11 12h10M11 17.500h10'));
const POINTER = svg('<path d="M4 3l17 9-17 9z" fill="currentColor"/>');
const KIND_ICONS = { dry: 'drop', dying: 'leaf', worn: 'tools', workers: 'people', idle: 'coin', love: 'broken', money: 'coin', cold: 'winter', goal: 'coin', hunger: 'sheaf' };
const OPEN_ICONS = { visitor: 'guest', wish: 'star', army: 'shield', sea: 'ship', people: 'people' };
const NATURE = Object.values(STANDS); // was there before anybody came
export const iconOf = t => KIND_ICONS[t.kind] ?? OPEN_ICONS[t.open] ?? 'alert';
const figuresOf = t => t.figures ?? (t.figure ? [t.figure] : []);
const own = (name, cls, label, run) => { const b = iconButton(`tool ${cls}`, label, 'info', run); b.firstElementChild.innerHTML = name; return b; };

export function createWatch({ root, thumb, openPanel, onFly, onHome, onOpen, onUpgrade }) {
  let game = null, troubles = [], day = 0;

  // ---------- the attention button and its card ----------
  let at = -1, id = null, seen = false, open = false; // the trouble looked at last, whether the player was taken there, and whether its card is up
  // Below the strip of a phone the bell only comes out for what is urgent, and counts only that.
  const all = h('span', { class: 'count-all' }), pressing = h('span', { class: 'count-urgent' }), count = h('span', { class: 'tool-count', hidden: true }, all, pressing);
  const attention = own(BELL, 'watch-btn', 'Nothing needs you', () => {
    if (!troubles.length) return void (open && !id ? close() : (id = null, at = -1, seen = false, open = true, draw()));
    go(seen ? at + 1 : Math.max(0, at), true);
  });
  attention.append(count);
  const listButton = own(LIST, 'list-btn', 'All buildings', () => game && openList());

  const sign = h('span', { class: 'watch-sign' }), words = h('span', { class: 'watch-words' }), place = h('span', { class: 'watch-place' });
  const look = h('button', { type: 'button', class: 'watch-look', onclick: () => troubles[at] && visit(troubles[at], true) }, sign, words);
  const step = (label, by, cls = '') => iconButton(`watch-step ${cls}`, label, 'arrow', () => go(at + by));
  const steps = h('div', { class: 'watch-steps' }, step('The one before', -1, 'back'), place, step('The next one', 1));
  const card = h('section', { class: 'watch-card', 'aria-label': 'What needs you', hidden: true }, look, iconButton('watch-close', 'Close', 'close', () => close()), steps);
  const said = h('p', { class: 'sr', role: 'status' });

  /** Shows a trouble. Only the attention button opens dialogs at once; leafing through the card must not. */
  function go(i, press) {
    if (!troubles.length) return;
    at = (i + troubles.length) % troubles.length; id = troubles[at].id; seen = open = true;
    draw(); setText(said, words.textContent);
    visit(troubles[at], press);
  }
  function visit(t, press) {
    const list = figuresOf(t);
    if (list.length) onFly?.([...list, ...(t.also ?? [])]);
    else if (press && t.open) onOpen?.(t.open);
  }
  function close() {
    const had = card.contains(document.activeElement);
    open = false; draw();
    if (had) attention.focus({ preventScroll: true });
  }
  function draw() {
    const t = troubles[at];
    card.hidden = !open;
    if (!open) return;
    card.classList.toggle('urgent', !!t?.urgent);
    const name = t ? iconOf(t) : 'check';
    if (sign.dataset.name !== name) { sign.dataset.name = name; sign.replaceChildren(icon(name)); }
    setText(words, t ? t.text : 'All is well. Nothing needs you now.');
    look.disabled = !t; look.title = !t ? '' : figuresOf(t).length ? tr('Show it') : tr('Open');
    steps.hidden = troubles.length < 2;
    setText(place, tx`${at + 1} of ${troubles.length}`);
  }

  /** The rest of the interface is built after this part, so the pieces find their places at the first refresh. */
  function settleIn() {
    root.querySelector('.side').prepend(card); // among the news it takes its own room instead of lying on top of them
    root.prepend(layer); root.append(said); // the arrows go below everything else
    const stale = new ResizeObserver(() => { blocks = null; });
    for (const el of root.querySelectorAll('.top > *, .side, .actions')) stale.observe(el);
    addEventListener('resize', () => { blocks = null; });
  }

  function refresh(g) {
    if (!game) settleIn();
    const other = g !== game;
    game = g; troubles = g.troubles;
    const urgent = troubles.filter(t => t.urgent).length, n = troubles.length, upTo99 = n => (n > 99 ? '99+' : String(n));
    count.hidden = !n; setText(all, upTo99(n)); setText(pressing, upTo99(urgent));
    attention.classList.toggle('urgent', urgent > 0);
    const label = n ? tx`${n} ${n === 1 ? 'thing needs' : 'things need'} you${urgent ? ', some of it soon' : ''}` : tr('Nothing needs you');
    attention.title = label; attention.setAttribute('aria-label', label);
    if (other) open = false;
    const now = troubles.findIndex(t => t.id === id);
    if (now >= 0) at = now;
    else if (!open && (other || day !== g.day)) { at = -1; id = null; seen = false; } // a new morning starts with the most urgent one
    else if (n) { at = clamp(at, 0, n - 1); id = open ? troubles[at].id : null; seen = false; } // solved: the next one stands in its place
    else if (id) { open = seen = false; id = null; at = -1; }
    day = g.day;
    draw();
    blocks = null;
  }

  // ---------- arrows at the edge of the view ----------
  const layer = h('div', { class: 'watch-arrows' }), arrows = [];
  let last = []; // the arrows as they were told
  let blocks = null; // what the arrows keep clear of; measured only when something may have changed
  const REACH = 32, EDGE = 38; // from the middle of an arrow to whatever is next to it, and to the edge of the screen
  function measure() {
    blocks = [...root.querySelectorAll('.hud, .wish, .tools, .watch-btn, .side > *, .actions > *, .placing, .figure-menu')].filter(e => e.offsetWidth && getComputedStyle(e).visibility !== 'hidden')
      .map(e => { const r = e.getBoundingClientRect(); return { l: r.left - REACH, r: r.right + REACH, t: r.top - REACH, b: r.bottom + REACH }; });
  }
  /** The nearest free spot: out of whatever covers it by the shortest way that stays on the screen. */
  function settle(x, y, taken) {
    const lo = EDGE, right = innerWidth - EDGE, low = innerHeight - EDGE;
    x = clamp(x, lo, right); y = clamp(y, lo, low);
    const all = [...blocks, ...taken.map(p => ({ l: p.x - 58, r: p.x + 58, t: p.y - 58, b: p.y + 58 }))];
    const inside = (x, y) => all.find(b => x > b.l && x < b.r && y > b.t && y < b.b);
    for (let i = 0; i < 6; i++) {
      const b = inside(x, y);
      if (!b) return { x, y };
      const ways = [[b.l, y], [b.r, y], [x, b.t], [x, b.b]].filter(([a, c]) => a >= lo && a <= right && c >= lo && c <= low).sort((p, q) => Math.hypot(p[0] - x, p[1] - y) - Math.hypot(q[0] - x, q[1] - y));
      if (!ways.length) return null;
      [x, y] = ways.find(([a, c]) => !inside(a, c)) ?? ways[0];
    }
    return null;
  }
  /** [{ id, x, y, angle, urgent, text }]: angle in radians, 0 to the right, clockwise. id 'home': the way back to the first island. */
  function setArrows(list) {
    last = list;
    if (!blocks && list.length) measure();
    const taken = [];
    for (let i = 0; i < Math.max(arrows.length, Math.min(4, list.length)); i++) {
      const o = i < 4 ? list[i] : null, spot = o && settle(o.x, o.y, taken);
      let a = arrows[i];
      if (!spot) { if (a && !a.el.hidden) a.el.hidden = true; continue; }
      taken.push(spot);
      if (!a) {
        a = arrows[i] = { id: null, sign: h('span', { class: 'arrow-sign' }), tip: h('span', { class: 'arrow-tip' }) };
        a.tip.innerHTML = POINTER;
        a.el = h('button', { type: 'button', class: 'watch-arrow', onclick: () => { if (a.id === 'home') return onHome?.(); const i = troubles.findIndex(t => t.id === a.id); if (i >= 0) go(i, true); } }, a.tip, a.sign);
        layer.append(a.el);
      }
      if (a.el.hidden) a.el.hidden = false;
      if (a.id !== o.id || a.text !== o.text) {
        const t = troubles.find(t => t.id === o.id);
        a.id = o.id; a.text = o.text; const home = o.id === 'home'; a.el.title = tr(o.text); a.el.setAttribute('aria-label', home ? tr(o.text) : tx`Show: ${o.text}`); a.el.classList.toggle('home', home);
        a.sign.replaceChildren(icon(home ? 'home' : t ? iconOf(t) : 'alert'));
      }
      const move = `translate3d(${Math.round(spot.x - 22)}px, ${Math.round(spot.y - 22)}px, 0)`, turn = `rotate(${o.angle.toFixed(2)}rad)`;
      if (a.move !== move) a.el.style.transform = a.move = move;
      if (a.turn !== turn) a.tip.style.transform = a.turn = turn;
    }
  }

  // ---------- the list of all buildings ----------
  const prefs = { filter: 'all', sort: 'name', down: false }; // kept while the game is open
  const COLUMNS = [['name', 'Building'], ['level', 'Level'], ['money', 'Money a day'], ['love', 'Love a day'], ['trouble', 'Problem'], ['upgrade', 'Next upgrade']].slice(0, onUpgrade ? 6 : 4); // a visitor has nothing to decide
  const FILTERS = [['all', 'All'], ['problems', 'Problems'], ['best', 'Best upgrades']];
  const FALLING = ['money', 'love']; // the most first

  function openList() {
    const view = createList();
    openPanel({ title: 'All buildings', cls: 'dialog-list', render: g => view.update(g) });
  }
  function createList() {
    let entries = [], shown = [];
    const rows = new Map();
    const shut = () => el.closest('dialog')?.shut();

    const cell = (cls, ...inner) => h('div', { class: `list-${cls}`, role: 'cell' }, inner);
    /** Too little to show counts as nothing. */
    const amount = (el, n, text) => { setText(el, n ? text(n) : '–'); el.className = tone(n); };
    const bring = (n, money, love) => { amount(n.money, Math.round(money), signedCash); amount(n.love, Math.abs(love) < 0.01 ? 0 : love, signedLove); };
    const numbers = () => { const level = h('span'), money = h('b'), love = h('b'); return { level, money, love, cells: [cell('level', level), cell('money', icon('coin'), money), cell('love', icon('heart'), love)] }; };

    function makeRow(f) {
      const key = `${f.x},${f.y}`, name = nameOf(f), { name: at = '' } = landAt(f.x, f.y) ?? {}, land = at === 'Home' && !onUpgrade ? 'First island' : at; // it is not the home of a visitor
      const n = numbers(), trouble = h('span'), note = h('small');
      const up = button('btn-small btn-wood', '', () => { onUpgrade?.(f); if (up.hidden || up.disabled) el.querySelector('.list-show').focus({ preventScroll: true }); }, 'up', { 'data-k': `up ${key}` }), price = up.lastElementChild;
      const show = () => { shut(); onFly?.(f); };
      const el = h('div', { class: 'list-row', role: 'row', onclick: e => { if (!e.target.closest('button, label')) show(); } }, 
        cell('name', h('button', { type: 'button', class: 'list-show', title: 'Show it on the map', 'data-k': `show ${key}`, onclick: show }, thumb(kindOf(f)), h('span', {}, h('b', {}, name), h('small', {}, land)))),
        n.cells, onUpgrade && [cell('trouble', trouble), cell('upgrade', up, note)]);
      return { el, update({ level, money, love, trouble: t, upgrade: u }) {
        setText(n.level, TYPES[f.type].noLevels ? '–' : tx`${level} of ${maxLevel(f.type)}`);
        bring(n, money, love);
        setText(trouble, t ? t.short : ''); trouble.title = t ? tr(t.text) : ''; trouble.className = t?.urgent ? 'loss' : ''; el.classList.toggle('troubled', !!t && !!onUpgrade);
        up.hidden = !u;
        if (u) { up.disabled = !!u.reason; setText(price, cash(u.cost)); up.setAttribute('aria-label', tx`Upgrade this ${name.toLowerCase()} for ${cash(u.cost)}`); }
        setText(note, noteOf(f, u)); note.title = tr(u?.reason ?? '');
      } };
    }
    const noteOf = (f, u) => !u ? (TYPES[f.type].noLevels ? 'Has no levels' : 'Highest level') : u.reason || (u.payback ? tx`Pays back in ${days(u.payback).replace(' ', '\u00a0')}` : u.love >= 0.01 ? tx`${signedLove(u.love)} love a day` : 'Does not pay back');

    const search = h('input', { type: 'search', class: 'build-search', placeholder: 'Search', 'aria-label': 'Search your buildings', autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'search', 'data-k': 'search', oninput: () => draw(true),
      onkeydown: e => { if (e.key === 'Escape' && search.value && !e.isComposing) { e.preventDefault(); clear(); } } });
    const clear = () => { search.value = ''; draw(true); search.focus(); };
    const wipe = iconButton('search-clear', 'Clear the search', 'close', clear);
    const choice = (key, label, run) => h('button', { type: 'button', class: 'choice', 'data-k': key, onclick: () => { run(); draw(true); } }, label);
    const filters = FILTERS.map(([id, label]) => choice(`filter ${id}`, label, () => { prefs.filter = id; }));
    const sortBy = key => { prefs.down = prefs.sort === key ? !prefs.down : FALLING.includes(key); prefs.sort = key; draw(); };
    const heads = COLUMNS.map(([key, label]) => h('div', { class: `list-${key}`, role: 'columnheader' }, h('button', { type: 'button', class: 'list-sort', 'data-k': `sort ${key}`, onclick: () => sortBy(key) }, label)));
    const picked = dropdown('Sort by', COLUMNS.map(([key, label]) => ({ id: key, name: tx`By ${label.toLowerCase()}` })), prefs.sort, key => { prefs.sort = null; sortBy(key); }, { 'data-k': 'sort' });
    const flip = iconButton('list-flip', 'Turn the order around', 'up', () => sortBy(prefs.sort), { 'data-k': 'flip' });
    const sorting = h('div', { class: 'list-sorting' }, picked.el, flip);
    const body = h('div', { class: 'list-body', role: 'rowgroup' }), none = h('p', { class: 'list-none' }), found = h('p', { class: 'sr', role: 'status' });
    const el = h('div', { class: `list ${onUpgrade ? '' : 'looking'}` }, h('div', { class: 'list-tools' }, h('div', { class: 'build-search-box' }, icon('search'), search, wipe), onUpgrade && h('div', { class: 'choices', role: 'group', 'aria-label': 'What to show' }, filters), sorting),
      h('div', { class: 'list-table', role: 'table', 'aria-label': 'All buildings' }, h('div', { class: 'list-row list-heads', role: 'row' }, heads), body), none, found);

    // What a column sorts by.
    const pays = e => (e.upgrade ? (e.upgrade.reason ? 1e6 : 0) + (e.upgrade.payback ?? (e.upgrade.love >= 0.01 ? 1e4 : 1e5)) : 1e7);
    const worry = e => (e.trouble ? e.trouble.urgent ? 0 : 1 : 2);
    const VALUE = { name: () => 0, level: e => e.level, money: e => e.money, love: e => e.love, trouble: worry, upgrade: pays };
    const order = (list, key, down) => { const v = new Map(list.map(e => [e, VALUE[key](e)])), d = down ? -1 : 1; return list.sort((a, b) => d * (v.get(a) - v.get(b) || (key === 'name' ? byName(a, b) : 0)) || byName(a, b)); };
    const byName = (a, b) => tr(nameOf(a.figure)).localeCompare(tr(nameOf(b.figure))) || a.place - b.place;

    function draw(top) {
      const query = plain(search.value), asked = query.split(' '), { filter, sort, down } = prefs, best = filter === 'best';
      wipe.hidden = !search.value; sorting.hidden = best;
      filters.forEach((b, i) => b.setAttribute('aria-pressed', String(FILTERS[i][0] === filter)));
      heads.forEach((b, i) => { const on = !best && COLUMNS[i][0] === sort; on ? b.setAttribute('aria-sort', down ? 'descending' : 'ascending') : b.removeAttribute('aria-sort'); b.firstElementChild.disabled = best; });
      picked.value = sort; flip.classList.toggle('down', down);
      shown = entries.filter(e => (filter !== 'problems' || e.trouble) && (!best || e.upgrade && !e.upgrade.reason && (e.upgrade.payback || e.upgrade.love >= 0.01)) && (!query || asked.every(w => e.words.includes(` ${w}`))));
      order(shown, best ? 'upgrade' : sort, !best && down);

      const list = [];
      const add = e => { let r = rows.get(e.figure); if (!r) rows.set(e.figure, r = makeRow(e.figure)); if (r.entry !== e) r.update(r.entry = e); list.push(r.el); };
      shown.forEach(add);
      if (list.length !== body.children.length || list.some((r, i) => body.children[i] !== r)) {
        const focused = body.contains(document.activeElement) && document.activeElement;
        body.replaceChildren(...list);
        if (focused?.isConnected) focused.focus({ preventScroll: true });
      }
      none.hidden = shown.length > 0;
      setText(none, query ? tx`Nothing matches “${search.value.trim()}”.` : filter === 'problems' ? 'No problems. All is well.' : best ? 'No upgrade is within reach today.' : 'Nothing built yet.');
      setText(found, query ? tx`${shown.length} found` : '');

      if (top) { const paper = el.closest('.paper'); if (paper) paper.scrollTop = 0; }
    }
    return { update(g) {
      const here = new Set(g.figures);
      entries = g.ledger().filter(e => !NATURE.includes(e.figure.type)).map((e, place) => ({ ...e, place, level: e.figure.level, words: ` ${plain(`${tr(nameOf(e.figure))} ${tr(nounOf(kindOf(e.figure), true))} ${tr(e.land?.name ?? e.land)} ${tr(e.trouble?.short ?? '')}`)}` }));
      for (const f of rows.keys()) if (!here.has(f)) rows.delete(f);
      draw();
      return el;
    } };
  }

  const hide = on => { root.classList.toggle('watch-away', !!on); blocks = null; requestAnimationFrame(() => setArrows(last)); }; // a panel came or went
  return { button: attention, listButton, refresh, hide, setArrows };
}
