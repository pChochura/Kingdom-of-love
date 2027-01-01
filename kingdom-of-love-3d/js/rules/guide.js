// The matchmaker who shows new players around: the first days, a few words at every rank, and hints that are given once. No interface here, see pages/guide.js.
// In the save, `guide` is null (nobody is shown around: older kingdoms and whoever knows the game) or { step, told }:
// step 0: the story waits for an answer, 1 to STEPS.length: a task of the first days, above: they are over and the hints begin. told: the ids of hints that were given.
import { isGreen, isPlant } from './kingdom.js';

/** needs: what it takes to build. deed: something only the player can do, see learn() in game/wishes.js. done: whether it stands already. */
export const STEPS = [
  { needs: 'House', task: 'Build a house', says: 'A house brings people, and people pay you every day.', how: 'Press Build and choose the house. Then point at a tile and confirm.', done: g => g.count('House') > 0 },
  { needs: 'Tree', task: 'Plant a tree beside it', says: 'Everyone likes a tree by the window. One beside each house is enough.', done: g => g.figures.some(f => f.type === 'House' && g.around(f, 2).some(o => isGreen(o, f))) },
  { deed: 'look', task: 'Look at the house', says: 'What lights up is what it touches. Green helps, red harms.', how: 'Touch the house on the map. Close its menu when you have seen enough.' },
  { deed: 'night', task: 'End the day', says: 'Money and love change overnight. Look at both before you sleep.' },
  { needs: 'House', task: 'Build a second house', says: 'More people, more money. But each person also needs a little love.', done: g => g.count('House') > 1 },
  { needs: 'Sawmill', task: 'Build a sawmill beside trees', says: "It earns from every tree around it. It's loud, so keep it away from the houses.", done: g => g.figures.some(f => f.type === 'Sawmill' && g.uses(f).length > 0) },
  { task: 'Grow into a village', says: 'More houses, a tree beside each, and you are there.' }, // ends with the rank
];
export const OVER = STEPS.length + 1;
export const STORY = 'Two people fell in love on this spot, and somebody built them a monument. Now others want to live here too. Give them homes and keep them happy, and this will be a kingdom one day.';
export const FAREWELL = "You don't need me every day any more. I'll drop by when there's something new.";
/** What she says when a rank is reached. */
export const TALES = {
  Village: 'They want bread. For that you need wheat, a mill and water.',
  Town: 'Water makes the wheat grow. The bigger the pond, the taller the wheat.',
  City: "It's getting crowded. Every new person now needs more love than the last.",
  'Kingdom of Love': 'You did it! But I can see islands on the horizon…',
};

/** about: what the hint is about, a heading or a type of building. when(game): whether it is the moment for it; hints about a type come when it is placed for the first time. */
export const HINTS = {
  love: { about: 'When love falls', text: 'People cost more love than your town gives. Raise trees, or wait with new homes.', when: g => g.loveDrift < -0.5 },
  workers: { about: 'Too few workers', text: 'Some jobs are empty, and a place without people makes nothing. Build homes.', when: g => g.staffing < 1 },
  autumn: { about: 'Before winter', text: 'Winter is coming. A sawmill keeps homes warm.', when: g => g.season.id === 'autumn' },
  bonus: { about: 'Close to 75% love', text: 'From 75% love, everything earns a quarter more.', when: g => g.love >= 70 && g.love < 75 },
  dry: { about: 'Dry plants', text: 'Dry plants wither. A well or a sprinkler keeps them alive.', when: (g, f) => isPlant(f) && !g.watered(f) },
  Road: { about: 'Road', text: 'A building can be part of the road. A tree or a pond breaks it.' },
  Mill: { about: 'Mill', text: 'The mill needs water too. Without it, it earns nothing.' },
  Sprinkler: { about: 'Sprinkler', text: 'It keeps plants alive, but wheat needs a big pond to grow tall.' },
  PavedRoad: { about: 'PavedRoad', text: 'This one carries goods, but only if the paving has no gaps.' },
  Market: { about: 'Market', text: 'It earns more for every different kind of goods.' },
  choice: { about: 'The choice at level 4', text: 'This is for good, but you can undo it until the day ends.', when: () => true },
};
/** Of several hints the first whose moment it is, or undefined. One that was given does not come again, and during the first days there are tasks enough. */
export const hintNow = (game, ids, figure) => game.guide?.step === OVER ? ids.find(id => HINTS[id] && !game.guide.told.includes(id) && (HINTS[id].when?.(game, figure) ?? true)) : undefined;

/** Reads the guide of a save; throws when it cannot be right. */
export function readGuide(s) {
  if (s === undefined || s === null) return null;
  const { step, told } = s;
  if (!Number.isInteger(step) || step < 0 || step > OVER || !Array.isArray(told) || new Set(told).size !== told.length || !told.every(id => typeof id === 'string' && Object.hasOwn(HINTS, id))) throw new Error('Unreadable save');
  return { step, told: [...told] };
}

/** The pages of "How to play": lines of [what it is about, what there is to know, the type it needs]. What is still locked is left out. examples: pictures of small towns, see examples.js. */
export const TOPICS = [
  { id: 'basics', name: 'Money, people and love', fact: 'What keeps a kingdom going', mark: 'heart', lines: [
    ['People', 'Homes bring people. They pay you every day, and they do the work.'],
    ['Work', 'A place without people makes nothing. When there are too few, the best jobs are filled first, and you can say which places come before others.'],
    ['Signs and bubbles', 'Important signs stay until you see to them. The cross waves one away, and the menu switches them all off. Tap people to see who they are.'],
    ['Love', 'People use up love, and more of it the more crowded it gets. Trees, ponds and churches bring it back.'],
    ['Income', 'From 75% love everything earns a quarter more, below 40% a quarter less.'],
    ['Food', 'Every kind of food has its part of the bar. Hungry people work up to a quarter slower, and love stops at 60% when there is none.', 'Church'],
    ['Comfort and luxury', 'Houses above level 4 need timber, cloth and furniture. The top levels of churches, libraries, inns, plazas and guildhalls need honey, truffles, wine and pearls.', 'Church'],
    ['New goods', 'A good that begins to be needed counts after 5 days. The number on the bar says how many are left.', 'Church'],
    ['Falling love', 'The more love is missing, the faster it fades: at most 5% to 15% a night. At 0% the kingdom is lost.'],
    ['Trying things out', 'You can undo until the day ends.'],
  ] },
  { id: 'places', name: 'Good places', fact: 'What stands well beside what', mark: 'home', examples: ['homes'], lines: [
    ['Houses', 'One tree or pond beside a house is enough. A sawmill, a mill or a quarry beside it takes that love away again.'],
    ['Sawmills', 'They earn from the trees around them. Two that reach the same trees share them.'],
    ['Mills', 'Two that reach the same wheat share it.', 'Mill'],
    ['Churches', 'In the middle of the town they bring the most.', 'Church'],
    ['Prices', 'Every copy of a building makes the next one dearer. Often an upgrade is the better buy.'],
    ['A wrong place', 'Moving is cheap, and the level stays.'],
  ] },
  { id: 'wheat', name: 'Water and wheat', fact: 'Why some fields stay small', mark: 'sheaf', type: 'Wheat', examples: ['water'], lines: [
    ['Dry plants', 'Without water they lose life every night. Trees never age from level 4 on.'],
    ['How tall wheat grows', 'As tall as your best mill, but at most one level above the pond that waters it.'],
    ['Wells', 'They keep wheat alive, but do not make it grow.'],
    ['Sprinklers', 'They count as the smallest pond, whatever feeds them.', 'Sprinkler'],
    ['Ponds', 'Only the biggest one counts. Two do not add up.', 'Pond'],
    ['Canals', 'They carry the full level of the pond they start beside.', 'Canal'],
    ['Farms', 'From level 3 on, a farm nearby makes wheat one level taller.', 'Farm'],
    ['The mill', 'It needs water on its own tile too, or it earns nothing.'],
    ['Winter', 'Nothing grows, and every field keeps its height.'],
  ] },
  { id: 'roads', name: 'Roads and goods', fact: 'What is connected, and what is not', mark: 'crate', examples: ['goods'], lines: [
    ['Any road', 'It connects buildings along its sides, not at its corners.'],
    ['A building in the way', 'A single building continues the road. Two side by side need a road between them.'],
    ['What breaks it', 'Plants, water, walls and the monument.'],
    ['Who needs one', 'Granaries, markets and carpenters. The others only win a little love.', 'Granary'],
    ['Paved roads', 'Only these carry goods, 4 tiles far. A plain road or a building is a gap.', 'PavedRoad'],
    ['Cart roads', 'They carry goods 8 tiles far.', 'CartRoad'],
    ['Stables', 'One beside the road brings more deliveries.', 'Stable'],
  ] },
  { id: 'quarters', name: 'Whole quarters', fact: 'Plans that make a town rich', mark: 'map', type: 'Farm', examples: ['grain', 'wool', 'market'], lines: [] },
  { id: 'gains', name: 'What pays off', fact: 'Where to put your money', mark: 'coin', lines: [
    ['At the beginning', 'Houses with trees, then one sawmill among many trees.'],
    ['Tall trees', 'They bring far more love than small ones.'],
    ['Level 4', 'Sawmills and mills can then spare their plants.'],
    ['Pond and mill', 'Raise them together, the pond one level behind.', 'Pond'],
    ['Markets', 'Every new kind of goods makes all the others worth more.', 'Market'],
    ['A bigger town', 'First more love, then more people, above all from 50 on.', 'Pond'],
    ['Seasons', 'Autumn brings the best harvest. In winter, wood keeps homes warm.'],
    ['Not sure?', 'Ask “What next?”. It names what pays off soonest.'],
  ] },
];
