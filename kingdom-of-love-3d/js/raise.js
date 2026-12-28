// The words of the bar while trees are being chosen that go up a level together. Which ones can is for the rules to say: Kingdom.planRaise.
import { tx, tr } from './lang.js';
import { cash } from './dom.js';

const trees = n => `${n} ${n === 1 ? 'tree' : 'trees'}`;

/**
 * state: what planRaise() found, with planned: how many trees are chosen, note, drawing, and done: { count, left } after a pass.
 * tap: what the player does to a tile, in one word. slim: a small screen, where only what must be said is said.
 */
export function raiseWords({ planned = 0, count = 0, able = 0, cost = 0, total = 0, money = 0, highest = 0, held = 0, note, drawing, done }, { tap, slim }) {
  const poor = planned > 0 && count < able;
  const skipped = [highest && tx`${trees(highest)} at the highest level`, held && tx`${trees(held)} waiting for a better sawmill or nursery nearby`].filter(Boolean).join(', ');
  const status = note || (drawing ? 'Let go when you have them all. Nothing is raised yet.'
    : planned ? [poor && (count ? tx`The money lasts for ${count} of ${able}. ${tx`You need ${cash(Math.ceil(total - money))} more.`}` : tx`You need ${cash(Math.ceil(total - money))} more.`),
      skipped && tx`Skipped: ${skipped}.`, !poor && !skipped && !slim && tx`Each goes up one level. ${tap} a tree to add it or to leave it out.`].filter(Boolean).join(' ')
    : done ? [tx`${trees(done.count)} went up one level.`, done.left > 0 && tx`The money ran out before ${trees(done.left)}.`].filter(Boolean).join(' ')
    : tx`${tap} the trees that should go up one level, or hold and drag over them.`);
  return { name: planned ? trees(planned) : 'Raise trees', status, bad: !drawing && (Boolean(note) || poor || planned > 0 && !count), go: count ? tx`Raise ${count} for ${cash(cost)}` : tr('Raise'), undo: !planned && Boolean(done) };
}
