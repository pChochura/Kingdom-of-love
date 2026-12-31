// Mega structures as the player sees them: what they ask for before anything is paid, how far the building is, and the games and the ball they hold. The rules are in mega.js.
import { TYPES } from '../../rules/kingdom.js';
import { MEGA, STAGES, STAGE_DAYS, wantsOf, strengthOf, goodsLeft, queensDays, queensLove } from '../../rules/mega.js';
import { costsPlaceOf } from '../../rules/wonders.js';
import { h, icon, cash, days, percent, signedLove, nameOf } from '../dom.js';
import { tx, tr } from '../../language/lang.js';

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
export const waitingSites = game => {
  const waits = game.sites.filter(s => !s.works);
  return waits.length > 0 && h('ul', { class: 'reason waiting-sites' }, waits.map(s => h('li', {}, tx`${nameOf(s.figure)}: building waits for ${Object.keys(s.short).map(lower).join(', ')}.`)));
};

/** The line about the Storm Queen when she comes to a feast, null when she does not: an offer or what goes on now, see festivalOffer() in game/guests.js. */
export function guestRow(row, feast, games) {
  const { queen, income } = feast, extra = queensDays({ queen });
  return queen ? row('crown', 'Guest of honour', 'The Storm Queen', games ? tx`${queensLove(queen) * 100}% more love with her` : income ? tx`She stays ${days(extra)} longer: love, but no extra money` : 'She dances on: love, but no extra money') : null;
}

/** row, figureHead, action, openDialog: from ui.js. onStage(f): pays for the next stage. onGames(): holds the games. onBall(): holds the winter ball. */
export function createMega({ openDialog, row, figureHead, onStage, onGames, onBall }) {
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
      row('crate', 'Goods a day', listOf(goods), 'Every day of building'), row('crown', 'Needs', 'Luxury', 'The bar has to be full when you begin.'), row('star', 'Wants nearby', wants.map(w => tr(w.what)).join(', '), 'Without them it works at half strength.')];
  }
  /** The same for its card in the build menu, short. */
  const cardNote = type => h('span', { class: 'card-truffles card-mega' }, icon('hammer'), h('span', {}, h('b', {}, tx`${STAGES.length} stages at this price`), h('span', {}, tx`Every day of building: ${listOf(MEGA[type].goods)}`), h('span', {}, tx`Wants nearby: ${MEGA[type].wants.map(w => w.what).join(', ')}`)));

  /** Everything about the next stage, before it is paid. f: a building site, or a plan that does not stand yet; then onPay builds it. */
  function askStage(game, f, onPay = () => onStage?.(f)) {
    const offer = game.stageOffer(f), stage = offer?.stage ?? 0, cost = offer?.cost ?? TYPES[f.type].cost[0], { goods, price } = MEGA[f.type], poor = game.money < cost, left = goodsLeft(game);
    const short = Object.entries(goods).filter(([good, n]) => left(good) < n).map(([good]) => lower(good)), less = lacking(wantsOf(game, f)), { name } = STAGES[stage], spoiled = !stage && costsPlaceOf(game, f.type, game.landOf(f));
    openDialog({
      title: tx`${nameOf(f)}: ${lower(name)}`, cls: 'dialog-upgrade dialog-stage', body: h('div', { class: 'dialog-body' },
        figureHead(f.type, tx`Stage ${stage + 1} of ${STAGES.length}`, h('p', { class: 'price' }, icon('coin'), cash(cost))),
        h('dl', { class: 'facts' }, Object.entries(goods).map(([good, n]) => row('crate', good, tx`${n} a day`, tx`You have ${left(good)} a day to spare`, left(good) < n ? 'loss' : '')),
          row('hammer', 'Building time', days(STAGE_DAYS)), !stage && row('star', 'Strength here', less ? 'half' : 'full', less && tx`Nearby it lacks: ${less}`)),
        h('p', { class: 'hint' }, 'Homes and deals come first. The building takes only what is left.'),
        short.length > 0 && h('p', { class: 'describe' }, tx`Building will wait for ${short.join(', ')}. Nothing is lost meanwhile.`),
        !stage && h('p', { class: 'describe' }, tx`All four stages cost ${cash(price)}. It cannot be moved. Taking it down gives back half of the money and no goods.`),
        spoiled && h('p', { class: 'reason' }, tx`Every island has room for one wonder. Here it takes the place of: ${nameOf(spoiled)}.`),
        poor && h('p', { class: 'reason' }, tx`You need $${Math.ceil(cost - game.money)} more.`)),
      actions: [{ label: 'Not now', cls: 'btn-plain', focus: poor }, { label: tx`Pay ${cash(cost)}`, cls: 'btn-rose', icon: 'hammer', disabled: poor, focus: !poor, run: onPay }],
    });
  }
  /** What some structures hold: offer and on: what the rules say about it, before and while it lasts. */
  const FEASTS = {
    Colosseum: { label: 'Games', offer: g => g.games, on: f => f?.games, title: 'Hold the games?', now: 'The games are on', text: 'Races, music and cheering crowds', often: 'Once a season.', run: 'Hold the games', hold: () => onGames?.() },
    IcePalace: { label: 'Winter ball', offer: g => g.winterBall, on: f => f?.ball, title: 'Hold the winter ball?', now: 'The winter ball is on', text: 'Music, candles and dancing on the ice', often: 'Once every winter.', run: 'Hold the ball', hold: () => onBall?.(),
      more: ({ power }) => row('winter', 'Homes', power < 1 ? 'Half as cold until spring' : 'No home is cold until spring', 'Even without timber') },
  };
  function showFeast(game, type) {
    const feast = FEASTS[type], o = feast.offer(game), { festival } = game, on = feast.on(festival);
    if (!o) return;
    const now = on ? festival : o;
    openDialog({ title: on ? feast.now : feast.title, cls: 'dialog-upgrade', body: h('div', { class: 'dialog-body' }, figureHead(type, on ? type === 'IcePalace' ? tx`It lasts until day ${festival.until}` : tx`They last until day ${festival.until}` : feast.text, !on && h('p', { class: 'price' }, icon('coin'), cash(o.cost))),
      h('dl', { class: 'facts' }, !on && row('moon', 'Lasts', days(o.days)), row('heart', 'Love a day', signedLove(now.love), null, 'gain'), now.income > 0 && row('coin', 'Money a day', `+${percent(now.income + 1e-9)}`, null, 'gain'), feast.more?.(on ? game.ball : o), guestRow(row, now, true)),
      !on && h('p', { class: 'hint' }, feast.often), !on && o.reason && h('p', { class: 'reason' }, o.reason)),
      actions: on ? [{ label: 'Close', focus: true }] : [{ label: 'Not now', cls: 'btn-plain', focus: !!o.reason }, { label: feast.run, cls: 'btn-rose', icon: 'flags', disabled: !!o.reason, focus: !o.reason, run: feast.hold }] });
  }
  /** Its buttons in the menu of a figure: { list, update(game) }. action: makes one, see showFigureMenu(). */
  function buttonsFor(f, action, latest) {
    const cost = h('small'), next = action('menu-up', '', 'hammer', () => askStage(latest(), f), cost), feast = action('menu-up', FEASTS[f.type]?.label ?? '', 'flags', () => showFeast(latest(), f.type)), words = next.querySelector('span:not(.icon)');
    return { list: [next, feast], update(game) {
      const o = game.stageOffer(f);
      next.hidden = !o; feast.hidden = !FEASTS[f.type] || f.stage !== undefined;
      if (o) { words.textContent = tr(STAGES[o.stage].name); cost.textContent = cash(o.cost); next.classList.toggle('blocked', Boolean(o.reason)); next.title = tr(o.reason); }
    } };
  }
  return { stateOf, notesOf, factsOf, cardNote, askStage, buttonsFor };
}
