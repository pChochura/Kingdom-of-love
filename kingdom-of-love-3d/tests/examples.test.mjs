// The example towns of "How to play" have to be true: what they praise earns the most, and a player could build it.
import './english.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TEXTS, NOUNS } from '../js/language/pl.js';
import { EXAMPLES, viewsOf, withExample } from '../js/rules/examples.js';
import { Game, LANDS, RANKS, TYPES } from '../js/rules/game.js';
import { TOPICS } from '../js/rules/guide.js';

const nouns = new Set(Object.keys(NOUNS).flatMap(w => w.split('|')));
const all = Object.entries(EXAMPLES), rankOf = type => RANKS.findIndex(r => r.unlocks.includes(type));
/** What stands on the map under its own name: a better road is a Road of a higher level. */
const kindOf = f => f.type === 'Road' ? ['Road', 'PavedRoad', 'CartRoad'][f.level - 1] : f.type;

for (const [id, example] of all) test(`example: ${id}`, () => {
  const worth = example.views.map(v => withExample(example, v, ({ kingdom, focus, money, love }) => {
    assert.ok(v.map.every(row => row.length === v.map[0].length), `${v.name}: the rows are not equally long`);
    assert.ok(focus, `${v.name}: the building it is about is missing`);
    for (const f of kingdom.figures) {
      const at = `${v.name}: ${f.type} at ${f.x},${f.y}`, others = kingdom.figures.filter(o => o !== f), figures = kingdom.figures, { paths } = TYPES[f.type];
      assert.ok(rankOf(kindOf(f)) <= rankOf(example.type), `${at} is not open yet when the example is`);
      kingdom.figures = others; assert.equal(kingdom.obstacle(f.type, f.x, f.y), '', at); kingdom.figures = figures;
      assert.ok(f.type === 'Road' || f.level <= (TYPES[f.type].gate?.(kingdom, f) ?? TYPES[f.type].cost.length), `${at} cannot be that high`);
      assert.ok(!f.path || f.level > 3 && paths.some(p => p.id === f.path), `${at} cannot go that way`);
      assert.ok(!f.path || v.choice, `${at}: not every player can choose`);
    }
    return example.measure === 'love' ? love : money;
  }));
  for (let i = 1; i < worth.length; i++) assert.ok(worth[i] > worth[i - 1], `${example.views[i].name} brings ${worth[i]}, the one before ${worth[i - 1]}`);
});
test('the best grain quarter lasts: its pond heals what the millstones wear down', () => {
  const { grain } = EXAMPLES;
  withExample(grain, grain.views.at(-1), ({ kingdom }) => {
    const fields = kingdom.figures.filter(f => f.type === 'Wheat');
    for (let night = 0; night < 80; night++) { kingdom.day++; kingdom.growPlants(); assert.equal(kingdom.clearDead().length, 0); }
    assert.ok(fields.length === 11 && fields.every(f => f.level === 8));
  });
});
test('seven kinds of goods are seven', () => withExample(EXAMPLES.market, EXAMPLES.market.views.at(-1), ({ kingdom }) => assert.equal(kingdom.goods.length, 7)));
test('the map of the player comes back', () => {
  new Game(null, 4242, 'normal', { id: 'random', seed: 77 });
  const before = [...LANDS]; withExample(EXAMPLES.homes, EXAMPLES.homes.views[0], () => assert.notEqual(LANDS[0], before[0]));
  assert.deepEqual([...LANDS], before);
});
test('without choices at level 4 no example speaks of them', () => {
  for (const [, e] of all) { assert.ok(viewsOf(e, { choosing: false }).length > 1); assert.ok(viewsOf(e, { choosing: false }).every(v => !v.paths)); assert.equal(viewsOf(e, { choosing: true }).length, e.views.length); }
});
test('every example is on a page, and all of its words are known in Polish', () => {
  assert.deepEqual(TOPICS.flatMap(t => t.examples ?? []).sort(), Object.keys(EXAMPLES).sort());
  for (const [, e] of all) for (const text of [e.name, e.tab, ...e.views.flatMap(v => [v.name, v.says]), ...(e.recipe ?? []).flatMap(l => l.slice(0, 2))]) if (text) assert.ok(Object.hasOwn(TEXTS, text) || nouns.has(text.toLowerCase()), `Not in js/language/pl/: ${text}`);
});
