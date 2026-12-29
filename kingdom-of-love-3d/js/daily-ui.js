// What the player sees of the Town of the Day: the page at home with the stamps, the note beside the board while a town is played, and how it ended. The rules are in daily.js.
import { SEASONS } from './kingdom.js';
import { DAYS, WARMTH, TWISTS, GOALS, heartsFor } from './daily.js';
import { STAMPS, album, keptTown, town, today, townOn } from './town.js';
import { RESCUES, HOLD } from './rescue.js';
import { h, icon, button, setText, cash, people, clamp, nameOf, signedLove } from './dom.js';
import { tr, tx, language } from './lang.js';
import { shareText } from './share.js';
import { homeAddress } from './transfer.js';

/** An amount of what counts in a town. */
const amount = (goal, n) => goal === 'people' ? tr(people(n)) : goal === 'income' ? tx`${cash(n)} a day` : cash(n);
/** What a rescue asks for: say: the problem as a wish. label, show: one line of what must hold. */
const AIMS = {
  love: { say: () => 'See to it that love no longer fades.', label: 'Love a day', show: n => n ? signedLove(n) : '0%' },
  plants: { say: n => tx`Let at least ${n} plants stand where they do not dry out.`, label: 'Plants that do not dry out', show: String },
  wood: { say: n => tx`Let the sawmills earn at least ${cash(n)} a day.`, label: 'Sawmills earn a day', show: cash },
  income: { label: 'Money a day', show: cash }, people: { label: 'Inhabitants', show: String },
};
const titleOf = t => t.rescue ? RESCUES[t.rescue].name : TWISTS[t.twist].name;
const wishOf = t => { if (!t.rescue) return GOALS[t.goal].text; const [[of, least]] = Object.entries(t.aims); return AIMS[of].say(least); };
/** How a town ended, in a few words. s: { hearts, value }, from the game or the album. */
const resultOf = (t, { hearts: n, value }) => !t.rescue ? amount(t.goal, value) : n === 1 ? 'Not solved yet' : tx`Solved in ${DAYS - value} days`;
const dateOf = (id, month = 'long') => new Date(id + 'T00:00:00').toLocaleDateString(language, { day: 'numeric', month });
const hearts = (n, cls = '') => h('span', { class: `hearts ${cls}`, role: 'img', 'aria-label': n === 1 ? '1 heart of 3' : tx`${n} hearts of 3` }, [1, 2, 3].map(i => icon('heart', i <= n ? '' : 'empty')));

/** thumb, meter, openDialog: from ui.js. onPlay(): goes to the town of today. onClaim(): takes a keepsake for seven stamps and returns its type, or null. onLeave(): home again. onAgain(): the same town from the start. */
export function createDaily({ thumb, meter, openDialog, onPlay, onClaim, onLeave, onAgain }) {
  const about = t => t.rescue ? aboutRescue(t) : [
    h('p', { class: 'level' }, TWISTS[t.twist].name), h('p', { class: 'describe' }, TWISTS[t.twist].text),
    h('p', { class: 'describe town-goal' }, h('b', {}, GOALS[t.goal].text), ' ', tx`You have ${DAYS} days, from the first day of ${SEASONS.find(s => s.id === t.season).name.toLowerCase()} on.`),
    h('ul', { class: 'town-hearts' }, h('li', {}, hearts(1), h('span', {}, 'Finish the town')), t.hearts.map((n, i) => h('li', {}, hearts(i + 2), h('span', {}, tx`${amount(t.goal, n)} and ${WARMTH}% love`))))];

  const aboutRescue = t => { const r = RESCUES[t.rescue], [, ...keep] = Object.entries(t.aims); return [
    h('p', { class: 'level' }, r.name), h('blockquote', { class: 'town-letter' }, h('p', {}, r.letter), h('footer', {}, 'The mayor')),
    h('p', { class: 'describe town-goal' }, h('b', {}, wishOf(t)), ' ', tx`It has to hold on ${HOLD} mornings in a row, and you have ${DAYS} days.`),
    h('p', { class: 'describe' }, 'Meanwhile nothing else may suffer:', ' ', keep.map(([of, least], i) => [i ? ', ' : '', tr(AIMS[of].label), ' ', tx`at least ${AIMS[of].show(least)}`]), '.'),
    h('ul', { class: 'town-hearts' }, ['Hold out for ten days', 'Solve the problem', tx`Solve it within ${t.fast} days`].map((text, i) => h('li', {}, hearts(i + 1), h('span', {}, text))))]; };

  /** At home: the town of today and the album. canClaim: whether there is a kingdom to put a keepsake in. */
  function showToday(canClaim) {
    const t = townOn(today()), a = album(), done = a.stamps[t.id], begun = Boolean(keptTown(t.id)), filled = a.waiting ? STAMPS : a.count % STAMPS;
    const dialog = openDialog({ title: 'Town of the Day', cls: 'dialog-town', body: h('div', { class: 'dialog-body' },
      h('p', { class: 'hint' }, tx`${dateOf(t.id)}. The same small town for everyone, and a new one at midnight.`), about(t),
      done && h('p', { class: 'town-best' }, hearts(done.hearts), h('span', {}, tx`Your best: ${resultOf(t, done)}`)),
      h('h3', {}, 'Your stamps'),
      h('div', { class: 'stamps', role: 'img', 'aria-label': tx`${filled} of ${STAMPS} stamps` }, Array.from({ length: STAMPS }, (_, i) => h('span', { class: i < filled ? 'stamp' : 'stamp bare' }, icon('heart')))),
      a.waiting > 0 && canClaim ? h('div', { class: 'link-buttons' }, button('btn-wood', 'Take your keepsake', () => { const type = onClaim(); if (!type) return; dialog.shut(); showGift(type); }, 'crown'))
        : h('p', { class: 'hint' }, a.waiting > 0 ? 'A keepsake waits for you. Continue a kingdom to take it.' : 'Every town you finish gives a stamp, and seven stamps give a keepsake for your kingdom. Stamps stay, however long you are away.')),
      actions: [{ label: 'Not now', cls: 'btn-plain' }, { label: begun && !done ? 'Go on' : done ? 'Play again' : 'Play', cls: 'btn-rose', icon: 'love', focus: true, run: onPlay }] });
  }
  const showGift = type => openDialog({ title: 'A keepsake for your town', body: h('div', { class: 'dialog-body town-gift' }, thumb(type), h('p', { class: 'level' }, nameOf(type)), h('p', { class: 'describe' }, 'It waits in the build menu.')), actions: [{ label: 'Close', cls: 'btn-rose', focus: true }] });
  /** Today's town in a few words, for a button. */
  const factOf = () => { const { stamps, waiting } = album(), done = stamps[today()]; return waiting ? 'A keepsake waits for you' : done ? 'Finished for today' : titleOf(townOn(today())); };
  const calls = () => { const a = album(); return a.waiting > 0 || !a.stamps[today()]; };

  // ---- in the town
  /** What this town is about. first: before anything was done. */
  const showAbout = (t, first) => openDialog({ title: 'Town of the Day', cls: 'dialog-town', body: h('div', { class: 'dialog-body' }, about(t), h('p', { class: 'hint' }, 'Your own kingdom is safe and waits at home.')),
    actions: [{ label: first ? 'Begin' : 'Close', cls: 'btn-rose', icon: first ? 'love' : undefined, focus: true }] });
  const bar = meter('meter-leaf', 'Three hearts'), tick = h('span', { class: 'goal-tick' }), name = h('b', { class: 'wish-text' }), left = h('span', { class: 'wish-days' }), have = h('span', { class: 'wish-count' }), warm = h('span'), next = h('span');
  bar.el.classList.add('with-goal'); bar.el.append(tick);
  const aims = h('span', { class: 'town-aims' });
  let game = null;
  /** The note beside the board. A tap says the rest. */
  const note = h('button', { type: 'button', class: 'wish town-note', onclick: () => game && showAbout(game.town) },
    h('span', { class: 'wish-head' }, h('span', { class: 'wish-label' }, 'Town of the Day'), left), name, town?.rescue ? aims : h('span', { class: 'wish-row' }, bar.el, have), h('span', { class: 'wish-reward' }, next, warm));
  function refresh(g) {
    game = g;
    if (g.town.rescue) return refreshRescue(g);
    const { town: t, standing: { value, love, warm: enough } } = g, [two, three] = t.hearts, now = heartsFor(t, value, true), last = g.townDay === DAYS;
    setText(name, GOALS[t.goal].text); setText(left, last ? 'Last day' : tx`Day ${g.townDay} of ${DAYS}`); left.classList.toggle('loss', last);
    setText(have, amount(t.goal, value)); bar.set(clamp(value / three, 0, 1), amount(t.goal, value)); tick.style.left = two / three * 100 + '%';
    setText(next, now === 3 ? 'Enough for three hearts' : now === 1 ? tx`Two hearts at ${amount(t.goal, two)}` : tx`Three hearts at ${amount(t.goal, three)}`);
    setText(warm, enough ? '' : tx`Love ${love}% of ${WARMTH}%`); warm.className = enough ? '' : 'loss';
  }

  function refreshRescue(g) {
    const { town: t, aims: list, held } = g, last = g.townDay === DAYS, all = list.every(a => a.ok), days = g.day - g.first;
    setText(name, wishOf(t)); setText(left, last ? 'Last day' : tx`Day ${g.townDay} of ${DAYS}`); left.classList.toggle('loss', last);
    aims.replaceChildren(...list.map(a => h('span', { class: a.ok ? 'town-aim' : 'town-aim loss' }, h('span', {}, AIMS[a.of].label), h('b', {}, a.ok ? icon('check') : '', AIMS[a.of].show(a.have), !a.ok && ` / ${AIMS[a.of].show(a.least)}`))));
    setText(next, g.finished ? '' : all ? held ? 'One more morning like this.' : 'All is well. Now it has to hold.' : ''); setText(warm, !g.finished && days + HOLD - (all ? held : 0) <= t.fast ? tx`Three hearts until day ${t.fast}` : ''); warm.className = '';
  }

  /** how: { best, isNew, kept } from stamp(), or null when love ran out. */
  function showEnd(g, how) {
    const { town: t, standing: { value, love, warm: enough, hearts: n } } = g, result = resultOf(t, { hearts: n, value }), said = h('p', { class: 'hint', role: 'status' }), a = album();
    const text = `${tr('Town of the Day')}, ${dateOf(t.id, 'short')}: ${'♥'.repeat(n)}${'♡'.repeat(3 - n)}, ${tr(result)}`;
    const share = async () => { const what = await shareText(`${text}\n${homeAddress()}`); if (what) setText(said, what); };
    openDialog({ title: how ? ['The town stands', 'A lovely town', 'A town to remember'][n - 1] : 'Love has run out', cls: `dialog-town dialog-end ${how ? 'won' : 'lost'}`, dismissible: false,
      body: h('div', { class: 'dialog-body' }, how ? hearts(n, 'large') : icon('broken', 'end-icon'),
        how ? [h('p', { class: 'level' }, result),
          t.rescue ? endOfRescue(t, n) : h('p', { class: 'describe' }, !enough ? tx`Love is at ${love}%. With ${WARMTH}% there would be more hearts.` : n < 3 ? tx`${amount(t.goal, t.hearts[n - 1])} would be ${n === 1 ? 'two hearts' : 'three hearts'}.` : 'Nobody could ask for more.'),
          !how.isNew && h('p', { class: 'hint' }, tx`Your best: ${resultOf(t, how.best)}`),
          how.isNew && how.kept && h('p', { class: 'royal-said' }, icon('check'), a.waiting ? 'A new stamp. Seven are full: a keepsake waits at home.' : tx`A new stamp: ${a.count % STAMPS} of ${STAMPS}.`),
          !how.kept && h('p', { class: 'reason' }, 'This browser could not keep your stamp.'),
          h('div', { class: 'link-buttons' }, button('btn-wood', 'Share the result', share, 'move')), said]
          : h('p', { class: 'describe' }, 'Your people packed their things. You can try this town again as often as you like.')),
      actions: [{ label: 'Play again', cls: 'btn-plain', run: onAgain }, { label: 'Back to my kingdom', cls: 'btn-rose', icon: 'home', focus: true, run: onLeave }] });
  }
  /** The reason is told only to who found a way out: the others may want to look again. */
  const endOfRescue = (t, n) => n === 1 ? h('p', { class: 'describe' }, 'Your people held out, but the trouble is still there. Try this town again and look at what stands beside what.')
    : [h('p', { class: 'describe' }, RESCUES[t.rescue].cause), n < 3 && h('p', { class: 'hint' }, tx`Within ${t.fast} days it would be three hearts.`)];
  return { showToday, factOf, calls, note, refresh, showAbout, showEnd };
}
