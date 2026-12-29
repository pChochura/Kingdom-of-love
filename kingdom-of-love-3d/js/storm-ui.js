// Stormwatch on the pages of the sea: how far the player is, what the next step needs, the Storm Queen's favours, and the Season Clock. The rules are in storm.js and clock.js.
import { SEASONS } from './kingdom.js';
import { WARES, MOST_TOWERS, TOWER_WORTH, LONG, LOGS } from './storm.js';
import { seasonsFor } from './clock.js';
import { h, icon, iconButton, button, setText, cash, days, percent, num, clamp, signedLove } from './dom.js';
import { tx, tr } from './lang.js';

const lower = name => tr(name).toLowerCase();
/** '20 × stone, 10 × iron', out of { ware: units }. */
const listOf = needs => Object.entries(needs).map(([ware, n]) => `${n}\u00a0×\u00a0${lower(WARES[ware].name)}`).join(', ');
const shipsOf = n => n === 1 ? '1 ship' : tx`${n} ships`;

/** Helpers from ui.js. onStorm(what, ...): 'send', 'recall', 'save', 'tower', 'answer'. onClock(land, season): sets the Season Clock. */
export function createStorm({ openDialog, order, orderButton, entry, why, row, pair, meter, held, oddsWord, inDays, visit, pageLink, onStorm, onClock }) {
  const plan = { soldiers: Infinity, towers: Infinity }, choice = { land: '', season: '' };

  /** How things stand, in a few words. */
  function stateOf(game) {
    const { storm } = game, { trip, threat } = storm, next = storm.steps[storm.step];
    if (storm.asks) return 'The Storm Queen asks for a favour';
    if (storm.won) return game.clockOffer.ok ? 'The Season Clock can be set' : 'Yours for good';
    if (threat) return tx`The Storm Queen attacks ${inDays(threat.until - game.day)}`;
    if (trip) return trip.back ? tx`Your ships are home ${inDays(trip.back - game.day)}` : trip.until > game.day ? tx`Your ships arrive ${inDays(trip.until - game.day)}` : storm.way === 'war' ? tx`Day ${trip.days} of ${LONG} of the siege.` : tx`Day ${trip.days} of ${LONG} of the talks.`;
    return storm.open ? tx`Step ${storm.step + 1} of ${storm.steps.length}: ${lower(next.name)}` : 'Nobody knows the way yet';
  }
  /** The way to the page, once the island has been seen. */
  const calls = game => Boolean(game.storm && (game.storm.threat || game.storm.asks || game.clockOffer?.ok));
  const link = (game, nav) => game.storm && h('ul', { class: 'page-links' }, pageLink(nav, 'storm', undefined, { mark: icon('tower'), name: 'Stormwatch', fact: stateOf(game), bad: Boolean(game.storm.threat), calls: calls(game) }));

  function steps(storm) {
    return h('ol', { class: 'ranks storm-steps' }, storm.steps.map(s => h('li', { class: s.state === 'won' ? 'reached' : s.state }, icon(s.state === 'won' ? 'check' : 'ring', 'rank-mark'), h('div', {}, h('b', {}, s.name), s.state === 'next' && h('span', { class: 'badge' }, s.taken ? 'Taken back' : 'Next step'),
      h('p', {}, s.text), s.defence > 0 && s.state !== 'won' && h('p', {}, tx`Her strength there: ${s.defence}`)))));
  }
  const threatBox = (game, t) => t && h('div', { class: 'threat' }, icon('shield'), h('div', {}, h('b', {}, t.part === 1 ? tx`The Storm Queen wants the harbour fort back, ${inDays(t.until - game.day)}` : tx`The Storm Queen wants the wall back, ${inDays(t.until - game.day)}`),
    h('p', {}, tx`${t.soldiers} ${t.soldiers === 1 ? 'soldier' : 'soldiers'} are coming.${tx` Your defence there is ${num(game.defenceOf('Stormwatch'))}.`}${tx` Their chance to win: ${percent(t.odds)}.`}`),
    h('p', { class: 'hint' }, 'What helps: soldiers at home, a watchtower or walls there. If she wins, what you built on that part rests until you win it again.')));

  // ---- an expedition under way
  function tripPart(game) {
    const { storm } = game, { trip } = storm, war = storm.way === 'war', away = trip.back || trip.until > game.day, bar = meter('meter-leaf', war ? 'Siege' : 'Talks'), call = storm.trip.back ? null
      : orderButton('storm-recall', 'Call them home', () => onStorm?.('recall'), { cls: 'btn-plain' });
    bar.set(trip.days / LONG);
    return h('section', { class: 'storm-card' }, h('h3', {}, trip.back ? 'On the way home' : away ? 'On the way there' : war ? 'The siege' : 'The talks'),
      war && h('p', {}, trip.soldiers === 1 ? 'One soldier' : tx`${num(trip.soldiers)} soldiers`, trip.towers > 0 && ', ', trip.towers > 0 && (trip.towers === 1 ? 'one siege tower' : tx`${trip.towers} siege towers`)),
      away ? h('p', {}, stateOf(game)) : [h('p', {}, tx`${trip.days} of ${LONG} days are done.`), bar.el, foodRows(storm), trip.hungry > 0 && h('p', { class: 'reason' }, trip.hungry === 1 ? 'Yesterday did not count. After three such days in a row everybody goes home.' : 'The last two days did not count. After one more everybody goes home.')],
      call);
  }
  /** What every day of the siege or the talks takes, and whether it is there. */
  const foodRows = (storm, needs = storm.daily) => h('dl', { class: 'facts' }, Object.entries(needs).map(([ware, n]) => {
    const left = storm.leftOver(ware), kept = storm.store[ware] ?? 0, enough = left >= n || kept >= (n - left) * LONG;
    return row('crate', tx`${tr(WARES[ware].name)} a day`, String(n), tx`${left} left over today, ${kept} set aside`, enough ? '' : 'loss');
  }));

  // ---- what has to be gathered
  function gather(game) {
    const { storm } = game, { wanted, towers } = storm, wares = Object.entries(wanted), o = storm.towerOffer, war = storm.way === 'war';
    if (!wares.length && !(war && storm.step)) return null;
    return h('section', { class: 'storm-goods' },
      wares.length > 0 && [h('p', { class: 'hint' }, 'Homes, deals and building sites come first. Only what is left over is stored.'),
        wanted.Timber > 0 && h('p', { class: 'hint' }, tx`Timber is scarce in large towns: up to ${LOGS} units a day are kept back before homes get theirs.`),
        h('label', { class: 'repeat' }, h('input', { type: 'checkbox', checked: storm.saving, 'data-k': 'storm-save', onchange: e => { const { checked } = e.currentTarget; order(() => onStorm?.('save', checked))(); } }), 'Store what is left over every day'),
        h('dl', { class: 'facts' }, wares.map(([ware, n]) => { const kept = storm.store[ware] ?? 0; return row(kept >= n ? 'check' : 'crate', WARES[ware].name, tx`${kept} of ${n}`, tx`${storm.leftOver(ware)} left over today`, kept >= n ? 'gain' : ''); }))],
      war && storm.step > 0 && h('ul', { class: 'sea-list' }, entry(tx`Siege towers: ${towers} of ${MOST_TOWERS}`, [h('p', {}, tx`Each counts as ${TOWER_WORTH} soldiers and takes ${listOf(o.needs)}.`), why(o.reason)], orderButton('storm-tower', 'Build one', () => onStorm?.('tower'), { icon: 'hammer', disabled: !!o.reason }), o.reason ? 'blocked' : '')));
  }

  // ---- setting out
  function warPlan(game) {
    const { storm } = game, idle = Math.max(0, game.soldiers - game.away), most = Math.max(1, idle), count = h('output', { 'aria-live': 'polite' }), towers = h('output', { 'aria-live': 'polite' }), odds = h('b'), bar = meter('', 'Chance to win'), mine = h('dd'), hers = h('dd'), takes = h('div'), no = h('p', { class: 'reason' });
    const pick = () => [clamp(plan.soldiers, 1, most), clamp(plan.towers, 0, storm.towers)];
    const step = (key, least, top) => by => { const n = clamp(plan[key], least, top) + by; plan[key] = n >= top ? Infinity : Math.max(least, n); show(); };
    const pairOf = (key, words, run) => [held(iconButton('', 'Fewer', 'minus', null, { 'data-k': `storm-${key}-less` }), () => run(-1)), words, held(iconButton('', 'More', 'plus', null, { 'data-k': `storm-${key}-more` }), () => run(1))];
    const men = pairOf('soldiers', count, step('soldiers', 1, most)), machines = pairOf('towers', towers, step('towers', 0, storm.towers));
    const send = button('btn-rose', 'Set sail', () => confirm(game, ...pick()), 'ship', { 'data-k': 'storm-send' });
    const limit = ([less, , more], n, least, top) => { if (n <= least && document.activeElement === less) more.focus(); else if (n >= top && document.activeElement === more) less.focus(); less.disabled = n <= least; more.disabled = n >= top; };
    const show = () => {
      const [n, t] = pick(), o = storm.offer(n, t);
      setText(count, String(n)); setText(towers, String(t)); limit(men, n, 1, most); limit(machines, t, 0, storm.towers);
      setText(mine, num(o.attack)); setText(hers, num(o.defence)); setText(odds, `${tr(oddsWord(o.odds))}: ${percent(o.odds)}`);
      bar.el.classList.toggle('meter-leaf', o.odds >= 0.55); bar.el.classList.toggle('meter-rose', o.odds < 0.55); bar.set(o.odds, percent(o.odds));
      takes.replaceChildren(h('p', { class: 'offer' }, pair('moon', storm.step === 2 ? tx`${days(o.days)} and ${LONG} of siege` : days(o.days)), pair('ship', shipsOf(o.ships)), pair('broken', h('b', { class: 'loss' }, signedLove(-o.loveCost)))), ...o.food ? [foodRows(storm, { Food: o.food })] : []);
      setText(no, o.reason); no.hidden = !o.reason; send.disabled = !!o.reason;
    };
    show();
    return h('section', { class: 'plan', 'aria-label': 'Set out' },
      h('div', { class: 'plan-soldiers' }, h('b', {}, 'Soldiers'), h('div', { class: 'stepper', role: 'group', 'aria-label': 'Soldiers to send' }, men)),
      storm.step > 0 && h('div', { class: 'plan-soldiers' }, h('b', {}, 'Siege towers'), h('div', { class: 'stepper', role: 'group', 'aria-label': 'Siege towers to send' }, machines)),
      h('dl', { class: 'storm-strengths' }, h('div', {}, h('dt', {}, 'Your strength'), mine), h('div', {}, h('dt', {}, 'Her strength'), hers)),
      h('div', { class: 'plan-odds' }, odds, bar.el, takes), no, send);
  }
  function peacePlan(game) {
    const { storm } = game, o = storm.offer(), last = storm.step === 2;
    return h('section', { class: 'plan', 'aria-label': 'Set out' },
      h('dl', { class: 'facts' }, row('coin', 'Cost', cash(o.money)), row('ship', 'Ships', String(o.ships)), row('moon', 'At sea', days(o.days), last ? tx`Then ${LONG} days of talks` : null)),
      last && [h('p', { class: 'hint' }, 'The talks need this every day, and love of at least 70%:'), foodRows(storm)],
      o.reason && h('p', { class: 'reason' }, o.reason), button('btn-rose', 'Set sail', () => confirm(game), 'ship', { 'data-k': 'storm-send', disabled: !!o.reason }));
  }
  /** Everything that can come of it, before anybody leaves. */
  function confirm(game, soldiers, towers) {
    const { storm } = game, o = storm.offer(soldiers, towers), war = storm.way === 'war', { step } = storm;
    openDialog({ title: tx`${tr(storm.steps[step].name)}: set sail?`, cls: 'dialog-storm', body: h('div', { class: 'dialog-body' },
      war ? [h('p', { class: 'describe' }, tx`Your strength is ${num(o.attack)}, hers ${num(o.defence)}. Chance to win: ${percent(o.odds)}.`),
        h('p', {}, step === 2 ? tx`They arrive in ${days(o.days)}. The siege takes ${LONG} days, and the army eats ${o.food} units of food on each of them. Then the battle decides.` : tx`They arrive in ${days(o.days)}, and the battle decides at once.`),
        h('p', {}, `${tr('If you lose, soldiers fall and the siege towers burn. Your land is safe.')}`)]
        : [h('p', { class: 'describe' }, tx`Your ships take ${listOf(o.store)} and ${cash(o.money)} with them.`), h('p', {}, step === 2 ? tx`They arrive in ${days(o.days)}. The talks take ${LONG} days.` : tx`They arrive in ${days(o.days)}.`)],
      h('p', {}, step === 2 ? 'If all goes well, the island is yours for good.' : storm.strikesBack ? 'Then you can build on that part. She may come to take it back: you hear of it five days before. If she wins, what you built there rests until you win it again.' : 'Then you can build on that part. Nobody takes it back.')),
      actions: [{ label: 'Not now', cls: 'btn-plain', focus: true }, { label: 'Set sail', cls: 'btn-rose', icon: 'ship', run: order(() => onStorm?.('send', soldiers, towers)) }] });
  }

  // ---- the ally
  function favour(game) {
    const { storm } = game, a = storm.asks, calm = storm.calm - game.day;
    if (!a) return h('p', { class: 'hint' }, calm > 0 ? tx`The Storm Queen keeps the sea calm for ${days(calm)}. No storm takes your cargo.` : 'The Storm Queen is your ally. Now and then she may ask for a favour.');
    return h('section', { class: 'storm-card' }, h('h3', {}, 'A favour'), h('p', {}, a.text), h('p', { class: 'offer' }, pair('heart', h('b', { class: 'gain' }, signedLove(a.love))), pair('ship', tx`${days(a.days)} without storms`)),
      h('p', { class: 'hint' }, tx`She waits ${days(a.until - game.day)} and does not mind a no.`), why(a.reason),
      h('div', { class: 'storm-buttons' }, orderButton('storm-no', 'Decline', () => onStorm?.('answer', false), { cls: 'btn-plain' }), orderButton('storm-yes', 'Help her', () => onStorm?.('answer', true), { cls: 'btn-rose', icon: 'hands', disabled: !!a.reason })));
  }

  // ---- the Season Clock
  function clockPart(game) {
    const o = game.clockOffer, seasonName = id => SEASONS.find(s => s.id === id).name;
    if (!o) return null;
    if (!o.lands.some(l => l.name === choice.land)) choice.land = '';
    const seasons = seasonsFor(o.lands.find(l => l.name === choice.land));
    if (!seasons.some(s => s.id === choice.season)) choice.season = '';
    const pickOf = (key, value, content) => h('label', { class: 'choice' }, h('input', { type: 'radio', class: 'sr', name: `clock-${key}`, checked: choice[key] === value, 'data-k': `clock-${key}-${value}`, onchange: order(() => { choice[key] = value; }) }), content);
    return h('section', { class: 'clock' }, h('p', {}, 'Once a year, in spring, it holds one season on one island until the year is over. It does not work on your first island.'),
      o.now && h('p', { class: 'rival-state' }, icon(o.now.season.id), tx`${o.now.land.name}: ${lower(o.now.season.name)} until the end of the year`),
      o.reason ? h('p', { class: 'hint' }, o.reason) : [
        h('fieldset', { class: 'choices' }, h('legend', {}, 'Island'), o.lands.map(l => pickOf('land', l.name, h('span', {}, l.name)))),
        h('fieldset', { class: 'choices' }, h('legend', {}, 'Season'), seasons.map(s => pickOf('season', s.id, [icon(s.id), h('span', {}, s.name)]))),
        choice.season && h('p', { class: 'hint' }, SEASONS.find(s => s.id === choice.season).text),
        h('p', { class: 'hint' }, 'What a season adds to the money counts less when it lasts all year.'),
        button('btn-rose', 'Set the clock', () => openDialog({ title: 'Set the Season Clock?', cls: 'dialog-storm', body: h('div', { class: 'dialog-body' }, h('p', { class: 'describe' }, tx`${choice.land}: ${lower(seasonName(choice.season))} until the end of the year`), h('p', {}, 'It cannot be changed before next spring.')),
          actions: [{ label: 'Not now', cls: 'btn-plain', focus: true }, { label: 'Set the clock', cls: 'btn-rose', icon: choice.season, run: order(() => onClock?.(choice.land, choice.season)) }] }), 'moon', { 'data-k': 'clock-set', disabled: !choice.land || !choice.season })]);
  }

  /** One question a tab: how far it is, setting out, what is gathered for it. Once the island is won: its queen, and the clock. */
  function tabs(game) {
    const { storm } = game, { land, won, trip } = storm, goods = !won && storm.open && gather(game), clock = won && clockPart(game);
    const head = h('div', { class: 'rival-head' }, h('p', { class: 'describe' }, won ? 'You hold the whole island, and the castle guards its northern shore.' : storm.way === 'war' ? 'The island of the Storm Queen. It has to be won, one part after the other.' : 'The island of the Storm Queen. Win her friendship, and she shares it with you, one part after the other.'), visit(land));
    if (won) return [{ id: 'queen', label: 'The queen', calls: storm.asks, render: () => [head, favour(game)] }, clock && { id: 'clock', label: 'The Season Clock', calls: game.clockOffer?.ok, render: () => clock }];
    return [{ id: 'way', label: 'The way', calls: storm.threat, render: () => [head, threatBox(game, storm.threat), steps(storm), !storm.open && h('p', { class: 'reason' }, storm.offer().reason)] },
      storm.open && { id: 'sail', label: trip ? 'Under way' : 'Set out', render: () => trip ? tripPart(game) : storm.way === 'war' ? warPlan(game) : peacePlan(game) },
      goods && { id: 'goods', label: 'Set aside', render: () => goods }];
  }
  return { link, calls, tabs };
}
