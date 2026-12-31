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

// What each folder of js/ may ask for besides itself. main.js joins them all.
const MAY = {
  language: [],
  rules: ['language'],
  sound: [],
  world: ['rules', 'language'],
  saves: ['rules', 'online'],
  online: ['rules', 'language', 'saves', 'ui'], // with its own pages: the account and the World Fair
  ui: ['rules', 'language', 'saves', 'online', 'world'],
};
// To be gone when lands.js no longer asks for the address of the page.
const STILL = ['rules/land/lands.js → saves/visit.js', 'rules/land/lands.js → saves/town.js'];
const folder = f => f.split('/')[0];
test('every folder asks only for those it may know', () => {
  for (const [f, list] of asks) {
    if (['main.js', 'trouble.js'].includes(f)) continue;
    assert.ok(MAY[folder(f)], `${f} stands in no folder of MAY`);
    for (const to of list) if (to.startsWith('three')) assert.equal(folder(f), 'world', `${f} asks for ${to}`);
      else assert.ok(folder(to) === folder(f) || MAY[folder(f)].includes(folder(to)) || STILL.includes(`${f} → ${to}`), `${f} asks for ${to}`);
  }
});
// lands.js reads which map the save has, before anything else is there.
test('the rules do not look at the screen', () => {
  for (const f of files) if (folder(f) === 'rules') assert.doesNotMatch(readFileSync(join(root, f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, ''), /\b(document|window)\.[a-z]|localStorage\.(?!getItem)/, f);
});
