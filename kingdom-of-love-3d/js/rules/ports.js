// Two trading towns far beyond the open sea. They come once no rival is left to trade with, and only trade: they have no land on the map, no soldiers, and no feelings. To the deals in rivals.js a port is a rival that never changes.
import { ALL_GOODS, COMFORTS } from './kingdom.js';

export const PORTS = [
  { id: 'farhaven', name: 'Farhaven', ruler: 'Captain Ines', color: '#4a78b5', brings: ['Fish', 'Cloth', 'Honey', 'Stone', 'Pearls'], text: 'A harbour full of sails. Captain Ines trades with everyone.' },
  { id: 'goldwick', name: 'Goldwick', ruler: 'Master Tobias', color: '#c08a2c', brings: ['Cheese', 'Furniture', 'Wine', 'Timber', 'Flour', 'Truffles'], text: 'A town of warehouses. Master Tobias counts everything twice.' },
];
const PEOPLE = 200, EARNS = 26, CARGO = 24, LOT = 8; // people, what each of them brings the town a day, units of each good it has a day, and how many it offers to who lacks none

export class Port {
  status = 'port'; atWar = false; relation = 0; admiration = 0; deals = [];
  population = PEOPLE; moneyProduction = PEOPLE * EARNS; money = 20000; // merchants never run out of money
  lot = LOT; // rivals have none: they only offer what the player lacks
  constructor(info) { this.id = info.id; this.info = info; }
  get supply() { return Object.fromEntries(this.info.brings.map(g => [g, CARGO])); }
  get comforts() { return COMFORTS.map(({ id, each }) => ({ id, need: Math.ceil(PEOPLE / each) })); }
  get stock() { const { supply } = this; return ALL_GOODS.map(good => ({ good, spare: Math.max(0, (supply[good] ?? 0) - this.deals.reduce((n, d) => d.in?.good === good ? n + d.in.n : n, 0)) })); }
  batch(work) { return work(); }
}
