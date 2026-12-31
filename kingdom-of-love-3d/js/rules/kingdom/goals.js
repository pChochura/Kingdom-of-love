// The goals to reach in any order, and what another map changes about goals, seasons and prices.
import { tx } from '../../language/lang.js';
import { RANKS, SEASONS, SETTLE_COST, VARIETY } from './balance.js';
import { TYPES } from './types.js';
import { ISLANDS, onStart } from '../land/lands.js';

// Goals to reach in any order. have: how far the kingdom is.
export const DEEDS = [
  { id: 'harbour', name: 'Set sail', text: 'Build a harbour', goal: 1, money: 100, love: 5, have: g => g.count('Harbour') },
  { id: 'grown', name: 'Green fingers', text: 'Have 8 plants grown by nurseries and farms', goal: 8, money: 150, love: 5, have: g => g.figures.filter(f => f.grown).length },
  { id: 'fish', name: 'Gone fishing', text: 'Run 3 fisheries', goal: 3, money: 150, love: 3, have: g => g.count('Fishery') },
  { id: 'master', name: 'Masterpiece', text: 'Raise a building to its highest level', goal: 1, money: 200, love: 5, have: g => g.figures.filter(f => f.type !== 'Landing' && TYPES[f.type].road && !TYPES[f.type].noLevels && f.level === TYPES[f.type].cost.length).length },
  { id: 'island', name: 'New shores', text: 'Settle an island', goal: 1, money: 300, love: 8, have: g => g.settled.length },
  { id: 'goods', name: 'Well stocked', text: 'Have 4 kinds of goods', goal: 4, money: 400, love: 5, have: g => g.goods.length },
  { id: 'jobs', name: 'Busy hands', text: 'Give 20 people a job', goal: 20, money: 500, love: 5, have: g => Math.min(g.jobs, g.population) },
  { id: 'voyages', name: 'Old salts', text: 'Bring 8 voyages home', goal: 8, money: 700, love: 5, have: g => g.voyagesDone },
  { id: 'isle-life', name: 'Island life', text: 'Have 12 people live on one island', goal: 12, money: 900, love: 8, have: g => Math.max(...ISLANDS.map(l => g.peopleOn(l))) },
  // Given only in the night: the first morning with truffles has something to tell.
  { id: 'truffles', name: 'Truffle hunters', text: 'Let the pigs of a farm find truffles under a walnut tree', goal: 1, money: 300, love: 5, have: g => g.dawning && g.figures.some(f => f.type === 'Farm' && g.digs(f).length) ? 1 : 0 },
  { id: 'income', name: 'Full coffers', text: 'Earn $2,000 a day', goal: 2000, money: 0, love: 10, have: g => g.moneyProduction },
  { id: 'landmark', name: 'Talk of the town', text: 'Build a landmark', goal: 1, money: 500, love: 5, have: g => g.figures.filter(f => TYPES[f.type].unique).length },
  { id: 'islands', name: 'Island hopper', text: 'Settle every island', goal: 3, money: 1500, love: 10, have: g => g.settled.filter(l => !l.shape).length },
  { id: 'all-goods', name: 'A bit of everything', text: tx`Have ${VARIETY} kinds of goods`, goal: VARIETY, money: 3000, love: 10, have: g => g.goods.length },
  { id: 'adored', name: 'Truly adored', text: 'Reach 100% love', goal: 100, money: 1000, love: 0, have: g => Math.floor(g.love) },
];

export let baseDays = SEASONS.map(s => s.days); // what the map says; see Kingdom.climate
// What another map changes: goals, seasons and prices. The arrays and what is in them stay the same objects.
const PLAIN = RANKS.map(r => ({ ...r }));
onStart(({ lands, ranks, seasons, settle }) => {
  const early = ranks.flatMap(r => r.early ?? []); // comes with this rank instead of a later one
  RANKS.forEach((r, i) => { const { early: more = [], ...goals } = ranks[i], { unlocks } = PLAIN[i]; Object.assign(r, PLAIN[i], goals, { unlocks: early.length ? [...unlocks.filter(t => !early.includes(t)), ...more] : unlocks }); });
  for (const s of SEASONS) s.days = seasons[s.id];
  baseDays = SEASONS.map(s => s.days);
  SETTLE_COST.splice(0, SETTLE_COST.length, ...settle);
  DEEDS.find(d => d.id === 'islands').goal = lands.filter(l => l.kind).length; // those of the map; what comes later in the open sea is no part of it
});
