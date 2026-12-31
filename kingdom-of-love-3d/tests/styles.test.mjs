// index.html names every style sheet, and only those that are there.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)), named = [...readFileSync(root + 'index.html', 'utf8').matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map(m => m[1]), sheets = readdirSync(root + 'styles').filter(f => f.endsWith('.css')).map(f => `styles/${f}`);

test('the page asks for every style sheet once', () => assert.deepEqual([...named].sort(), sheets.sort()));
test('the pictures in the style sheets are there', () => {
  for (const f of sheets) for (const [, to] of readFileSync(root + f, 'utf8').matchAll(/url\("?((?!data:)[^")]+)"?\)/g)) if (!to.startsWith('#')) assert.ok(existsSync(root + 'styles/' + to), `${f} asks for ${to}`);
});
