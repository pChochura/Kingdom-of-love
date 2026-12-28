// Mega structures as the player sees them: what they ask for before anything is paid, how far the building is, and the games. The rules are in mega.js.
import { TYPES } from './kingdom.js';
import { MEGA, STAGES, STAGE_DAYS, wantsOf, strengthOf, goodsLeft } from './mega.js';
import { h, icon, cash, days, percent, signedLove, nameOf } from './dom.js';
import { tx, tr } from './lang.js';

/** '20 × stone, 5 × iron', out of { good: units }. */
const listOf = goods => Object.entries(goods).map(([good, n]) => `${n}\u00a0×\u00a0${tr(good.toLowerCase())}`).join(', ');
const lacking = wants => wants.filter(w => !w.there).map(w => w.what).join(', ');
const lower = name => name.toLowerCase();

/** What the bar of a plan says about the place: a figure as it would stand there. */
export function placeWords(game, f) {
  const less = lacking(wantsOf(game, f));
  return less ? tx`Works at half strength until it has nearby: ${less}.` : tr('It would work at full strength here.');
}
/** What every building site waits for, on the page of goods; nothing while all goes well. */
export const waitingSites = game => game.sites.filter(s => !s.works).map(s => h('p', { class: 'reason' }, tx`${nameOf(s.figure)}: building waits for ${Object.keys(s.short).map(lower).join(', ')}.`));

/** row, figureHead, action, openDialog: from ui.js. onStage(f): pays for the next stage. onGames(): holds the games. */
export function createMega({ openDialog, row, figureHead, onStage, onGames }) {
  /** How far it is, in a few words. */
  const stateOf = f => f.stage === undefined ? 'Finished' : tx`Stage ${f.stage + 1} of ${STAGES.length}`;

  /** What the menu and the page of a structure say about it, as notesOf() in ui.js. */
  function notesOf(game, f) {
    const out = [], add = (icon, label, value, hint = '', cls = '') => out.push({ icon, label, value, hint, cls }), less = lacking(wantsOf(game, f));
    if (f.stage !== undefined) {
      const { name } = STAGES[f.stage], left = STAGE_DAYS - f.days, site = game.sites.find(s => s.figure === f), next = STAGES[f.stage + 1];
      if (!site) add('check', name, tx`done. Next: ${lower(next.name)}`);
      else {
        add('hammer', name, tx`${days(left)} left`);
        if (site.works) add('crate', 'Takes a day', listOf(site.goods));
        else add('alert', 'Building waits', tx`${listOf(Object.fromEntries(Object.entries(site.short).map(([good, n]) => [good, site.goods[good] - n])))} a day missing`, 'Nothing is lost. It goes on when the goods are there.');
      }
    }
    add('star', 'Ability', TYPES[f.type].describe(f), '', 'told');
    const full = !less, idle = !MEGA[f.type].each && strengthOf(game, f) > 0 && game.allOf(f.type).some(o => o !== f && strengthOf(game, o) > 0);
    add('reach', 'Strength', full ? 'full' : tx`half. Nearby it lacks: ${less}`, idle ? 'Of several of a kind only the strongest works.' : '');
    return out;
  }
  /** What the page about a type says before one is built. */
  function factsOf(type) {
    const { price, goods, wants } = MEGA[type];
    return [row('coin', 'Cost', `${STAGES.length} × ${cash(price / STAGES.length)}`, 'You pay for each stage when you begin it.'), row('hammer', 'Building time', days(STAGES.length * STAGE_DAYS), 'Four stages of five days, if there are enough goods'),
      row('crate', 'Goods a day', listOf(goods), 'Every day of building'), row('star', 'Wants nearby', wants.map(w => tr(w.what)).join(', '), 'Without them it works at half strength.')];
  }
  /** The same for its card in the build menu, short. */
  const cardNote = type => h('span', { class: 'card-truffles card-mega' }, icon('hammer'), h('span', {}, h('b', {}, tx`${STAGES.length} stages at this price`), h('span', {}, tx`Every day of building: ${listOf(MEGA[type].goods)}`), h('span', {}, tx`Wants nearby: ${MEGA[type].wants.map(w => w.what).join(', ')}`)));

  /** Everything about the next stage, before it is paid. f: a building site, or a plan that does not stand yet; then onPay builds it. */
  function askStage(game, f, onPay = () => onStage?.(f)) {
    const offer = game.stageOffer(f), stage = offer?.stage ?? 0, cost = offer?.cost ?? TYPES[f.type].cost[0], { goods, price } = MEGA[f.type], poor = game.money < cost, left = goodsLeft(game);
    const short = Object.entries(goods).filter(([good, n]) => left(good) < n).map(([good]) => lower(good)), less = lacking(wantsOf(game, f)), { name } = STAGES[stage];
    openDialog({
      title: tx`${nameOf(f)}: ${lower(name)}`, cls: 'dialog-upgrade dialog-stage', body: h('div', { class: 'dialog-body' },
        figureHead(f.type, tx`Stage ${stage + 1} of ${STAGES.length}`, h('p', { class: 'price' }, icon('coin'), cash(cost))),
        h('dl', { class: 'facts' }, Object.entries(goods).map(([good, n]) => row('crate', good, tx`${n} a day`, tx`You have ${left(good)} a day to spare`, left(good) < n ? 'loss' : '')),
          row('hammer', 'Building time', days(STAGE_DAYS)), !stage && row('star', 'Strength here', less ? 'half' : 'full', less && tx`Nearby it lacks: ${less}`)),
        h('p', { class: 'hint' }, 'Homes and deals come first. The building takes only what is left.'),
        short.length > 0 && h('p', { class: 'describe' }, tx`Building will wait for ${short.join(', ')}. Nothing is lost meanwhile.`),
        !stage && h('p', { class: 'describe' }, tx`All four stages cost ${cash(price)}. It cannot be moved. Taking it down gives back half of the money and no goods.`),
        poor && h('p', { class: 'reason' }, tx`You need $${Math.ceil(cost - game.money)} more.`)),
      actions: [{ label: 'Not now', cls: 'btn-plain', focus: poor }, { label: tx`Pay ${cash(cost)}`, cls: 'btn-rose', icon: 'hammer', disabled: poor, focus: !poor, run: onPay }],
    });
  }
  function showGames(game) {
    const { games: o, festival } = game, on = festival?.games;
    if (!o) return;
    const now = on ? festival : o;
    openDialog({ title: on ? 'The games are on' : 'Hold the games?', cls: 'dialog-upgrade', body: h('div', { class: 'dialog-body' }, figureHead('Colosseum', on ? tx`They last until day ${festival.until}` : 'Races, music and cheering crowds', !on && h('p', { class: 'price' }, icon('coin'), cash(o.cost))),
      h('dl', { class: 'facts' }, !on && row('moon', 'Lasts', days(o.days)), row('heart', 'Love a day', signedLove(now.love), null, 'gain'), row('coin', 'Money a day', `+${percent(now.income + 1e-9)}`, null, 'gain')),
      !on && h('p', { class: 'hint' }, 'Once a season.'), !on && o.reason && h('p', { class: 'reason' }, o.reason)),
      actions: on ? [{ label: 'Close', focus: true }] : [{ label: 'Not now', cls: 'btn-plain', focus: !!o.reason }, { label: 'Hold the games', cls: 'btn-rose', icon: 'flags', disabled: !!o.reason, focus: !o.reason, run: () => onGames?.() }] });
  }
  /** Its buttons in the menu of a figure: { list, update(game) }. action: makes one, see showFigureMenu(). */
  function buttonsFor(f, action, latest) {
    const cost = h('small'), next = action('menu-up', '', 'hammer', () => askStage(latest(), f), cost), games = action('menu-up', 'Games', 'flags', () => showGames(latest())), words = next.querySelector('span:not(.icon)');
    return { list: [next, games], update(game) {
      const o = game.stageOffer(f);
      next.hidden = !o; games.hidden = f.type !== 'Colosseum' || f.stage !== undefined;
      if (o) { words.textContent = tr(STAGES[o.stage].name); cost.textContent = cash(o.cost); next.classList.toggle('blocked', Boolean(o.reason)); next.title = tr(o.reason); }
    } };
  }
  return { stateOf, notesOf, factsOf, cardNote, askStage, showGames, buttonsFor };
}
