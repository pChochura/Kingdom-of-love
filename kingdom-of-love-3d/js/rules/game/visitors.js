// Who may come by, and what the player can answer them.
import { tx } from '../../language/lang.js';
import { cash, missing } from './shared.js';
import { TYPES } from '../kingdom.js';
import { platform } from '../../platform.js';

const smallestHome = g => g.figures.filter(f => f.type === 'House' && f.level < TYPES.House.cost.length).sort((a, b) => a.level - b.level)[0];

/** Apple counts a bet as gambling, even one with the money of a game, and takes that only from companies. So nobody bets on iPhones: there a juggler tosses the coin for nothing. Both have the same id, so a kingdom can move from one device to another while they wait. */
export const GAMBLER = {
  id: 'gambler', name: 'A cheerful gambler', text: () => '"Heads you win, tails I win. An honest coin, I swear!"',
  choices: [
    { id: 'play', label: () => 'Toss the coin', cost: 1, says: v => tx`Half the time you win ${cash(v.n * 2.2)}, else your stake is gone.`, act: (g, v) => { const won = g.random() < 0.5; if (won) g.earn(Math.round(v.n * 2.2)); return won ? tx`You win ${cash(v.n * 2.2)}!` : 'Tails. The gambler wins.'; } },
    { id: 'watch', label: () => 'Only watch the tricks', love: 2 },
    { id: 'pass', label: () => 'Show them the road' },
  ],
};
export const JUGGLER = {
  id: 'gambler', name: 'A cheerful juggler', text: () => '"Seven balls, four plates and one coin! Heads, and there is a gift for you."',
  choices: [
    { id: 'play', label: () => 'Toss the coin', says: v => tx`It costs nothing. Half the time you get ${cash(v.n * 0.2)}.`, act: (g, v) => { const won = g.random() < 0.5; if (won) g.earn(Math.round(v.n * 0.2)); return won ? tx`Heads! You get ${cash(v.n * 0.2)}.` : 'Tails. No gift this time.'; } },
    { id: 'watch', label: () => 'Only watch the tricks', love: 2 },
    { id: 'pass', label: () => 'Show them the road' },
  ],
};

// Who may come by. n: a day's income of the kingdom when they came; all sums are made from it, so what a choice says is what it does.
// cost, love, money: paid, given or taken at once. boost: something that lasts. needs: why it cannot be chosen. act: anything else.
export const VISITORS = [
  {
    id: 'merchant', name: 'A travelling merchant', when: g => missing(g).length, text: v => tx`"I have a warehouse full of ${v.good.toLowerCase()}. Shall we do business?"`,
    choices: [
      { id: 'buy', label: v => tx`Buy ${v.good.toLowerCase()}`, cost: 1.5, says: v => tx`You have ${v.good.toLowerCase()} for 10 days: markets, ships and winter homes count it.`, boost: v => ({ days: 10, good: v.good }) },
      { id: 'sell', label: () => 'Sell your own goods', money: 1, love: -2, says: () => 'Your people miss them for a while.', needs: g => g.goods.length ? '' : 'You have no goods to sell.' },
      { id: 'pass', label: () => 'No, thank you' },
    ],
  },
  {
    id: 'royals', name: 'A royal couple', when: g => g.love >= 40, text: () => '"We heard so much about your kingdom. We would love to dine here!"',
    choices: [
      { id: 'feast', label: () => 'Hold a feast', cost: 2.5, love: 14 },
      { id: 'supper', label: () => 'Offer a simple supper', cost: 0.5, love: 4 },
      { id: 'pass', label: () => 'Send them on', love: -3, says: () => 'They take it badly.' },
    ],
  },
  {
    id: 'refugees', name: 'A family without a home', when: smallestHome, text: () => '"A storm took our house. May we stay?"',
    choices: [
      { id: 'home', label: () => 'Let them build onto a house', love: -4, says: () => 'Your smallest house grows by one level, at no cost. It gets crowded for a while.', needs: g => smallestHome(g) ? '' : 'No house has room to grow.', act: g => { smallestHome(g).level++; } },
      { id: 'help', label: () => 'Pay for their journey', cost: 0.8, love: 7 },
      { id: 'pass', label: () => 'Turn them away', love: -3 },
    ],
  },
  {
    id: 'bard', name: 'A bard', text: () => '"A song for a bed? Or a whole week of songs for a purse?"',
    choices: [
      { id: 'week', label: () => 'Pay for a week of songs', cost: 1, says: () => '3% love a day for 7 days.', boost: () => ({ days: 7, love: 3 }) },
      { id: 'song', label: () => 'One song for supper', love: 3 },
      { id: 'pass', label: () => 'We like it quiet' },
    ],
  },
  {
    id: 'gardener', name: 'An old gardener', text: () => '"My cart is full of saplings, and my hands still know their work."',
    choices: [
      { id: 'plant', label: () => 'Plant the saplings', cost: 0.5, says: () => '4 conifers on free tiles beside what you have. You can build over them.', act: g => g.plantSaplings(4) },
      { id: 'care', label: () => 'Look after our plants', cost: 0.2, says: () => 'Every plant is as good as new.', act: g => { for (const f of g.figures) if (TYPES[f.type].maxLife) f.life = g.maxLife(f); } },
      { id: 'pass', label: () => 'Wish them a good day' },
    ],
  },
  {
    id: 'sailors', name: 'Shipwrecked sailors', when: g => g.settled.length || g.count('Harbour') || g.count('Fishery'), text: () => '"Our ship is on the rocks! Help us mend it, and we will not forget it."',
    choices: [
      { id: 'mend', label: () => 'Mend their ship', cost: 1, says: v => tx`They come back in 8 days with ${cash(v.n * 2)}.`, boost: v => ({ days: 8, money: v.n * 2 }) },
      { id: 'host', label: () => 'Give them soup and blankets', cost: 0.2, love: 5 },
      { id: 'salvage', label: () => 'Keep what washed ashore', money: 1, love: -6 },
    ],
  },
  {
    id: 'teacher', name: 'An old teacher', text: () => '"I taught half the world to read and to reckon. Is there a class for me here?"',
    choices: [
      { id: 'hire', label: () => 'Open a school for 12 days', cost: 1, says: () => 'Everything earns 15% more for 12 days.', boost: () => ({ days: 12, income: 0.15 }) },
      { id: 'story', label: () => 'Ask for a story', love: 3 },
      { id: 'pass', label: () => 'Not today' },
    ],
  },
  {
    id: 'matchmaker', name: 'A matchmaker', text: () => '"So many shy hearts here! Give me one evening."',
    choices: [
      { id: 'ball', label: () => 'Hold a ball', cost: 1.5, love: 9 },
      { id: 'walk', label: () => 'Arrange a walk in the park', cost: 0.3, says: () => '1.5% love a day for 4 days.', boost: () => ({ days: 4, love: 1.5 }) },
      { id: 'pass', label: () => 'Love finds its own way' },
    ],
  },
  {
    id: 'architect', name: 'An architect', text: () => '"What a charming town. May I improve it a little?"',
    choices: [
      { id: 'hire', label: () => 'Hire the architect', cost: 0.8, says: () => 'Upgrades cost 20% less for 5 days.', boost: () => ({ days: 5, upgrades: 0.2 }) },
      { id: 'draw', label: () => 'Let them draw the town', love: 2 },
      { id: 'pass', label: () => 'We like it as it is' },
    ],
  },
  platform === 'ios' ? JUGGLER : GAMBLER,
];
