// The pages of "Your kingdom": goals, people, chores, ranks, and ideas for what to do next.
import { tr, tx } from '../../language/lang.js';
import { createAccount } from '../../online/account.js';
import { createFair } from '../../online/fair.js';
import { onOnline } from '../../online/online.js';
import { CHORES, DEEDS, ISLANDS, LANDS, MOODS, RANKS } from '../../rules/game.js';
import { playing } from '../../saves/shelf.js';
import { visited } from '../../saves/visit.js';
import { createBank } from './bank.js';
import { allowed, button, cash, h, icon, iconButton, mayFight, nameOf, nounOf, num, people, percent, rewardParts, toggle } from '../dom.js';
import { createGuide } from './guide.js';
import { createOld } from './old-kingdom.js';
import { createPeople } from './people.js';
import { createReign } from './reign.js';
import { createTaxes } from './taxes.js';

/** The pages of "Your kingdom". */
export function addKingdom(ui) {
  const { onHome, onSelect, onPhoto, onVisitFair, onOpenOnline, onOpen, onVisit, onChores, onQuick, onFly, onReplant, onSave, onAdvice, onRoyal, onProject,
    onBorrow, onPayOff, onRetire, onGuide, exampleView, thumb, meter, row, entry, openDialog, openPanel, pageLink, orderButton, wonders, menuButton, nextButton,
    actions, guideSpot, buildButton } = ui;
  /** Three ideas with a reason. Working them out takes a moment, so the dialog opens first. */
  function showAdvice() {
    let ideas = null, search = null;
    openPanel({
      title: 'What next?', cls: 'dialog-advice', render: game => {
        if (!ideas) search = null; // something changed, so it looks again
        if (!ideas) return h('p', { class: 'describe' }, 'Looking around…');
        if (!ideas.length) return h('p', { class: 'describe' }, 'Nothing you could pay for soon would bring much. Press Next day and save up.');
        return [h('p', { class: 'hint' }, 'Good things to do now. Nothing is bought until you say so.'), h('ul', { class: 'ideas' }, ideas.map(i => {
          const saved = game.goal && game.goal.type === i.type && (i.figure ? game.goal.x === i.figure.x && game.goal.y === i.figure.y : game.goal.kind === 'build');
          return h('li', {}, thumb(i.type), h('div', {}, h('b', {}, i.kind === 'build' ? tx`Build ${nounOf(i.type)}` : i.kind === 'choose' ? tx`Decide about ${nounOf(i.type).replace(/^an? /, 'your ')}` : tx`Upgrade ${nounOf(i.type).replace(/^an? /, 'this ')} to level ${i.figure.level + 1}`),
            i.cost > 0 && h('span', { class: 'idea-cost' }, icon('coin'), cash(i.cost)), h('p', {}, i.reason), i.short > 0 && h('p', { class: 'why' }, tx`You need ${cash(i.short)} more.`)),
            h('div', { class: 'idea-do' }, button('btn-small btn-rose', 'Show me', () => { ui.panel?.dialog.shut(); onAdvice?.(i); }), i.short > 0 && orderButton(`save-${i.type}`, saved ? 'Saving' : 'Save up', () => onSave?.(saved ? null : i), { cls: 'btn-plain' })));
        }))];
      },
    });
    const mine = ui.panel;
    const look = () => {
      if (ui.panel !== mine) return;
      search ??= ui.lastGame.adviceInSteps();
      const until = performance.now() + 10; let step;
      do step = search.next(); while (!step.done && performance.now() < until);
      if (step.done) { ideas = step.value; mine.update(); } else setTimeout(look, 0);
    };
    setTimeout(look, 60);
  }

  const guide = createGuide({ spot: guideSpot, buildButton, nextButton, openDialog, openPanel, pageLink, orderButton, exampleView, onGuide });

  // ---------- your kingdom: goals, people, goods, army ----------
  const taxes = createTaxes({ row, thumb, pageLink, orderButton, onProject: () => onProject?.() });
  const bank = createBank({ row, entry, pageLink, orderButton, onBorrow: sum => onBorrow?.(sum), onPayOff: () => onPayOff?.() });
  const reign = createReign({ thumb, meter, pageLink, orderButton, project: taxes.project, onWish: id => onRoyal?.(id), onPlace: type => { ui.panel?.dialog.shut(); onQuick?.(type); } });
  const fair = createFair({ openDialog, game: () => ui.lastGame, onPhoto, onVisitFair }), account = createAccount({ openDialog, onOpen: onOpenOnline, onShelf: onOpen });
  onOnline(() => menuButton.classList.toggle('calls', account.calls()));
  if (visited?.card) { const flowers = fair.flowers(visited.card); actions.lastChild.before(flowers.el); actions.append(flowers.said); }
  const old = createOld({ openDialog, thumb, onPlace: type => { ui.panel?.dialog.shut(); onHome?.(); onQuick?.(type); }, onSea: () => ui.showSea(), onVisit: () => { ui.panel?.dialog.shut(); ui.menu?.dismiss(); onVisit?.(LANDS.find(l => l.old)); } });
  /** Every step can be taken back, down to where it began. back: what was open before. */
  const retire = (game, back) => old.showRetire(game, () => ui.showNew(onRetire, 'The kingdom you leave then rests under “Saved kingdoms”.', () => retire(game, back), playing()), back);
  const folk = createPeople({ openDialog, row, onFly: f => onFly?.(f), onSelect: f => onSelect?.(f) });
  function showKingdom(game, start = 'home') {
    openPanel({ start, pages: {
      home: { title: 'Your kingdom', render: kingdomPage },
      ranks: { title: 'Ranks and moods', back: 'home', tabs: rankTabs },
      goals: { title: 'Goals', back: 'home', tabs: goalTabs },
      wonders: { title: 'The Seven Wonders', back: 'home', tabs: wonders.tabs },
      royal: { title: 'Royal wishes', back: 'home', tabs: reign.tabs },
      people: { title: 'People', back: 'home', tabs: game => [{ id: 'people', label: 'People', render: () => [peopleFacts(game), folk.sayings(game)] }, { id: 'chores', label: 'Chores', render: () => choresPage(game) }] },
      goods: { title: 'Goods', back: 'home', tabs: ui.commerce.goodsTabs },
      taxes: { title: 'Taxes', back: 'home', tabs: taxes.tabs },
      bank: { title: 'Bank', back: 'home', render: bank.page },
      army: { title: 'Army', back: 'home', tabs: game => [{ id: 'soldiers', label: 'Soldiers', render: () => ui.armyPage(game) }, { id: 'defence', label: 'Defence', render: () => ui.defencePage(game) }] },
    } });
  }
  const showGoals = game => showKingdom(game, 'goals');
  const showArmy = game => showKingdom(game, mayFight(game) ? 'army' : 'home');
  function kingdomPage(game, nav) {
    const { threats } = game.rivals, link = (id, name, sign, fact, more) => pageLink(nav, id, undefined, { mark: icon(sign), name, fact, ...more });
    return h('ul', { class: 'page-links tiles' },
      link('ranks', RANKS[game.rank].name, 'crown', wayUp(game)),
      link('goals', 'Goals', 'star', tx`${game.done.length} of ${DEEDS.length} reached`),
      wonders.link(game, nav),
      reign.link(game, nav),
      link('people', 'People', 'people', game.staffing < 1 ? tx`Too few workers: ${percent(game.staffing)} of ${game.jobs} jobs filled` : tx`${people(game.population)}, all jobs filled`, { bad: game.staffing < 1 }),
      link('goods', 'Goods', 'crate', ui.commerce.goodsFact(game)),
      taxes.link(game, nav),
      bank.link(game, nav),
      mayFight(game) && link('army', 'Army', 'shield', threats.length ? ui.comingText(threats) : game.soldierRoom ? tx`${num(game.soldiers)} of ${num(game.soldierRoom)} soldiers` : 'No barracks yet', { bad: threats.length > 0, calls: threats.length > 0 }),
      old.canRetire(game) && pageLink({ go: () => { ui.panel?.dialog.shut(); retire(game, () => showKingdom(game)); } }, 'retire', undefined, { mark: icon('home'), name: 'Retire', fact: 'Begin another kingdom, with this one as a neighbour' }));
  }

  function goalTabs(game, nav) {
    const next = RANKS[game.rank + 1], open = DEEDS.filter(d => !game.done.includes(d.id)), reached = DEEDS.filter(d => game.done.includes(d.id));
    const item = d => { const done = game.done.includes(d.id), have = Math.min(d.goal, d.have(game)), bar = meter('meter-leaf', d.name); bar.set(have / d.goal, tx`${num(have)} of ${num(d.goal)}`);
      return h('li', { class: done ? 'done' : '' }, icon(done ? 'check' : 'ring', 'rank-mark'), h('div', {}, h('div', { class: 'deed-head' }, h('b', {}, d.name), !done && h('p', { class: 'offer' }, rewardParts(d))), !done && h('p', {}, d.text), !done && h('div', { class: 'wish-row' }, bar.el, h('span', {}, tx`${num(have)} of ${num(d.goal)}`)))); };
    const now = () => [h('p', { class: 'describe' }, next ? tx`Next rank: ${next.name}. ${needs(next)}.` : 'You reached the highest rank.'), !next && h('ul', { class: 'page-links' }, wonders.link(game, nav)),
      reign.goal(game), ui.commerce.wedding(game), open.length > 0 && h('ul', { class: 'ranks deeds' }, open.map(item))];
    return [{ id: 'open', label: 'Still open', render: now }, reached.length > 0 && { id: 'reached', label: tx`Reached: ${reached.length}`, render: () => h('ul', { class: 'ranks deeds' }, reached.map(item)) }];
  }

  const CHORE_ICONS = { water: 'drop', harvest: 'sheaf', tend: 'leaf', haul: 'crate', repair: 'tools' };
  function peopleFacts(game) {
    const pop = game.population, soldiers = game.soldiers, atWork = Math.min(game.jobs, Math.max(0, pop - soldiers)), idle = game.idle;
    const facts = [row('people', 'People', num(pop)), row('tools', 'At work', num(atWork), game.staffing < 1 ? tx`${num(game.jobs)} jobs wait, so some workplaces stand empty` : null)];
    if (soldiers) facts.push(row('shield', 'Soldiers', num(soldiers)));
    facts.push(row('hands', 'Free for chores', num(idle)));
    return h('dl', { class: 'facts' }, facts);
  }
  function choresPage(game) {
    const idle = game.idle, out = [];
    const list = game.chorePriority, plan = game.plannedChores();
    const give = (to, said) => { onChores?.(to); ui.panel?.update(); ui.panel?.say(said); };
    const move = (kind, by) => { const to = list.filter(k => k !== kind), i = list.indexOf(kind) + by; to.splice(i, 0, kind); give(to, tx`${CHORES[kind].name} is now number ${i + 1}.`); };
    out.push(h('p', { class: 'describe' }, 'What free hands do first'), !plan.length && h('p', { class: 'hint' }, idle < 5 ? 'Right now nobody has time for chores.' : 'Tonight there is nothing to do.'));
    const items = list.map((kind, i) => {
      const c = CHORES[kind], tonight = plan.filter(p => p.kind === kind).length;
      const grip = h('span', { class: 'grip', 'aria-hidden': 'true' }, icon(CHORE_ICONS[kind] ?? 'tools'), icon('grip'));
      const li = h('li', { class: 'chore', 'data-kind': kind }, grip, h('div', {}, h('b', {}, c.name, tonight > 0 && h('span', { class: 'badge' }, tx`${tonight} tonight`))),
        h('div', { class: 'chore-move' }, iconButton('', tx`${c.name} earlier`, 'up', () => move(kind, -1), { disabled: i === 0, 'data-k': `up-${kind}` }), iconButton('flip', tx`${c.name} later`, 'up', () => move(kind, 1), { disabled: i === list.length - 1, 'data-k': `down-${kind}` })));
      grip.addEventListener('pointerdown', e => dragChore(e, grip, li, give));
      return li;
    });
    out.push(h('ol', { class: 'sea-list chores' }, items), toggle('replant', 'Replant withered plants', game.replant, on => { onReplant?.(on); ui.panel?.say(on ? 'Withered plants will be planted again.' : 'Withered plants stay gone.'); }, 'At night, for the usual price.'));
    return out;
  }
  function dragChore(e, grip, li, give) {
    if (e.button) return;
    e.preventDefault(); grip.setPointerCapture(e.pointerId); li.classList.add('dragged');
    const list = li.parentElement, before = [...list.children];
    const over = ev => {
      const other = [...list.children].find(o => { const r = o.getBoundingClientRect(); return o !== li && ev.clientY > r.top && ev.clientY < r.bottom; });
      if (!other) return;
      // Past its middle only, or rows of different height would swap back and forth.
      const r = other.getBoundingClientRect(), down = li.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING;
      if (down ? ev.clientY > r.top + r.height / 2 : ev.clientY < r.top + r.height / 2) down ? other.after(li) : other.before(li);
      grip.setPointerCapture(ev.pointerId); // moving the row let go of it
    };
    const end = ev => {
      grip.removeEventListener('pointermove', over); grip.removeEventListener('pointerup', end); grip.removeEventListener('pointercancel', end);
      li.classList.remove('dragged');
      const now = [...list.children];
      if (ev.type === 'pointercancel') return list.replaceChildren(...before);
      if (now.some((o, i) => o !== before[i])) give(now.map(o => o.dataset.kind), tx`${CHORES[li.dataset.kind].name} is now number ${now.indexOf(li) + 1}.`);
    };
    grip.addEventListener('pointermove', over); grip.addEventListener('pointerup', end); grip.addEventListener('pointercancel', end);
  }

  const needs = r => r.love ? tx`${r.population} people, ${r.love}% love, love not falling${r.islands ? r.islands < ISLANDS.filter(l => !l.shape).length ? tx`, ${r.islands} islands settled` : tx`, all ${r.islands} islands settled` : ''}${r.rivals ? r.rivals === 1 ? ', one rival allied, joined or conquered' : ', both rivals allied, joined or conquered' : ''}` + (r.wedding ? tr(', a Great Wedding') : '') : r.population ? people(r.population) : 'Where you start';
  /** How far it is to the next rank, in a few words. */
  const wayUp = game => { const next = RANKS[game.rank + 1]; return next ? tx`${game.population} of ${next.population} people for ${next.name}` : 'Highest rank'; };
  const showRanks = () => openPanel({ cls: 'dialog-ranks', pages: { home: { title: 'Ranks and moods', tabs: rankTabs } } });
  /** What was unlocked long ago is in the build menu; only the present rank and those to come tell what they bring. */
  function rankTabs(game) {
    return [{ id: 'ranks', label: 'Ranks', render: () =>
        h('ol', { class: 'ranks' }, RANKS.map((r, i) => h('li', { class: i <= game.rank ? 'reached' : i === game.rank + 1 ? 'next' : '' },
          r.win ? icon('crown', 'rank-mark') : icon(i <= game.rank ? 'check' : 'ring', 'rank-mark'),
          h('div', {}, h('b', {}, r.name), i === game.rank && h('span', { class: 'badge' }, 'You are here'), h('p', {}, needs(r), r.reward > 0 && tx` · ${cash(r.reward)} gift`), i >= game.rank && r.unlocks.length > 0 && h('p', { class: 'unlocks' }, r.unlocks.filter(t => allowed(game, t)).map(nameOf).join(', '))))))},
      { id: 'moods', label: 'Moods', render: () => [h('p', { class: 'describe' }, 'Love decides how well people work'),
        h('ul', { class: 'moods' }, MOODS.map(m => h('li', { class: m === game.mood ? 'now' : '' }, h('b', {}, m.name), h('span', {}, m.love ? tx`from ${m.love}%` : 'below that'), h('span', { class: 'times' }, tx`×${m.income} money`))))] }];
  }
  Object.assign(ui, { showAdvice, guide, taxes, reign, fair, account, old, retire, folk, showKingdom, showGoals, showArmy, needs, wayUp, showRanks });
}
