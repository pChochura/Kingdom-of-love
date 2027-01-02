// Makes the scene look like the kingdom.
import { reducedMotion } from './device.js';
import { JOINED, STILL, heapOf, isIdle, lookOf } from '../world/models/all.js';

/** Brings the scene up to date. */
export function addSync(page) {
  const { world, figures3D, people, reachOf, isMine, shown, leaving, growing, show, showPile, kingdoms, discard, clearPile, syncTown, syncSights, syncQueen } = page;

  /** The land itself: an island of the open sea, or ground that was made. */
  function syncGround(animate) { if (world.syncLands(animate)) page.reach = reachOf(); }
  function sync(animate = true) {
    syncGround(animate);
    world.setWorks(page.game.works, animate);
    world.setBorders(page.game.bordered);
    syncTown();
    const seen = syncSights();
    const all = kingdoms(), here = new Set(all.flatMap(k => k.figures)), roads = new Set(), relaid = new Set();
    for (const f of here) if (f.type === 'Road' && !shown.has(f)) roads.add(f.x + ',' + f.y);
    for (const [f, entry] of shown) if (!here.has(f)) {
      shown.delete(f); clearPile(entry);
      // A road laid over another one takes its place at once: shrinking and growing would open a hole in it.
      const same = f.type === 'Road' && roads.delete(f.x + ',' + f.y);
      if (same) relaid.add(f.x + ',' + f.y);
      if (animate && !reducedMotion && !same) { growing.delete(entry.body); leaving.add(entry.body); } else discard(entry.body);
    }
    for (const k of all) for (const f of k.figures) {
      if (page.battles.holds(f) && shown.has(f)) continue;
      const still = isIdle(f, k), look = lookOf(f, k) + (still ? STILL : ''), heap = heapOf(f, k), entry = shown.get(f), moved = entry?.x !== f.x || entry.y !== f.y;
      const pile = entry && !moved && entry.heap === heap ? entry.pile : (clearPile(entry), heap && showPile(f, heap));
      if (entry?.look === look && !moved) { Object.assign(entry, { pile, heap }); continue; }
      const body = show(f, look, k);
      if (entry) discard(entry.body);
      if (animate && !reducedMotion && !(entry && f.level === entry.level && (JOINED[f.type] || still !== entry.still)) && !(f.type === 'Road' && relaid.has(f.x + ',' + f.y))) growing.set(body, 0);
      shown.set(f, { body, look, still, level: f.level, x: f.x, y: f.y, pile, heap });
    }
    for (const k of all) { const cold = k.coldHomes; for (const f of k.figures) figures3D.heat(shown.get(f).body, cold.has(f) ? -1 : k.capacity(f) || f.type === 'Crater' || f.type === 'IcePalace' ? 1 : 0); }
    syncQueen();
    world.setTiles(page.game, page.town ? [...all, page.town] : all, seen);
    world.setSmoke(figures3D.vents());
    world.setSeason(page.game.season.id, animate, l => page.game.ownSeason(l));
    world.setWeather(page.game.weather, animate);
    world.setVeils(l => !l.rival && !l.old && !isMine(l));
    world.setTraffic(page.game.traffic);
    people.sync(page.game, all);
  }
  function swapGame(next) {
    for (const entry of shown.values()) { discard(entry.body); clearPile(entry); }
    shown.clear();
    page.game = next;
    page.game.batch(() => sync(false));
    page.ui.refresh(page.game);
    page.findUrgent();
  }

  Object.assign(page, { syncGround, sync, swapGame });
}
