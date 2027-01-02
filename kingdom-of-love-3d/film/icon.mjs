// The icon of the game, photographed in the game: node film/icon.mjs out
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { openSet } from './set.mjs';

const [out = 'out'] = process.argv.slice(2), set = await openSet(), p = await set.load();
await p.setViewportSize({ width: 1024, height: 1024 });
const pictures = await p.evaluate(async () => (await import('/film/icon-scene.js')).photograph({ size: 2048 }));
await set.close(); await mkdir(out, { recursive: true });
for (const [name, url] of Object.entries(pictures)) await writeFile(join(out, `icon-${name}.png`), Buffer.from(url.split(',')[1], 'base64'));
