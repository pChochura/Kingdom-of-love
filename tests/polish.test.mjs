// The Polish texts are in many files; where one sentence stood in two, the later one would win unseen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { NOUNS, PARTS, TEXTS } from '../js/language/pl.js';

test('every sentence has one place', () => {
  const at = new Map();
  for (const [part, texts] of Object.entries(PARTS)) for (const english of Object.keys(texts)) {
    assert.ok(!at.has(english), `"${english}" is in ${at.get(english)}.js and in ${part}.js`);
    at.set(english, part);
  }
  assert.equal(at.size, Object.keys(TEXTS).length);
  assert.ok(Object.keys(NOUNS).length > 200);
});
test('every file of texts is asked for', () => assert.deepEqual([...Object.keys(PARTS), 'nouns'].sort(), readdirSync(new URL('../js/language/pl', import.meta.url)).map(f => f.replace('.js', '')).sort()));
