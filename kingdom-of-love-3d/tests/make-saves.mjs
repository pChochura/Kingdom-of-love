// Makes the kingdoms in tests/saves, on which the checks begin: node tests/make-saves.mjs [name ...]
// They are made once and kept, so that no check has to play for minutes. Make them anew only when old saves could not show something new: every one of them is also an old save that has to go on opening.
import './english.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { freshGame } from '../sim/bot.mjs';

const MADE = {
  young: { seed: 7919, days: 20 },
  hard: { seed: 15838, difficulty: 'hard', days: 32 },
  grown: { seed: 23757, days: 50, quick: 26 },
};
const out = new URL('./saves/', import.meta.url), wanted = process.argv.slice(2);
mkdirSync(out, { recursive: true });
for (const [name, { seed, difficulty = 'normal', days, quick = days }] of Object.entries(MADE)) if (!wanted.length || wanted.includes(name)) {
  const g = freshGame({ seed, difficulty });
  while (g.day < days && !g.over) {
    // From day `quick` on only three things a day: in a town short of hands every idea takes a second.
    for (let n = 0; n < (g.day < quick ? 40 : 3); n++) {
      const idea = g.advice.find(i => i.short === 0);
      if (!idea || !(idea.kind === 'build' ? g.place(idea.type, idea.x, idea.y) : idea.kind === 'upgrade' ? g.upgrade(idea.figure) : g.choose(idea.figure, g.choices(idea.figure)[0].id))) break;
    }
    g.nextDay();
  }
  writeFileSync(new URL(`${name}.json`, out), JSON.stringify(g));
  console.log(`${name}: day ${g.day}, ${g.figures.length} figures, rank ${g.rank}, ${g.population} people`);
}
