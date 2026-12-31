// Who may ask whom for something. The rules run in browsers, in these checks and on the server, so they know nothing of screens.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../js', import.meta.url));
const files = readdirSync(root, { recursive: true }).filter(f => f.endsWith('.js'));
const asks = new Map(files.map(f => [f, [...readFileSync(join(root, f), 'utf8').matchAll(/^(?:import|export)\b[^;'"]*?\bfrom\s*['"]([^'"]+)['"]|^import\s*['"]([^'"]+)['"]|\bimport\(\s*['"]([^'"]+)['"]/gm)].map(m => m[1] ?? m[2] ?? m[3]).map(to => to.startsWith('.') ? relative(root, join(root, dirname(f), to)) : to)]));

test('every module that is asked for is there, in the same capital and small letters', () => {
  for (const [f, list] of asks) for (const to of list) if (!to.startsWith('three')) assert.ok(asks.has(to), `${f} asks for ${to}${existsSync(join(root, to)) ? ', which is written another way' : ''}`);
});

test('no module asks for itself by a detour', () => {
  const done = new Set();
  const visit = (f, path) => {
    assert.ok(!path.includes(f), [...path.slice(path.indexOf(f)), f].join(' → '));
    if (done.has(f)) return;
    for (const to of asks.get(f) ?? []) visit(to, [...path, f]);
    done.add(f);
  };
  for (const f of files) visit(f, []);
});

// To be gone when lands.js no longer asks for the address of the page: these read it while they load.
const STILL = ['visit.js', 'transfer.js', 'remote.js', 'town.js'];
test('the rules ask only for rules', () => {
  const seen = new Set(), wait = ['game.js', 'rescue.js'];
  while (wait.length) { const f = wait.pop(); if (!seen.has(f)) { seen.add(f); wait.push(...asks.get(f) ?? []); } }
  for (const f of seen) if (!STILL.includes(f)) {
    assert.ok(!f.startsWith('three'), `the rules ask for ${f}`);
    assert.doesNotMatch(readFileSync(join(root, f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, ''), /\b(document|window)\.[a-z]|localStorage\.(?!getItem|setItem)/, `${f} is part of the rules and looks at the screen`);
  }
});
