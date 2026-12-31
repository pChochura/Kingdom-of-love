// A player without a screen: it plays the real rules from js/rules/game.js and takes what "What next?" suggests.
// Used by run.mjs to see how long a kingdom takes to reach each rank. Nothing here is part of the game.
import { Game, RANKS } from '../js/rules/game.js';
import { startNow } from '../js/rules/land/lands.js';

/** Days on which a game is looked at, to see how a kingdom does after it has won. */
export const SNAP_DAYS = [60, 90, 120];
/** A fresh classic kingdom, as page/kingdoms.js starts one. */
export function freshGame({ seed, difficulty = 'normal', start, weather = true, heed = true } = {}) {
  const g = new Game(null, seed, difficulty, start ?? { id: 'classic', ...startNow(), old: undefined });
  if (!weather) g.climateSeed = null; // the game as it was before weather
  g.heed = heed;
  if (!heed) g.outlook = () => []; // a player who never looks at the forecast: "What next?" says nothing about the weather
  return g;
}

/** Does what the best idea says, as long as the money is there. Returns how many things were done. */
function spend(g, limit = 40) {
  let done = 0;
  // A player who watches the weather puts up a station as soon as the town can afford one beside its other plans.
  if (g.heed && g.rank >= 2 && g.hasWeather && !g.figures.some(f => f.type === 'Station') && g.money > 3 * g.cheapest('Station')) {
    const spot = g.spots('Station').sort((a, b) => b.score - a.score)[0];
    if (spot && g.place('Station', spot.x, spot.y)) done++;
  }
  if (g.heed && g.hasWeather && g.station.level && g.station.level < 3 && g.money > 4 * (g.upgradeInfo(g.station).cost ?? 1e9)) g.upgrade(g.station);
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
export function play({ seed, difficulty = 'normal', maxDays = 400, until = RANKS.length, start, before, weather = true, heed = true } = {}) {
  const g = freshGame({ seed, difficulty, start, weather, heed });
  const rankDay = [0], snaps = {};
  while (g.day < maxDays && !g.over && g.rank < until) {
    before?.(g);
    spend(g);
    if (snaps !== null && SNAP_DAYS.includes(g.day)) snaps[g.day] = { people: g.population, income: Math.round(g.moneyProduction), love: Math.round(g.love), money: Math.round(g.money) };
    g.nextDay();
    while (rankDay.length <= g.rank) rankDay.push(g.day);
  }
  return { snaps, rankDay, reached: g.rank, won: g.rank >= until, over: g.over, days: g.day, money: Math.round(g.money), love: Math.round(g.love), people: g.population };
}
