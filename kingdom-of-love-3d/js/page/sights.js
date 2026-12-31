// What stands there and is nobody's building: the old kingdom across the sea, Stormwatch, and the Storm Queen.
import { TYPES } from '../rules/game.js';
import { queenAt } from '../rules/mega.js';
import { townOf } from '../rules/old.js';
import { HOME } from '../world/measures.js';
import { lookOf, modelOf, spotOf } from '../world/models/all.js';
import { queenModel, wayOf } from '../world/models/palace.js';
import { sightsOf } from '../world/models/storm.js';

/** What nobody in play has built. */
export function addSights(page) {
  const { figures3D, across, shown } = page;

  // The old kingdom across the sea, see old.js: not one of kingdoms(), so that nobody lives there and nothing counts it.
  page.town = null;
  let townOfGame = null, townSeason = ''; // townOfGame: the snapshot it was made from
  const standing = new Map(); // figure -> { body, look }
  /** Its buildings are put up once. After that only flowers change, with the season. */
  function syncTown() {
    const { old } = page.game;
    if (old !== townOfGame) {
      for (const { body } of standing.values()) across.remove(body);
      standing.clear(); townOfGame = old; page.town = old && townOf(old, page.game.day);
    } else if (!page.town || townSeason === page.game.season.id) return;
    townSeason = page.game.season.id; page.town.day = page.game.day;
    page.town.batch(() => { for (const f of page.town.figures) {
      const look = lookOf(f, page.town), was = standing.get(f);
      if (was?.look === look) continue;
      if (was) across.remove(was.body);
      const { x, z } = spotOf(f), body = across.add(look, modelOf(f, page.town), x, z);
      if (TYPES[f.type].cap) across.heat(body, 1); // warm windows in winter
      standing.set(f, { body, look });
    } });
  }
  /** What stands on Stormwatch and is nobody's building: her fort, her wall and her castle. */
  const sights = new Map(); // key and place -> body
  function syncSights() {
    const all = sightsOf(page.game), keyOf = o => `${o.key} ${o.x},${o.y}`, here = new Set(all.map(keyOf));
    for (const [key, body] of sights) if (!here.has(key)) { across.remove(body); sights.delete(key); }
    for (const o of all) if (!sights.has(keyOf(o))) { const body = across.add(o.key, o.build, o.x + (o.w - 1) / 2 - HOME, o.y + (o.h - 1) / 2 - HOME); if (o.lit) across.heat(body, 1); sights.set(keyOf(o), body); }
    return all;
  }
  /** The Storm Queen, who is nobody's building either: { key, body } at the feast she came to, or at her palace. */
  let queen = null;
  function syncQueen() {
    const f = queenAt(page.game), key = f ? `queen ${wayOf(f)} ${f.x},${f.y}` : '';
    for (const p of page.game.allOf('StormPalace')) if (p.stage === undefined) figures3D.heat(shown.get(p).body, 1); // somebody lives there: bright windows in winter
    if ((queen?.key ?? '') === key) return;
    if (queen) figures3D.remove(queen.body);
    const at = f && spotOf(f); queen = f && { key, body: figures3D.add(`queen ${wayOf(f)}`, () => queenModel(f), at.x, at.z) };
  }

  Object.assign(page, { syncTown, sights, syncSights, syncQueen });
}
