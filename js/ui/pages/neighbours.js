// The pages of the other kingdoms: how they stand, deals, and war.
import { tr, tx } from '../../language/lang.js';
import { DIFFICULTIES, LANDS } from '../../rules/game.js';
import { CREW, RIVALS } from '../../rules/rivals.js';
import { visited } from '../../saves/visit.js';
import { createCommerce } from './goods.js';
import { button, cash, clamp, days, dec, h, icon, mayFight, people, percent, setText, sign, signedLove, stepper } from '../dom.js';

/** The other kingdoms. */
export function addNeighbours(ui) {
  const { onRival, meter, row, entry, text, why, blockedBy, pair, offer, openDialog, openPanel, pageLink, order, orderButton, rivalName, oddsWord, comingText,
    threatBox, visit } = ui;
  // ---------- the kingdoms across the sea: trade, friendship, war ----------
  const admirationWord = n => (n < 20 ? 'Hardly any' : n < 40 ? 'Curious' : n < 60 ? 'Charmed' : n < 80 ? 'In awe' : 'Head over heels');
  const STATUS = { ally: 'Your ally', joined: 'Part of your kingdom', conquered: 'Conquered by you' };
  const plan = { kind: 'raid', land: '', soldiers: Infinity };
  /** A meter from lo to hi with the fill starting at zero, so friend and foe go different ways. */
  function scale(label, value, lo, word, cls) {
    const at = n => (n - lo) / (100 - lo) * 100, from = at(Math.min(0, value)), to = at(Math.max(0, value));
    const fill = h('i'); fill.style.left = from + '%'; fill.style.width = to - from + '%'; fill.hidden = value === 0;
    return h('div', { class: 'scale' }, h('span', {}, label), h('b', {}, `${tr(word)} (${sign(value).replace('+', '')}${dec(value)})`),
      h('div', { class: `meter scale-bar ${cls} ${value < 0 ? 'below' : ''} ${lo < 0 ? 'two-way' : ''}`, role: 'meter', 'aria-label': label, 'aria-valuemin': lo, 'aria-valuemax': 100, 'aria-valuenow': Math.round(value), 'aria-valuetext': word }, fill));
  }
  const dot = color => { const s = h('span', { class: 'dot', 'aria-hidden': 'true' }); s.style.background = color; return s; };
  const commerce = createCommerce({ onRival, entry, why, orderButton });
  /** id: the kingdom to start with; without one, both. */
  function showRivals(game, id) {
    if (visited) { const r = game.rivals.list.find(r => r.id === id); return openDialog({ title: r.info.name, body: h('div', { class: 'dialog-body' }, h('p', { class: 'describe' }, r.info.text), h('dl', { class: 'facts' }, row('crown', 'Ruler', r.info.ruler), row('people', 'People', people(r.population)))), actions: [{ label: 'Close', cls: 'btn-rose', focus: true }] }); }
    const of = page => (game, nav, id) => page(game, nav, game.rivals.list.find(r => r.id === id));
    openPanel({ start: id && game.rivals.awake ? 'kingdom' : 'home', param: id, pages: {
      home: { title: 'Neighbours', render: rivalsPage },
      kingdom: { title: rivalName, back: 'home', tabs: of(rivalTabs) },
      port: { title: id => tx`Trade with ${rivalName(id)}`, back: 'home', render: (game, nav, id) => [text(game.rivals.get(id).info.text), commerce.tradePage(game, nav, id)] },
    } });
  }
  const independent = r => r.status !== 'joined' && r.status !== 'conquered';
  /** How things stand between the player and a kingdom. */
  const standing = r => STATUS[r.status] ?? r.attitude;
  const dealsText = n => (n ? tx`${n} ${n === 1 ? 'deal' : 'deals'} running` : 'No deals running');
  const dealsWith = (game, id) => game.rivals.deals.filter(d => d.rival === id).length;
  function rivalsPage(game, nav) {
    const all = game.rivals;
    if (!all.awake) return [h('p', { class: 'describe' }, 'Two other kingdoms live far across the sea. They will notice you once you are a City.'),
      h('ul', { class: 'sea-list' }, RIVALS.map(r => entry(tx`${r.ruler} of ${r.name}`, text(r.text), dot(r.color))))];
    const port = p => { const mark = icon('ship'); mark.style.background = p.info.color; return pageLink(nav, 'port', p.id, { mark, name: p.info.name, fact: [h('span', {}, p.info.ruler), h('span', {}, dealsText(dealsWith(game, p.id)))] }); };
    return h('ul', { class: 'page-links kingdoms' }, all.ports.map(port), all.list.map(r => {
      const threats = all.threats.filter(t => t.rival === r.id), mark = icon('crown'); mark.style.background = r.info.color;
      return pageLink(nav, 'kingdom', r.id, { mark, name: r.info.name, calls: threats.length > 0, fact: [h('span', {}, r.info.ruler), h('span', { class: r.atWar ? 'loss' : '' }, standing(r)),
        independent(r) && !r.atWar && h('span', {}, dealsText(dealsWith(game, r.id))), threats.length > 0 && h('span', { class: 'loss' }, comingText(threats))] });
    }));
  }
  const stateOf = r => r.atWar ? h('p', { class: 'rival-state war' }, icon('swords'), tx`You are at war with ${r.info.name}.`) : r.status === 'ally' && h('p', { class: 'rival-state' }, icon('hands'), tx`${r.info.name} is your ally.`);
  /** One thing to do with a kingdom: what it takes, what it brings, and the button. */
  const rivalRow = (r, key, name, o, label, action, extra) => { const no = blockedBy(o); return entry(name, [text(o.text ?? extra), offer(o), why(no)], orderButton(key, label, () => onRival?.(action, r.id), { disabled: !!no }), no ? 'blocked' : ''); };
  const peaceRow = (game, r) => r.atWar && rivalRow(r, 'peace', 'Make peace', game.rivals.peaceOffer(r.id), 'Offer', 'makePeace', 'The fighting stops at once.');
  /** All about one kingdom: how it likes the player, trade and war. */
  const rivalTabs = (game, nav, r) => [{ id: 'friends', label: 'Friendship', render: () => rivalPage(game, r) },
    independent(r) && { id: 'trade', label: 'Trade', render: () => commerce.tradePage(game, nav, r.id) },
    independent(r) && mayFight(game) && { id: 'war', label: 'War', calls: game.rivals.threats.some(t => t.rival === r.id), render: () => warPage(game, r) }];
  function rivalPage(game, r) {
    const all = game.rivals, { id, info } = r, land = LANDS.find(l => l.name === info.land);
    const head = h('div', { class: 'rival-head' }, h('div', {}, h('b', { class: 'rival-ruler' }, info.ruler), independent(r) && h('p', { class: 'hint' }, `${tr(people(r.population))}, ${tr(tx`${r.soldiers} ${r.soldiers === 1 ? 'soldier' : 'soldiers'}`)}`)), land && visit(land));
    if (!independent(r)) return [head, h('p', { class: 'rival-state' }, icon('crown'), tx`${info.name} is ${STATUS[r.status]}.`)];
    return [head, stateOf(r),
      scale('Relation', r.relation, -100, r.attitude, 'meter-leaf'), scale('Admiration for you', r.admiration, 0, admirationWord(r.admiration), 'meter-rose'),
      r.admiration >= 50 && h('p', { class: 'hint' }, game.rank > 4 ? tx`When it is full, ${info.name} joins your kingdom.` : 'It stops at 60 until you rule the Isles of Love.'),
      h('ul', { class: 'sea-list' }, peaceRow(game, r),
        rivalRow(r, 'gift', 'Send a gift', { ...all.giftOffer(id), text: r.request ? all.giftOffer(id).text : '' }, 'Send', 'gift'),
        !r.atWar && rivalRow(r, 'feast', 'Invite to a feast', { ...all.feastOffer(id), text: '' }, 'Invite', 'feast'),
        !r.atWar && r.status !== 'ally' && rivalRow(r, 'ally', 'Alliance', { ...all.allyOffer(id), relation: 0, text: 'Allies never attack each other.' }, 'Propose', 'ally'))];
  }
  function warPage(game, r) {
    const { id, info } = r, all = game.rivals;
    if (r.atWar) return [threatBox(game, id), stateOf(r), planner(game, r), h('ul', { class: 'sea-list' }, peaceRow(game, r))];
    const o = all.warOffer(id), most = all.mostToSend;
    return [threatBox(game, id), stateOf(r) || h('p', { class: 'rival-state' }, icon('hands'), tx`You are at peace with ${info.name}.`), h('ul', { class: 'sea-list' },
      entry('Declare war', [text(o.text ?? 'For when words have failed.'), r.status !== 'ally' && most > 0 && text(tx`Chance to win a raid with ${most} ${most === 1 ? 'soldier' : 'soldiers'}: ${percent(all.attackOffer(id, 'raid', (r.lands ?? [info.land])[0], most).odds)}.`), offer({ love: -(o.loveCost ?? 0) }), why(o.reason)],
        orderButton('war', 'War', () => confirmWar(info, o, () => onRival?.('declareWar', id)), { cls: 'btn-plain', icon: 'swords', disabled: !!o.reason }), o.reason ? 'blocked' : ''))];
  }
  function confirmWar(info, o, run) {
    openDialog({ title: tx`Declare war on ${info.name}?`, cls: 'dialog-destroy', body: h('p', { class: 'describe' }, tx`All deals with ${info.name} end and ${info.ruler} will send soldiers.${o.loveCost ? tx` It costs you ${o.loveCost}% love at once.` : ''}`),
      actions: [{ label: 'Keep the peace', cls: 'btn-plain', focus: true }, { label: 'Declare war', cls: 'btn-rose', icon: 'swords', run: order(run) }] });
  }
  /** Plans an attack: what for, how many, the chance to win, and one button. Every choice changes the words in place, never the whole panel. */
  function planner(game, r) {
    const all = game.rivals, lands = r.lands ?? [r.info.land], most = Math.max(1, all.mostToSend);
    if (all.armies.some(a => a.own && a.rival === r.id && !a.back)) return h('p', { class: 'rival-state' }, icon('ship'), 'An army is already on its way there.');
    if (!lands.includes(plan.land)) plan.land = lands[0];
    if (!DIFFICULTIES[game.difficulty].invasions) plan.kind = 'raid';
    const goal = (kind, sign, name) => {
      const gain = h('span', {});
      return { kind, gain, el: h('label', { class: 'plan-goal' }, h('input', { type: 'radio', class: 'sr', name: 'kind', checked: plan.kind === kind, 'data-k': `kind-${kind}`, onchange: () => { plan.kind = kind; show(); } }), icon(sign), h('span', {}, h('b', {}, name), gain)) };
    };
    const goals = [goal('raid', 'coin', 'Raid'), DIFFICULTIES[game.difficulty].invasions && goal('invade', 'flag', 'Invade')].filter(Boolean);
    const where = name => h('label', { class: 'choice' }, h('input', { type: 'radio', name: 'land', checked: plan.land === name, 'data-k': `land-${name}`, onchange: () => { plan.land = name; show(); } }), h('span', {}, name));
    // plan.soldiers stays Infinity for "all of them", also when more are trained later.
    const count = stepper('soldiers', 'Soldiers to send', clamp(plan.soldiers, 1, most), 1, most, n => { plan.soldiers = n >= most ? Infinity : n; show(); });
    const odds = h('b', {}), bar = meter('', 'Chance to win'), takes = h('div', {}), no = h('p', { class: 'reason' });
    const send = button('btn-rose', 'Attack', order(() => onRival?.('attack', r.id, plan.kind, plan.land, clamp(plan.soldiers, 1, most))), 'swords', { 'data-k': 'attack' });
    const show = () => {
      const n = clamp(plan.soldiers, 1, most), offerFor = kind => all.attackOffer(r.id, kind, plan.land, n), o = offerFor(plan.kind), chance = o.odds ?? 0, reason = blockedBy(o);
      for (const g of goals) setText(g.gain, g.kind === 'raid' ? tx`Take about ${cash(offerFor('raid').loot)}` : tx`Take ${plan.land}`);
      setText(odds, `${tr(oddsWord(chance))}: ${percent(chance)}`);
      bar.el.classList.toggle('meter-leaf', chance >= 0.55); bar.el.classList.toggle('meter-rose', chance < 0.55); bar.set(chance, percent(chance));
      takes.replaceChildren(h('p', { class: 'offer' }, pair('moon', days(o.days)), pair('ship', `${o.ships} ${o.ships === 1 ? 'ship' : 'ships'}`), pair('broken', h('b', { class: 'loss' }, signedLove(-o.loveCost)))));
      setText(no, reason); no.hidden = !reason; send.disabled = !!reason;
    };
    show();
    return h('section', { class: 'plan', 'aria-label': 'Plan an attack' },
      h('div', { class: 'plan-goals', role: 'radiogroup', 'aria-label': 'Plan an attack' }, goals.map(g => g.el)),
      lands.length > 1 && h('fieldset', { class: 'choices' }, h('legend', {}, 'Where'), lands.map(where)),
      h('div', { class: 'plan-soldiers' }, h('b', {}, 'Soldiers'), count),
      h('p', { class: 'hint' }, tx`Each ship carries ${CREW} soldiers. Free ships: ${Math.max(0, game.freeShips)}.`),
      h('div', { class: 'plan-odds' }, odds, bar.el, takes), no, send);
  }
  Object.assign(ui, { commerce, showRivals });
}
