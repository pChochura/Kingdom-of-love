// The interface, the signs and the tools, joined to the rest of the page.
import * as shelf from '../saves/shelf.js';
import { WAVED, store } from './store.js';
import { LANDS } from '../rules/game.js';
import { town as daily } from '../saves/town.js';
import { visited } from '../saves/visit.js';
import { createPops } from '../ui/map/pops.js';
import { createTools } from '../ui/map/tools.js';
import { createUI } from '../ui/ui.js';
import { HOME } from '../world/measures.js';

/** Puts up the interface. */
export function addInterface(page) {
  const { play, canvas, world, figures3D, influence, ground, controls, toScreen, tileAt, pick, covered, flyTo, landFor, save, shown, showPlans, personAt,
    changed, leaveVisit, orders } = page;

  /** All that a visitor can ask for. */
  const LOOKING = ['thumbnails', 'exampleView', 'onHome', 'onMap', 'onFly', 'onSelect', 'onTogglePops', 'onVisit', 'onVisitFair', 'onToggleSound', 'onToggleAmbience', 'onToggleSaver', 'onLanguage'];
  const ui = createUI(visited ? { ...Object.fromEntries(LOOKING.map(k => [k, orders[k]])), onLeave: leaveVisit, hasOwn: shelf.read() !== null } : orders);
  const pops = createPops(ui.pops, { waved: !daily && store.get(WAVED) || [], onWave: keys => { if (!daily) store.set(WAVED, keys.length ? keys : null); } });
  ui.setPops(page.popsShown); ui.setBattles(page.battlesShown);
  canvas.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !e.buttons) canvas.style.cursor = pops.over(e.clientX, e.clientY) ? 'pointer' : ''; });
  const tools = createTools({
    looking: Boolean(visited),
    canvas, controls, figures3D, influence, ground, ui, play, covered, pick, tileAt, flyTo, showPlans,
    game: () => page.game, busy: () => page.busy, scaleOf: (f, scale) => { const entry = shown.get(f); if (entry) figures3D.set(entry.body, { scale }); },
    showLand: (on, tiles, sea) => { world.showLand(on ? LANDS.filter(l => page.game.isOpen(l)) : [], tiles); world.showBorders(Boolean(on && sea)); },
    changed: () => changed(),
    onLooked: () => { if (page.game.learn('look')) { ui.refresh(page.game); save(); } },
    onPop: (x, y) => { const there = pops.tap(x, y); if (there) play('select'); return there; },
    onPerson: (x, y) => { const who = personAt(x, y); if (who) { play('select'); ui.showPerson(page.game, who); } return Boolean(who); },
    onMap: () => page.mapped, toLand: (x, y) => { const named = ui.nameAt(x, y); if (named) { play('select'); return ui.showIsland(named); } const land = landFor(x, y); if (land) { play('select'); orders.onVisit(land); } },
    inView: ({ x, y }) => { if (page.mapped) return false; const p = toScreen(x - HOME, 0, y - HOME); return p.visible && !covered(p.x, p.y); },
  });

  Object.assign(page, { ui, pops, tools });
}
