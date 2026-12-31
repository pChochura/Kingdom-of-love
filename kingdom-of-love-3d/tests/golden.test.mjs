// The rules play some kingdoms and have to come out exactly where they did before, see golden.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KINGDOMS, known, sumsOf } from './golden.mjs';

const was = known();
test('no kingdom without its sums, no sums without a kingdom', () => assert.deepEqual(Object.keys(was).sort(), Object.keys(KINGDOMS).sort()));
for (const [name, kingdom] of Object.entries(KINGDOMS)) test(name, () => {
  const old = was[name].split(' '), sums = sumsOf(kingdom), other = old.findIndex((s, i) => s !== sums[i]);
  assert.ok(other < 0 && sums.length === old.length, `goes another way from its day ${other + 1} on. If the rules were meant to change: npm run golden`);
});
