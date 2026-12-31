// One model per figure, rebuilt only when its look changes.
import { TYPES } from '../rules/game.js';
import { NATIVE, STILL, lookOf, modelOf, spotOf, stilled } from '../world/models/all.js';
import { buildPile } from '../world/models/piles.js';

const overshoot = t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;

/** The models of what was built. */
export function addFigures(page) {
  const { figures3D, across, plans } = page;

  const shown = new Map(); // figure -> { body, look, still, level, x, y, pile, heap }; pile: the body of its goods, heap: their look
  const leaving = new Set(), growing = new Map(); // body -> seconds
  const show = (f, look, kingdom = page.game) => { const { x, z } = spotOf(f), build = modelOf(f, kingdom); return figures3D.add(look, look.endsWith(STILL) ? () => stilled(build()) : build, x, z, NATIVE.has(f.type)); };
  const showPile = (f, heap) => { const { x, z } = spotOf(f); return figures3D.add(heap, () => buildPile(f.type, TYPES[f.type].good, Number(heap.at(-1))), x, z); };
  const showPlans = (figures, blocked) => plans.show(figures.map(f => ({ ...spotOf(f), look: lookOf(f, page.game), build: modelOf(f, page.game) })), blocked);
  /** Everyone who builds: the player first, then the rivals once they are awake. */
  const kingdoms = () => [page.game, ...page.game.rivals.kingdoms];
  function discard(body) { figures3D.remove(body); growing.delete(body); leaving.delete(body); }
  function clearPile(entry) { if (entry?.pile) figures3D.remove(entry.pile); }
  function animateFigures(t, dt) {
    for (const [body, age] of growing) {
      const k = Math.min(1, (age + dt) / 0.45);
      figures3D.set(body, { scale: Math.max(0.01, overshoot(k)) });
      k === 1 ? growing.delete(body) : growing.set(body, age + dt);
    }
    for (const body of leaving) {
      figures3D.set(body, { scale: body.scale * Math.max(0, 1 - dt * 9) });
      if (body.scale < 0.03) discard(body);
    }
    figures3D.update(t, dt); across.update(t, dt);
  }

  Object.assign(page, { shown, leaving, growing, show, showPile, showPlans, kingdoms, discard, clearPile, animateFigures });
}
