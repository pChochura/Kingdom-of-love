// Who lives in a kingdom and what everybody does: worked out from the rules, never kept in a save. The same bed in the same house is always the same person.
// Pure rules: people.js draws them.
import { TYPES } from './kingdom.js';
import { massAt } from './land/lands.js';
import { rngOf } from './land/shapes.js';

// Names that sound right in every language of the game.
const WOMEN = ['Anna', 'Maria', 'Julia', 'Emma', 'Laura', 'Klara', 'Nina', 'Olga', 'Rosa', 'Vera', 'Ida', 'Lena', 'Marta', 'Nora', 'Eva', 'Flora', 'Greta', 'Hanna', 'Irena', 'Sara', 'Teresa', 'Wanda', 'Zofia', 'Alma'];
const MEN = ['Adam', 'Jan', 'Leon', 'Oskar', 'Viktor', 'Emil', 'Hugo', 'Igor', 'Karol', 'Marek', 'Oliver', 'Piotr', 'Robert', 'Simon', 'Tomas', 'Albert', 'Bruno', 'Daniel', 'Filip', 'Gustav', 'Henryk', 'Anton', 'Max', 'Teodor'];
const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) + (massAt(a.x, a.y) === massAt(b.x, b.y) ? 0 : 1000);

/** One bed: { id, home, nr, woman, name }. */
function personIn(home, nr) {
  const rng = rngOf((home.x + 141) * 7919 + (home.y + 141) * 104729 + nr * 31 + 1); rng();
  const woman = rng() < 0.5, list = woman ? WOMEN : MEN, from = Math.floor(rng() * list.length);
  return { id: `${home.x},${home.y},${nr}`, home, nr, woman, name: list[(from + nr) % list.length] };
}
/**
 * Everybody who is no soldier: [{ id, name, woman, home, nr, work, chore, child }]. work: the figure they work in, chore: { kind, figure } for people without work, or null.
 * As many work in a place as its crew has, those who live closest. Every third bed of a house is a child's while it has no work; children lend a hand with chores too.
 */
export function residentsOf(kingdom) {
  return kingdom.batch(() => {
    const all = kingdom.figures.flatMap(f => TYPES[f.type].military ? [] : Array.from({ length: kingdom.capacity(f) }, (_, nr) => ({ ...personIn(f, nr), work: null, chore: null, child: false })));
    const free = new Set(all); let hands = Math.max(0, all.length - kingdom.soldiers);
    const hire = (f, n, give) => {
      n = Math.min(n, hands);
      if (n > 0) for (const p of [...free].map(p => [far(p.home, f), p]).sort((a, b) => a[0] - b[0] || a[1].nr - b[1].nr).slice(0, n)) { free.delete(p[1]); hands--; give(p[1]); }
    };
    for (const f of kingdom.figures) hire(f, kingdom.crewOf(f), p => { p.work = f; });
    for (const chore of kingdom.plannedChores?.() ?? []) hire(chore.figure, 5, p => { p.chore = chore; });
    for (const p of all) p.child = !p.work && p.home.type === 'House' && p.nr % 3 === 2;
    return all;
  });
}
