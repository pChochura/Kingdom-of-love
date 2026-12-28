// A player without a screen: it plays the real rules from js/game.js and takes what "What next?" suggests.
// Used by run.mjs to see how long a kingdom takes to reach each rank. Nothing here is part of the game.
import { Game, RANKS } from '../js/game.js';
import { startNow } from '../js/lands.js';

/** A fresh classic kingdom, as main.js starts one. */
export function freshGame({ seed, difficulty = 'normal', start, weather = true } = {}) {
  const g = new Game(null, seed, difficulty, start ?? { id: 'classic', ...startNow(), old: undefined });
  if (!weather) g.climateSeed = null; // the game as it was before weather
  return g;
}

/** Does what the best idea says, as long as the money is there. Returns how many things were done. */
function spend(g, limit = 40) {
  let done = 0;
  while (done < limit && !g.over) {
    const idea = g.advice.find(i => i.short === 0 && (i.kind === 'build' || i.kind === 'upgrade' || i.kind === 'choose'));
    if (!idea) break;
    const ok = idea.kind === 'build' ? g.place(idea.type, idea.x, idea.y)
      : idea.kind === 'upgrade' ? g.upgrade(idea.figure)
      : g.choose(idea.figure, g.choices(idea.figure)?.[0]?.id);
    if (!ok) break; // the idea did not work out; try again tomorrow
    done++;
  }
  return done;
}

/**
 * Plays one kingdom to its first win (or to maxDays, or to its end).
 * Returns { rankDay: [day each rank was reached], won, over, days, money, love, people }.
 */
export function play({ seed, difficulty = 'normal', maxDays = 400, until = RANKS.findIndex(r => r.win), start, before, weather = true } = {}) {
  const g = freshGame({ seed, difficulty, start, weather });
  const rankDay = [0];
  while (g.day < maxDays && !g.over && g.rank < until) {
    before?.(g);
    spend(g);
    g.nextDay();
    while (rankDay.length <= g.rank) rankDay.push(g.day);
  }
  return { rankDay, reached: g.rank, won: g.rank >= until, over: g.over, days: g.day, money: Math.round(g.money), love: Math.round(g.love), people: g.population };
}
