// One picture or several, to look for good places: node film/still.mjs kingdom.json out.png '{"x":0,"far":12}' ['{...}' ...]
import { readFile } from 'node:fs/promises';
import { openSet } from './set.mjs';

const [file, out, ...views] = process.argv.slice(2), set = await openSet(), p = await set.load(JSON.parse(await readFile(file, 'utf8')));
for (const [i, v] of views.entries()) {
  await p.evaluate(({ hour = 0.3, night = null, js, ...v }) => { film.look(v); film.light(hour, night); if (js) (0, eval)(js); film.run(1); }, JSON.parse(v));
  await p.screenshot({ path: out.replace('.', `-${i}.`) });
}
await set.close();
