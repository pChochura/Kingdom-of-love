// The signs over the town, and what people say.
import { POPS, store } from './store.js';
import { feelingsOf, lineOf } from '../rules/feelings.js';
import { TYPES } from '../rules/game.js';
import { residentsOf } from '../rules/residents.js';
import { visited } from '../saves/visit.js';
import { iconOf } from '../ui/board/watch.js';
import { spotOf } from '../world/models/all.js';

/** Signs and bubbles. */
export function addSigns(page) {
  const { people, toScreen } = page;

  page.popsShown = store.get(POPS) ?? 'all'; // 'all' | 'problems' | 'off'
  /** The signs over the town: after every change. */
  function hangSigns() {
    if (page.popsShown === 'off') return page.pops.set([]);
    const said = feelingsOf(page.game, { joysOnly: Boolean(visited) || page.game.quiet }).filter(f => f.need || page.popsShown === 'all').map(bubble), signs = visited ? [] : page.game.signs.map(({ kind, short, urgent, keep, figures }) => {
      const middle = k => figures.reduce((n, f) => n + f[k], 0) / figures.length, [f] = [...figures].sort((a, b) => Math.hypot(a.x - middle('x'), a.y - middle('y')) - Math.hypot(b.x - middle('x'), b.y - middle('y'))), { x, z } = spotOf(f), high = TYPES[f.type].maxLife ? 0.75 : 1.15;
      const keys = figures.map(o => `${kind} ${o.type} ${o.x},${o.y}`);
      return { id: `${kind} ${short} ${f.x},${f.y}`, keys, look: urgent ? 'urgent' : '', icon: iconOf({ kind }), text: short, count: kind === 'workers' ? 0 : figures.length, keep, at: () => toScreen(x, high, z), open: () => page.ui.sheet() ? page.tools.visit(f) : page.tools.select(f) };
    });
    page.pops.set([...signs, ...said]);
  }
  page.outside = null; // who can be seen in this picture, and where: worked out when it is asked for
  const whereIs = id => { const p = (page.outside ??= people.outside(page.game)).get(id); return p && toScreen(p.x, p.y, p.z); };
  const speakers = new Map(); // id of a feeling -> who says it: the same person for as long as they are in view
  function bubble(feeling) {
    const { id, need, keep, icon } = feeling, { day } = page.game, own = speakers.get(id);
    const item = { id: `says ${id}`, keys: [`says ${id}`], look: need ? 'says need' : 'says', icon, text: '', count: 0, keep,
      at: () => { const who = speakers.get(id); return who ? whereIs(who.id) : null; },
      find: () => { const all = feeling.people.filter(p => whereIs(p.id)?.visible), who = all[Math.floor(Math.random() * all.length)]; if (who) speak(who); },
      open: () => page.ui.showPerson(page.game, speakers.get(id), feeling) };
    const speak = who => { speakers.set(id, who); item.text = lineOf(feeling, who, day); };
    const still = own && feeling.people.find(p => p.id === own.id);
    still ? speak(still) : speakers.delete(id);
    return item;
  }
  /** Somebody under a finger: as large as they are drawn, but never too small to hit. */
  function personAt(x, y) {
    let best = null, near = Infinity;
    for (const [id, at] of people.outside(page.game)) {
      const head = toScreen(at.x, at.y, at.z), feet = toScreen(at.x, at.y - 0.27, at.z); // people are about that tall
      const d = Math.hypot(head.x - x, (head.y + feet.y) / 2 - y);
      if (head.visible && d < near && d <= Math.max(12, (feet.y - head.y) * 0.6)) { near = d; best = id; }
    }
    return best && residentsOf(page.game).find(p => p.id === best);
  }

  Object.assign(page, { hangSigns, personAt });
}
