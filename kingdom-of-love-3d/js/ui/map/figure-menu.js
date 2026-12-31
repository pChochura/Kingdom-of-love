// The menu of a figure on the map.
import { tr, tx } from '../../language/lang.js';
import { lendsOf } from '../../rules/bank.js';
import { TYPES } from '../../rules/game.js';
import { kindOf } from '../../rules/kingdom.js';
import { visited } from '../../saves/visit.js';
import { BETTER_ROADS, cash, clamp, days, dec, h, icon, iconButton, nameOf, nounOf, setText } from '../dom.js';

/** The menu of a figure on the map. */
export function addFigureMenu(ui) {
  const { root, compact, drop, layout, side, keys, mega, lifeMeter, limitOf, notesOf, savesFor, gainText, guide, showKingdom, showArmy, showFestival, hideAgain } = ui;
  // ---------- figure menu ----------
  ui.menu = null;
  /** at, of: which one of its kind it is. onStep(by): goes to the one before or after; from: the step that led here. */
  function showFigureMenu(game, figure, { at = 1, of = 1, from, onStep, onUpgrade, onRaise, onChoose, onFirst, onInfo, onShips, onSprinkler, onDestroy, onMove, onBetter, onClose } = {}) {
    const where = ui.menu && { x: ui.menu.x, y: ui.menu.y }, t = TYPES[figure.type];
    hideFigureMenu(); hideAgain();
    const name = h('b', { class: 'menu-name' }), level = h('span', { class: 'menu-level' }), life = h('div', { class: 'menu-life' }), limit = h('p', { class: 'menu-limit' }), limitText = h('span');
    limit.append(icon('alert'), icon('coin'), limitText);
    const said = h('p', { class: 'menu-said', role: 'status', hidden: true }), brings = h('p'), next = h('p'), notes = h('div', { class: 'menu-notes' }), facts = h('div', { class: 'menu-facts' }, brings, next, notes), hint = !visited && guide.hint(game, ['dry'], figure);
    const cost = h('small', {}), action = (cls, label, i, run, extra) => h('button', { type: 'button', class: `menu-btn ${cls}`, onclick: () => run?.() }, icon(i), h('span', {}, label), extra);
    const up = action('menu-up', 'Upgrade', 'up', onUpgrade, cost), destroy = t.keepsake ? action('menu-back', 'Take back', 'undo', onDestroy) : action('menu-destroy', t.digs ? 'Dig out' : 'Destroy', 'destroy', onDestroy), choose = action('menu-choose', 'Decide what it becomes', 'star', onChoose);
    const sprinkler = action('', 'Sprinkler', 'drop', onSprinkler), betterCost = h('small'), better = action('menu-better', '', 'up', () => onBetter?.(better.dataset.type), betterCost), betterText = better.querySelector('span:not(.icon)');
    const first = action('', 'Staff first', 'people', () => onFirst?.(!figure.first)); first.title = tr('When there are too few people, this place gets its workers before others.');
    const special = t.mega && mega.buttonsFor(figure, action, () => ui.lastGame);
    const dismiss = () => { hideFigureMenu(); onClose?.(); }, info = action('', 'Info', 'info', onInfo), raise = onRaise && action('', 'Raise trees', 'leaf', onRaise), move = onMove && action('', 'Move', 'move', onMove), shut = iconButton('menu-close', 'Close', 'close', dismiss);
    const many = nounOf(kindOf(figure), true), step = (by, label, cls) => onStep && iconButton(`menu-step ${cls}`, label, 'arrow', () => onStep(by));
    const back = step(-1, tx`The one before, of your ${many}`, 'back'), on = step(1, tx`The next one, of your ${many}`, '');
    const box = h('section', { class: 'figure-menu board', 'aria-label': nameOf(figure) },
      h('div', { class: 'menu-head' }, h('div', { class: 'menu-title' }, name, level), back, on, shut), life, limit, said, facts, hint,
      visited ? h('div', { class: 'menu-rows' }, h('div', { class: 'menu-row' }, info)) : h('div', { class: 'menu-rows' }, choose, h('div', { class: 'menu-row' }, special?.list, up, better, raise, first, onShips && action('', 'Ships', 'ship', onShips), figure.type === 'Plaza' && action('', 'Festival', 'flags', () => showFestival(ui.lastGame)), figure.type === 'Barracks' && action('', 'Army', 'shield', () => showArmy(ui.lastGame)), figure.type === 'Bank' && action('', 'Loan', 'coin', () => showKingdom(ui.lastGame, 'bank')), info),
        h('div', { class: 'menu-row menu-more' }, sprinkler, move, destroy)));
    for (const [b, key] of [[up, 'upgrade'], [better, 'upgrade'], [choose, 'choose'], [first, 'first'], [raise, 'raise'], [move, 'move'], [destroy, 'destroy'], [info, 'info'], [back, 'before'], [on, 'after'], [shut, 'Esc']]) keys.mark(b, key);
    const update = g => {
      const info = g.upgradeInfo(figure), held = limitOf(g, figure, info), made = g.production(figure), open = g.choosing && t.paths && figure.level > 3 && !figure.path, way = figure.path && tr(t.paths.find(p => p.id === figure.path).name);
      const short = !held && !info.ok && savesFor(g, figure) && cash(Math.ceil(info.cost - g.money));
      setText(limitText, short ? tx`${short} short. Saving up.` : held); limit.hidden = !held && !short; limit.classList.toggle('saves', Boolean(short));
      sprinkler.hidden = !onSprinkler || !g.sprinklerAt(figure.x, figure.y);
      setText(name, nameOf(figure)); setText(level, [t.mega ? mega.stateOf(figure) : t.noLevels ? '' : tx`Level ${figure.level}`, of > 1 && tx`${at} of ${of}`, way].filter(Boolean).join(' · '));
      const now = gainText(made.money * g.incomeFactor, made.love), more = info.cost !== undefined && gainText(info.gain.money, info.gain.love), room = info.gain?.people;
      setText(brings, now ? tx`Brings ${now} a day` : ''); brings.hidden = !now;
      setText(next, info.cost === undefined ? t.noLevels || t.selfGrows ? '' : 'Highest level' : figure.level === 3 && t.paths && g.choosing ? 'Level 4: you choose what it becomes' : tx`Level ${figure.level + 1}: ${[more && tx`${more} a day`, room > 0 && tx`room for ${room} more`, figure.type === 'Bank' && tx`it lends ${days(lendsOf({ level: figure.level + 1 }).days)} of income`].filter(Boolean).join(', ') || 'no more income here'}${info.payback ? tx`, paid back in ${days(info.payback)}` : ''}.${info.perk ? ` ${tr(info.perk)}` : ''}`);
      // A road is not raised but built over, one tile or a whole row at a time.
      const road = figure.type === 'Road' ? BETTER_ROADS.find(b => TYPES[b].lays === figure.level + 1 && g.unlocked(b)) : null;
      better.hidden = !road;
      first.hidden = !g.jobsOf(figure) || !g.crews && !figure.first; first.setAttribute('aria-pressed', String(Boolean(figure.first))); // while everybody has work there is nothing to choose
      if (road) { better.dataset.type = road; setText(next, tx`Next level: ${nameOf(road)}. You build it over this one, from the build menu.`); setText(betterText, nameOf(road)); setText(betterCost, cash(g.price(road, figure.x, figure.y))); }
      next.hidden = visited || !next.textContent; if (visited) limit.hidden = true;
      const told = notesOf(g, figure).filter(n => n.cls !== 'later'); // what is not there yet is told in the info dialog
      notes.replaceChildren(...told.map(n => h('p', { class: `menu-note ${n.cls}` }, icon(n.icon), h('span', {}, h('b', {}, n.label, ': '), n.value, n.hint && h('span', { class: n.value ? 'menu-hint' : '' }, n.value && '. ', n.hint)))));
      notes.hidden = !told.length; facts.hidden = brings.hidden && next.hidden && notes.hidden;
      choose.hidden = !open; special?.update(g);
      up.hidden = info.cost === undefined; // no next level at all
      if (!up.hidden) { setText(cost, cash(info.cost)); up.classList.toggle('blocked', !info.ok); short ? up.setAttribute('aria-pressed', 'true') : up.removeAttribute('aria-pressed'); up.title = tr(info.reason || ''); }
      destroy.hidden = !g.destroyInfo(figure);
      life.hidden = !t.maxLife;
      if (t.maxLife) life.replaceChildren(lifeMeter(g, figure), h('span', {}, tx`${dec(figure.life)} of ${g.maxLife(figure)}`), ...(g.watered(figure) ? [icon('drop')] : []));
    };
    ui.menu = { figure, update, dismiss, said, el: box, x: where?.x ?? (compact.matches ? 0 : innerWidth / 2), y: where?.y ?? (compact.matches ? 0 : innerHeight / 2), w: 0, h: 0 };
    if (compact.matches) ui.foldNote(true); // no room for both
    update(game); root.append(box); layout();
    ui.menu.sizes = new ResizeObserver(() => { if (ui.menu?.el !== box) return; ui.menu.w = box.offsetWidth; ui.menu.h = box.offsetHeight; root.style.setProperty('--sheet', ui.menu.h + 'px'); moveFigureMenu(ui.menu.x, ui.menu.y); });
    ui.menu.sizes.observe(box);
    if (!compact.matches) { ui.menu.w = box.offsetWidth; ui.menu.h = box.offsetHeight; ui.menu.clear = clearOf(); } // a sheet has its place already
    moveFigureMenu(ui.menu.x, ui.menu.y);
    if (from) (from < 0 ? back : on)?.focus({ preventScroll: true });
  }
  /** Says in the menu what an upgrade brought. The menu stays open for the next one. */
  function tellUpgrade(figure, { money, love, people: room = 0 }) {
    if (ui.menu?.figure !== figure) return;
    const got = [gainText(money, love) && tx`${gainText(money, love)} a day`, room > 0 && tx`room for ${room} more`].filter(Boolean).join(', ');
    ui.menu.said.replaceChildren(icon('check'), h('span', {}, tx`Now level ${figure.level}${got ? `: ${got}` : ''}`)); ui.menu.said.hidden = false;
  }
  /** Where the menu of a building may lie on a large screen: right of the board, below the tools, and below the notices where it reaches them. */
  function clearOf() {
    const rect = el => el.getBoundingClientRect(), notices = [...side.children].filter(c => c.offsetHeight).map(rect);
    return { edge: Math.round(rect(root.querySelector('.hud')).right) + 12, tools: Math.round(rect(root.querySelector('.tools')).bottom) + 12, side: Math.min(...notices.map(r => r.left)) - 8, notices: Math.round(Math.max(0, ...notices.map(r => r.bottom))) + 10 };
  }
  // Runs every frame: sizes are cached so nothing here forces a layout.
  function moveFigureMenu(x, y) {
    if (!ui.menu || !Number.isFinite(x) || !Number.isFinite(y)) return;
    ui.menu.x = x; ui.menu.y = y;
    if (compact.matches) { if (ui.menu.last !== 'none') ui.menu.el.style.transform = ui.menu.last = 'none'; return; } // on a small screen it is a sheet at the bottom; innerWidth alone would force a layout
    const { edge, tools, side, notices } = ui.menu.clear, left = clamp(x - ui.menu.w / 2, edge, Math.max(edge, innerWidth - ui.menu.w - 8)), top = left + ui.menu.w > side ? notices : tools, low = innerHeight - ui.menu.h - ui.actionsTop, up = clamp(y - ui.menu.h - 14, Math.min(top, Math.max(10, low)), Math.max(top, low));
    const transform = `translate3d(${Math.round(left)}px, ${Math.round(up)}px, 0)`;
    if (transform !== ui.menu.last) ui.menu.el.style.transform = ui.menu.last = transform;
  }
  function hideFigureMenu() { if (!ui.menu) return; const { el: panel, sizes } = ui.menu; sizes?.disconnect(); ui.menu = null; drop(panel); }
  Object.assign(ui, { showFigureMenu, tellUpgrade, moveFigureMenu, hideFigureMenu });
}
