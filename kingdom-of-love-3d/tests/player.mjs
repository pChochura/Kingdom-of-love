// A player who tries everything there is, for the checks: cheap, always the same, and not clever. Whoever wants good play takes sim/bot.mjs.
import './english.mjs';
import { readFileSync } from 'node:fs';
import { Game, LANDS, TYPES } from '../js/rules/game.js';

export const copyOf = o => JSON.parse(JSON.stringify(o));
/** A kingdom of tests/saves as it was written. */
export const saved = name => JSON.parse(readFileSync(new URL(`./saves/${name}.json`, import.meta.url), 'utf8'));
/** The same kingdom after its last crown, with ships, barracks and a bank: there the open sea, wars, taxes and royal wishes have begun. */
export function lateSave(more) {
  const g = new Game({ ...saved('grown'), rank: 6, weddingDays: 10, money: 5e6, love: 95, ...more });
  for (const type of [...Array(16).fill('Harbour'), ...Array(4).fill('Barracks'), 'Bank']) if (g.buildable.includes(type)) {
    const f = g.place(type, ...g.places(type)[0]);
    while (f && g.upgrade(f, TYPES[type].paths?.[0].id));
  }
  return copyOf(g);
}
/** Numbers from 0 to 1, the same ones every time. Not those of the kingdom, which belong to the rules. */
export function dice(seed = 1) { return () => (seed = seed * 48271 % 2147483647) / 2147483647; }

/** Everything that can be undone, each as run(g, roll): what it gives is falsy when it was refused. */
export const STEPS = {
  build(g, roll) {
    const types = g.buildable.filter(t => g.unlocked(t) && !TYPES[t].mega && g.price(t) <= g.money);
    for (let i = 0; i < 4 && types.length; i++) { const type = types[Math.floor(roll() * types.length)], free = g.places(type); if (free.length) return g.place(type, ...free[Math.floor(roll() * free.length)]); }
  },
  row(g, roll) { const type = roll() < 0.5 ? 'Road' : 'Tree', free = g.places(type), at = Math.floor(roll() * free.length); return g.placeMany(type, free.slice(at, at + 3).map(([x, y]) => ({ x, y }))).placed.length; },
  upgrade(g, roll) { const f = any(g, roll); return g.upgrade(f, TYPES[f.type].paths?.[Math.floor(roll() * 2)].id); },
  raise(g) { const trees = g.figures.filter(f => f.type === 'Tree'); return trees.length && g.raiseMany(trees.slice(0, 3)).raised.length; },
  raiseTop(g) { const trees = g.figures.filter(f => f.type === 'Tree'); return trees.length && g.raiseTop(trees.slice(0, 2)).raised.length; },
  move(g, roll) { const f = any(g, roll), free = f.type === 'Monument' ? [] : g.places('Tree'); return free.length && g.move(f, ...free[Math.floor(roll() * free.length)]); },
  first(g, roll) { const f = any(g, roll); return Boolean(TYPES[f.type].jobs) && g.staffFirst(f, !f.first); },
  destroy(g, roll) { const f = any(g, roll); return !['Monument', 'Harbour', 'Barracks', 'Bank'].includes(f.type) && g.destroy(f); },
};
const any = (g, roll) => g.figures[Math.floor(roll() * g.figures.length)];

/** Everything else a player can order, each as run(g, roll). */
const ORDERS = {
  attack: g => { const r = g.rivals.kingdoms.find(r => r.atWar); return r && g.rivals.attack(r.id, g.day % 2 ? 'raid' : 'invade', r.lands[0], g.rivals.mostToSend); },
  stores: g => g.storm && !g.storm.saving && (g.storm.setSaving(true), true),
  towers: g => g.storm?.buildTower(),
  storm: g => g.storm?.send(Math.min(40, g.soldiers - g.away), g.storm.towers),
  settle: g => { const land = LANDS.find(l => l.landing && !g.voyageOffer('settle', l).reason); return land && g.sail('settle', land); },
  sail: g => g.freeShips > 5 && g.sail(['trade', 'journey', 'friends'][g.day % 3]),
  visitor: g => g.guest && g.answerVisitor(g.visitor.choices?.[g.day % g.visitor.choices.length]?.id),
  festival: g => g.day % 9 === 0 && g.holdFestival(),
  soldiers: g => g.day % 11 === 0 ? g.dismiss(1) : g.train(5),
  borrow: g => { const sum = g.loanOffer?.sums?.[0]?.sum; return sum && g.day % 2 === 0 && g.borrow(sum); },
  payOff: g => g.loan && g.day % 5 === 0 && g.payOff(),
  project: g => g.royalProject && g.payRoyalProject(),
  royal: g => { const wish = g.royal && !g.royal.wish && g.royal.offer.find(o => !o.reason); return wish && g.chooseRoyal(wish.id); },
  island: g => { const offer = g.openIslands < 4 && g.seaOffers?.offers.find(o => !o.reason); return offer && g.day % 3 === 0 && g.buyIsland(offer.name); },
  ground: g => { if (!g.canMakeGround || g.day % 4) return false; for (let x = -3; x < 18; x++) for (let y = -3; y < 18; y++) if (!g.whyNoGround(x, y)) return g.makeGround([{ x, y }]).count; return false; },
  deal: g => { for (const r of g.rivals.kingdoms) { const offer = Object.values(g.rivals.dealOffers(r.id)).flat().find(o => o?.ok); if (offer) return g.rivals.acceptDeal(r.id, offer.id); } return false; },
  gift: g => g.day % 5 === 1 && g.rivals.kingdoms[0] && g.rivals.gift(g.rivals.kingdoms[0].id),
  feast: g => g.day % 7 === 1 && g.rivals.kingdoms[0] && g.rivals.feast(g.rivals.kingdoms[0].id),
  war: g => { const r = g.rivals.kingdoms[1]; return r && !r.atWar && g.soldiers > 5 && g.rivals.declareWar(r.id); },
};

/** One day of it, and the night. did: Map that counts what was not refused, purse: what the treasury is filled up to, and with one the stores for Stormwatch are full too. Returns what nextDay() gives. */
export function busyDay(g, roll, did = new Map(), purse = 0) {
  g.money = Math.max(g.money, purse);
  if (purse && g.storm) Object.assign(g.storm.store, g.storm.wanted);
  g.takeEvents(); g.rivals.takeBattles();
  for (const [name, run] of [...Object.entries(ORDERS), ...Object.entries(STEPS)]) if (!g.over && run(g, roll)) did.set(name, (did.get(name) ?? 0) + 1);
  if (roll() < 0.3) g.undo();
  return g.nextDay();
}
export const load = save => new Game(copyOf(save));
