// The pages about soldiers, defence and attacks on their way.
import { tx } from '../../language/lang.js';
import { landAt } from '../../rules/game.js';
import { PORTS } from '../../rules/ports.js';
import { RIVALS } from '../../rules/rivals.js';
import { button, cash, clamp, h, icon, num, percent, setText, stepper } from '../dom.js';

/** Soldiers and defence. */
export function addArmy(ui) {
  const { onTrain, onDismiss, onQuick, meter, entry, text, why, blockedBy, offer, flat, orderButton } = ui;
  const inDays = n => (n <= 0 ? 'tonight' : n === 1 ? 'tomorrow' : tx`in ${n} days`);
  const rivalName = id => [...RIVALS, ...PORTS].find(r => r.id === id)?.name ?? id;
  const oddsWord = p => (p >= 0.9 ? 'Almost certain' : p >= 0.7 ? 'Very likely' : p >= 0.55 ? 'Likely' : p >= 0.45 ? 'Could go either way' : p >= 0.25 ? 'Risky' : 'Almost hopeless');
  /** The next attack in a few words. */
  const comingText = threats => { const t = [...threats].sort((a, b) => a.until - b.until)[0]; return tx`${rivalName(t.rival)} attacks ${inDays(t.until - ui.lastGame.day)}`; };
  /** Attacks on their way to the player: who, where, how many, how long, and what helps. */
  function threatBox(game, id) {
    return game.rivals.threats.filter(t => !id || t.rival === id).map((t, i) => h('div', { class: 'threat' }, icon('shield'), h('div', {},
      h('b', {}, t.kind === 'invade' ? tx`${rivalName(t.rival)} wants to take ${t.land}, ${inDays(t.until - game.day)}` : tx`${rivalName(t.rival)} wants to raid ${t.land}, ${inDays(t.until - game.day)}`),
      h('p', {}, tx`${t.soldiers} ${t.soldiers === 1 ? 'soldier' : 'soldiers'} are coming.${tx` Your defence there is ${num(game.defenceOf(t.land))}.`}${tx` Their chance to win: ${percent(t.odds)}.`}`),
      i === 0 && h('p', { class: 'hint' }, 'What helps: train soldiers, build a watchtower or walls there, or make peace.'))));
  }
  const armyCount = { train: 1, dismiss: 1 };
  /** Something to do with a number of soldiers. about(n): what it says and { reason } why not. Choosing changes the words in place. */
  function armyOrder(key, name, label, most, about, words, run, cls) {
    const lines = h('div', {}), go = orderButton(key, words(1), () => run?.(armyCount[key]), { cls });
    const show = n => { const { line, reason } = about(n); armyCount[key] = n; lines.replaceChildren(...flat([most > 0 && line, why(reason)])); setText(go.lastChild, words(n)); go.disabled = !!reason; };
    show(clamp(armyCount[key], 1, Math.max(1, most)));
    return entry(name, lines, most > 0 && h('div', { class: 'army-order' }, stepper(key, label, armyCount[key], 1, most, show), go), most > 0 ? 'army-entry' : 'blocked');
  }
  function armyPage(game) {
    const { soldiers, soldierRoom: room = 0, away, upkeep } = game, bar = meter('meter-leaf', 'Soldiers'), count = tx`${num(soldiers)} of ${num(room)}`;
    bar.set(room ? Math.min(1, soldiers / room) : 0, count);
    return [threatBox(game),
      room > 0 && h('section', { class: 'army-now' }, icon('shield'), h('b', {}, 'Soldiers'), h('strong', {}, count), bar.el,
        soldiers > 0 && h('p', { class: 'hint' }, away > 0 && [tx`${num(away)} away at sea`, '. '], tx`Upkeep: ${cash(upkeep)} a day.`, ' ', 'Soldiers eat, but do not work', '.')),
      h('ul', { class: 'sea-list' },
        room > 0 ? armyOrder('train', 'Train', 'Soldiers to train', game.mostToTrain, n => { const o = game.trainOffer(n); return { line: offer({ cost: o.cost }), reason: blockedBy(o) }; }, n => tx`Train ${n}`, onTrain)
          : entry('No barracks yet', text('Build barracks to house soldiers'), game.unlocked('Barracks') && button('btn-small btn-wood', 'Build', () => { ui.panel?.dialog.shut(); onQuick?.('Barracks'); }, 'hammer', { 'data-k': 'barracks' })),
        soldiers > away && armyOrder('dismiss', 'Send home', 'Soldiers to send home', soldiers - away, () => ({ line: text('They go back to work.') }), n => tx`Dismiss ${n}`, onDismiss, 'btn-plain'))];
  }
  function defencePage(game) {
    const lands = game.lands.filter(name => name === 'Home' || game.figures.some(f => landAt(f.x, f.y)?.name === name));
    return [h('p', { class: 'hint' }, 'Soldiers at home, watchtowers and walls keep a land safe.'),
      h('ul', { class: 'sea-list' }, lands.map(name => { const d = game.defenceOf(name); return entry(name, null, h('strong', { class: d ? '' : 'loss' }, d ? num(d) : 'none')); }))];
  }
  Object.assign(ui, { inDays, rivalName, oddsWord, comingText, threatBox, armyPage, defencePage });
}
