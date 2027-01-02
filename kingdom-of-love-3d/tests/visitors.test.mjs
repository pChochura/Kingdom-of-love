// The app for iPhones may have no bets, see js/rules/game/visitors.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { TEXTS } from '../js/language/pl.js';

/** The visitor as they are on a device, in a process of its own: where the game runs is asked only once. */
const gambler = on => JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', `
  ${on ? `globalThis.window = { Capacitor: { isNativePlatform: () => true, getPlatform: () => '${on}' } };` : ''}
  const { VISITORS } = await import(${JSON.stringify(new URL('../js/rules/game/visitors.js', import.meta.url).href)});
  const all = VISITORS.filter(v => v.id === 'gambler'), [v] = all, play = v.choices.find(c => c.id === 'play');
  const toss = luck => { let money = 0; const text = play.act({ random: () => luck, earn: n => { money += n; } }, { n: 1000 }); return { money, text }; };
  console.log(JSON.stringify({ count: all.length, ids: VISITORS.map(v => v.id), name: v.name, text: v.text(), costs: v.choices.map(c => c.cost ?? 0), heads: toss(0), tails: toss(0.9) }));
`], { encoding: 'utf8' }));

test('on iPhones a juggler tosses the coin, and it costs nothing', () => {
  const ios = gambler('ios');
  assert.equal(ios.name, 'A cheerful juggler'); assert.deepEqual(ios.costs, [0, 0, 0]); assert.equal(ios.heads.money, 200); assert.equal(ios.tails.money, 0);
  assert.doesNotMatch(JSON.stringify([ios.name, ios.text, ios.heads, ios.tails]), /gambl|stake|bet\b/i);
  for (const text of [ios.name, ios.text, ios.tails.text]) assert.ok(TEXTS[text], `No Polish for: ${text}`);
});
test('everywhere else the gambler still takes a stake, and a kingdom can move between them', () => {
  const web = gambler(), android = gambler('android'), ios = gambler('ios');
  assert.deepEqual(android, web); assert.equal(web.name, 'A cheerful gambler'); assert.equal(web.costs[0], 1); assert.equal(web.heads.money, 2200);
  assert.deepEqual(ios.ids, web.ids); assert.equal(ios.count, 1);
});
