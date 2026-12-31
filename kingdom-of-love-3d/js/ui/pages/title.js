// The title screen, a new kingdom, and the pages at the end of one.
import { tr, tx } from '../../language/lang.js';
import { RANKS } from '../../rules/game.js';
import { keeps, list as shelved } from '../../saves/shelf.js';
import { album } from '../../saves/town.js';
import { createBattleUI } from '../map/battle.js';
import { button, calm, cash, days, h, icon, lovePercent } from '../dom.js';
import { createRest } from './rest.js';
import { showShare } from './share.js';
import { showStarts } from './starts.js';

/** The first page and the last ones. */
export function addTitle(ui) {
  const { viewOf, onShare, onRest, onWake, onOpen, onNew, onContinue, root, thumb, layout, openDialog, daily, guide, fair, account, old, retire, showKingdom,
    needs, languageButtons, showMove } = ui;
  const rest = createRest({ root, openDialog, onRest, onWake, onOpen }), battle = createBattleUI({ root, openDialog });

  // ---------- start and end ----------
  ui.title = null;
  function showTitle({ hasSave = false, onContinue: go = onContinue, onNew: start = onNew } = {}) {
    ui.foldNote(); ui.closeToast(); ui.fresh = [];
    ui.title?.remove(); ui.closeBuild(); ui.hidePlacing(); ui.hideFigureMenu();
    const primary = hasSave ? button('btn-rose btn-big', 'Continue', () => go?.(), 'love') : button('btn-rose btn-big', 'Start a new kingdom', () => showNew(start), 'love');
    const others = [hasSave && button('btn-plain title-new', 'Start a new kingdom', () => showNew(start, waits())), shelved().length > 0 && button('btn-plain title-shelf', 'Saved kingdoms', () => rest.showShelf(hasSave ? ui.lastGame : null))].filter(Boolean);
    ui.title = h('section', { class: 'title', tabindex: -1, 'aria-labelledby': 'game-title' },
      h('div', { class: 'sign board' }, h('h1', { id: 'game-title' }, h('span', {}, 'Kingdom '), h('span', { class: 'of-love' }, 'of L', h('span', { class: 'sr' }, 'o'), icon('heart', 'title-heart'), 've'))),
      h('div', { class: 'title-foot' }, !others.length && h('p', { class: 'pitch' }, 'Grow a hamlet into a kingdom of islands where people love to live.'),
        h('div', { class: 'title-actions' }, primary, album().open && button('btn-wood title-town', 'Town of the Day', () => daily.showToday(hasSave), 'heart'), others.length > 0 && h('div', { class: 'title-others' }, others)),
        h('div', { class: 'title-small' }, languageButtons('title-link'), button('title-link', 'Move to another browser', () => showMove(hasSave), 'move'), fair.served && button('title-link', 'World Fair', fair.showFair, 'flags'), account.shown() && button('title-link', 'Online kingdoms', account.show, 'cloud'))));
    root.append(ui.title); root.classList.add('on-title'); layout();
    ui.title.focus({ preventScroll: true });
  }
  function hideTitle() {
    if (!ui.title) return;
    const old = ui.title; ui.title = null; old.inert = true; root.classList.remove('on-title'); layout();
    const gone = old.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: calm() ? 1 : 350, fill: 'forwards' });
    gone ? gone.finished.then(() => old.remove(), () => old.remove()) : old.remove();
    ui.pumpToasts();
  }

  /** People, love and money today, and what else the night brought. */
  const endFacts = (game, news) => [h('dl', { class: 'end-facts' }, [['people', 'People', String(game.population)], ['heart', 'Love', `${lovePercent(game.love)}%`], ['coin', 'Money', cash(game.money)]].map(([i, label, value]) => h('div', {}, icon(i), h('dd', {}, value), h('dt', {}, label)))),
    news.length > 0 && h('ul', { class: 'lines' }, news.map(l => ui.lineItem(l)))];
  /** The morning on which the last of the seven wonders is finished. */
  function showFinale(game) {
    const news = ui.wonLines; ui.wonLines = [];
    ui.foldNote(); ui.closeToast(); ui.closeBuild(); ui.hidePlacing(); ui.hideFigureMenu();
    const dialog = openDialog({
      title: 'Kingdom of the Seven Wonders', cls: 'dialog-end won', dismissible: false,
      body: h('div', { class: 'dialog-body' }, h('div', { class: 'end-wonders' }, game.wonders.list.map(w => thumb(w.type))),
        h('p', { class: 'describe' }, tx`On day ${game.day} the last of the seven was finished. Ships come from every shore to see them, and from today your kingdom carries their name.`),
        h('p', { class: 'describe' }, 'Royal wishes come back every spring. The board now shows the one of this year.'), endFacts(game, news)),
      actions: [{ label: 'Show your kingdom', cls: 'btn-wood', icon: 'guest', run: () => share(game) }, { label: 'Go on', cls: 'btn-rose', icon: 'love', focus: true }],
    });
    if (!calm()) dialog.querySelector('.paper').prepend(confetti(18));
  }

  function showEnd(options) {
    const { won, game, onContinue: go = onContinue } = options, rank = RANKS[game.rank], last = game.rank === RANKS.length - 1, next = RANKS[game.rank + 1], news = won ? ui.wonLines : [];
    const fallen = !won && game.homeLost; // hard: a rival took the home island
    ui.foldNote(); ui.closeToast(); ui.fresh = ui.fresh.filter(e => e.kind !== 'rank');
    ui.closeBuild(); ui.hidePlacing(); ui.hideFigureMenu();
    const dream = won && last && game.wonders?.built < game.wonders?.list.length; // what is left to do after the last crown
    const dialog = openDialog({
      title: fallen ? 'Your home has fallen' : !won ? 'Love has run out' : rank.rivals ? rank.name === 'Crown of Hearts' ? 'The Crown of Hearts is yours' : tx`The ${rank.name} is yours` : rank.islands ? 'You united the Isles of Love' : 'You built the Kingdom of Love', cls: `dialog-end ${won ? 'won' : 'lost'}`, dismissible: false,
      body: h('div', { class: 'dialog-body' }, icon(won ? 'crown' : 'broken', 'end-icon'),
        h('p', { class: 'describe' }, won ? dream ? tx`Songs about day ${game.day} are sung on every shore. One dream is left: the Seven Wonders, each on an island of its own.` : last ? tx`Songs about day ${game.day} are sung on every shore, and life here goes on.` : tx`It took you ${days(game.day)}. ${tx`Next: ${next.name}. ${needs(next)}.`}` : fallen ? tx`On day ${game.day} foreign soldiers took the last of your land. Towers, walls and good friends keep them away.` : tx`Your people packed their things on day ${game.day}. Trees and ponds near houses keep them happy for longer.`),
        won && guide.tale(game, rank.name),
        won && h('p', { class: 'describe' }, 'Every year you may now choose a royal wish and win a keepsake for your town. Look into “Your kingdom”.'),
        won && h('p', { class: 'describe' }, 'And every day a small Town of the Day now waits for you on the title screen.'),
        endFacts(game, news)),
      actions: won
        ? [old.canRetire(game) && { label: 'Retire', cls: 'btn-plain', run: () => retire(game, () => showEnd(options)) }, { label: 'Start a new kingdom', cls: 'btn-plain', run: () => confirmEnd(options) }, dream && { label: 'See the wonders', cls: 'btn-wood', icon: 'tower', run: () => { ui.wonLines = []; go?.(); showKingdom(game, 'wonders'); } }, { label: 'Go on', cls: 'btn-rose', icon: 'love', run: () => { ui.wonLines = []; go?.(); }, focus: true }].filter(Boolean)
        : [...shelved().length ? [{ label: 'Saved kingdoms', cls: 'btn-plain', run: () => rest.showShelf(null, () => showEnd(options)) }] : [], { label: 'Start a new kingdom', cls: 'btn-rose', icon: 'love', run: () => showNew(options.onNew ?? onNew, '', () => showEnd(options)), focus: true }],
    });
    if (won && !calm()) dialog.querySelector('.paper').prepend(confetti(18));
  }
  // Declining to start over after a win leads back to the win screen, so the choice is never lost.
  const confirmEnd = options => showNew(options.onNew ?? onNew, waits(), () => showEnd(options));
  const waits = () => keeps() && 'Your present kingdom then waits for you under "Saved kingdoms".';
  const share = game => showShare(openDialog, game, onShare(), fair.served && (() => fair.showSharing()));
  /** What is chosen here holds for the whole kingdom. note: what becomes of the kingdom there is. leaving: { id, name } of the one that retires now. */
  function showNew(start, note, onBack, leaving) {
    const friends = shelved().filter(k => k.retired && !k.damaged).map(k => ({ id: k.id, name: `${k.name || tr(k.rank || 'A kingdom')} (${tx`year ${k.year}`})` }));
    if (leaving) friends.unshift({ id: leaving.id, name: leaving.name || 'The kingdom you leave' });
    showStarts({ openDialog, viewOf, note, friends, old: leaving?.id, onBack, onStart: start });
  }
  const confetti = n => h('div', { class: 'confetti', 'aria-hidden': 'true' }, Array.from({ length: n }, (_, i) => {
    const s = icon(i % 3 ? 'heart' : 'coin');
    s.style.cssText = `left:${(i * 61.8) % 100}%;animation-delay:${(i * 0.37) % 1.9}s;animation-duration:${2.4 + (i * 0.53) % 1.6}s;--spin:${i % 2 ? 160 : -160}deg`;
    return s;
  }));
  Object.assign(ui, { rest, battle, showTitle, hideTitle, showFinale, showEnd, share, showNew, confetti });
}
