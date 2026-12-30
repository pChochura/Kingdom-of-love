// Who carries what to whom: the way of all goods as the rules see it, so that nobody walks about with a load for show. Pure rules: people.js draws them.
import { COMFORTS, TYPES } from './kingdom.js';
import { massAt } from './lands.js';

const TRADES = new Set(['trade', 'far', 'friends']);
const DOORS = 4; // homes that get goods from one place, the closest
const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Map of figure -> [{ to, good }]: where goods from there are used on the same island. Nothing for a place that makes nothing now. */
export function errandsOf(kingdom) {
  return kingdom.batch(() => {
    const all = new Map(), here = new Map(), add = (from, to, good) => { if (from !== to && massAt(from.x, from.y) === massAt(to.x, to.y)) (all.get(from) ?? all.set(from, []).get(from)).push({ to, good }); };
    for (const f of kingdom.figures) { const land = massAt(f.x, f.y); (here.get(land) ?? here.set(land, []).get(land)).push(f); }
    // From one workplace to the next.
    for (const f of kingdom.figures) if (!kingdom.deserted(f)) {
      if (f.type === 'Carpenter') for (const mill of kingdom.workshop(f).mills) add(mill, f, 'Timber');
      if (f.type === 'Glassworks') { const mill = kingdom.kilnWood(f); if (mill) add(mill, f, 'Timber'); }
      if (f.type === 'Weaver' || f.type === 'ShepherdHut') for (const o of kingdom.uses(f)) if (o.type === 'Farm' && !kingdom.deserted(o)) add(o, f, f.type === 'Weaver' ? 'Wool' : 'Milk');
      if (f.type === 'Granary') for (const o of kingdom.connected(f)) if (o.type === 'Mill' && kingdom.makes(o)) add(o, f, 'Flour');
    }
    // What is made goes to homes, to the market and to the ships.
    const eaten = new Set(kingdom.relief > 0 ? kingdom.comforts.flatMap(c => Object.keys(c.goods)) : []), sails = kingdom.voyages?.some(v => TRADES.has(v.kind));
    for (const f of kingdom.figures) {
      const { good } = TYPES[f.type];
      if (!good || !kingdom.unitsOf(f)) continue;
      const near = type => here.get(massAt(f.x, f.y)).filter(o => o.type === type).sort((a, b) => far(a, f) - far(b, f));
      const [market] = near('Market'), quay = sails && (near('Harbour')[0] ?? near('Landing')[0]);
      if (market) add(f, market, good);
      if (quay) add(f, quay, good);
      if (eaten.has(good)) for (const home of near('House').slice(0, DOORS)) add(f, home, good);
    }
    return all;
  });
}
