// What can be heard around the spot the player looks at, see sound/ambience.js.
import { landAt } from '../rules/game.js';
import { createAmbience, earshot } from '../sound/ambience.js';
import { HOME } from '../world/measures.js';
import { spotOf } from '../world/models/all.js';

/** The sounds of the place. */
export function addSurroundings(page) {
  const { sound, world, controls, toScreen, distance, shown, ui } = page;

  const ambience = createAmbience(sound, (x, z) => { const p = toScreen(x, 0, z); return p.x / innerWidth * 2 - 1; });
  /** How much of what lies around a spot is water, 0 to 1. */
  function seaAround(x, z) {
    const r = Math.min(9, earshot(distance()) * 0.8), at = [-1, -0.6, -0.2, 0.2, 0.6, 1];
    return at.reduce((n, i) => n + at.filter(j => !landAt(Math.round(x + i * r + HOME), Math.round(z + j * r + HOME))).length, 0) / 36;
  }
  function surroundings() {
    if (!page.playing || page.game.over) return null;
    const { x, z } = controls.target, figures = [];
    for (const [f, { still }] of shown) figures.push({ f, idle: still, ...spotOf(f) });
    return { x, z, far: distance(), mapped: page.mapped, town: !page.busy, dim: ui.isModal() ? 0.4 : 1, night: world.night, sea: seaAround(x, z), figures, air: world.air, strikes: world.strikes };
  }
  for (const e of ['pointerup', 'keydown', 'wheel']) addEventListener(e, () => { if (page.playing) sound.wake(); }, { passive: true });

  Object.assign(page, { ambience, surroundings });
}
